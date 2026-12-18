/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import { test } from 'tap'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = dirname(fileURLToPath(import.meta.url))
const repoRoot = join(__dirname, '../..')
const tscPath = join(repoRoot, 'node_modules/typescript/bin/tsc')
const tsconfigPath = join(__dirname, 'fixtures/tsconfig.json')
const symlinkType = process.platform === 'win32' ? 'junction' : 'dir'

const consumerSource = `
import {
  Client,
  HttpConnection,
  UndiciConnection,
  errors,
  estypes
} from '@elastic/elasticsearch'
import type { ClientOptions, NodeOptions } from '@elastic/elasticsearch'

export const opts: ClientOptions = {
  node: 'http://localhost:9200',
  Connection: HttpConnection,
  nodeFilter: (connection) => connection.id.length > 0,
  nodeSelector: (connections) => connections[0]
}

export const nodeOpts: NodeOptions = {
  url: new URL('http://localhost:9200')
}

export const httpClient = new Client(opts)
export const undiciClient = new Client({
  node: 'http://localhost:9200',
  Connection: UndiciConnection
})

export const errType: typeof errors.ResponseError = errors.ResponseError
export type SearchReq = estypes.SearchRequest

export function exerciseHelpers (client: Client) {
  client.helpers.msearch()
  client.helpers.scrollSearch({ index: 'test', scroll: '1m' })
  client.helpers.scrollDocuments({ index: 'test', scroll: '1m' })
  client.helpers.search({ index: 'test' })
  client.helpers.esql({ query: 'FROM test' }).toRecords()
  client.search({ index: 'test', query: { match_all: {} } })
  client.index({ index: 'test', document: { title: 'a' } })
}
`

function runConsumerTsc (pkgType, compilerOptions, source, { includeArrow = false } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'es-js-types-'))
  try {
    mkdirSync(join(dir, 'node_modules', '@elastic'), { recursive: true })
    symlinkSync(repoRoot, join(dir, 'node_modules', '@elastic', 'elasticsearch'), symlinkType)
    symlinkSync(
      join(repoRoot, 'node_modules', '@elastic', 'transport'),
      join(dir, 'node_modules', '@elastic', 'transport'),
      symlinkType
    )
    symlinkSync(
      join(repoRoot, 'node_modules', '@types'),
      join(dir, 'node_modules', '@types'),
      symlinkType
    )
    if (includeArrow) {
      symlinkSync(
        join(repoRoot, 'node_modules', 'apache-arrow'),
        join(dir, 'node_modules', 'apache-arrow'),
        symlinkType
      )
    }

    writeFileSync(join(dir, 'package.json'), JSON.stringify({ type: pkgType }))
    writeFileSync(join(dir, 'tsconfig.json'), JSON.stringify({
      compilerOptions: {
        target: 'ES2022',
        strict: true,
        skipLibCheck: true,
        noEmit: true,
        types: ['node'],
        ...compilerOptions
      },
      include: ['index.ts']
    }))
    writeFileSync(join(dir, 'index.ts'), source)

    execFileSync(process.execPath, [tscPath, '-p', join(dir, 'tsconfig.json')], {
      stdio: 'pipe'
    })
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('ClientOptions and NodeOptions are exported from the ESM entry point types', t => {
  t.plan(1)

  execFileSync(process.execPath, [tscPath, '-p', tsconfigPath], {
    stdio: 'pipe'
  })

  t.pass('ESM entry point types resolve with bundler moduleResolution')
})

test('consumer type-checking resolves package exports across ESM modes', async t => {
  const cases = [
    {
      name: 'ESM with nodenext',
      pkgType: 'module',
      compilerOptions: { module: 'nodenext', moduleResolution: 'nodenext' }
    },
    {
      name: 'ESM with bundler',
      pkgType: 'module',
      compilerOptions: { module: 'esnext', moduleResolution: 'bundler' }
    }
  ]

  for (const c of cases) {
    t.test(c.name, t => {
      runConsumerTsc(c.pkgType, c.compilerOptions, consumerSource)
      t.pass(`${c.name} compiles without apache-arrow installed`)
      t.end()
    })
  }

  t.test('opt-in helpers-arrow compiles with apache-arrow under ESM nodenext', t => {
    const arrowSource = `
import { Client } from '@elastic/elasticsearch'
import '@elastic/elasticsearch/helpers-arrow'
import type { Table } from 'apache-arrow'

export async function checkArrow (client: Client): Promise<Table> {
  return client.helpers.esql({ query: 'FROM test' }).toArrowTable()
}
`
    runConsumerTsc(
      'module',
      { module: 'nodenext', moduleResolution: 'nodenext' },
      arrowSource,
      { includeArrow: true }
    )
    t.pass('helpers-arrow augments EsqlHelper under ESM nodenext')
    t.end()
  })
})
