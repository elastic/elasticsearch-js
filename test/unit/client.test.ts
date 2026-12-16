/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import * as http from 'node:http'
import { URL } from 'node:url'
import { setTimeout } from 'node:timers/promises'
import { test } from 'tap'
import FakeTimers from '@sinonjs/fake-timers'
import { Transport, BaseConnectionPool, CloudConnectionPool, WeightedConnectionPool, HttpConnection } from '@elastic/transport'
import type { RedactionOptions } from '@elastic/transport/lib/Transport'
import { buildServer, connection } from '../utils'
import { Client, errors, SniffingTransport } from '../..'
import * as symbols from '@elastic/transport/lib/symbols'
import { BasicTracerProvider, InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base'

let clientVersion: string = require('../../package.json').version
if (clientVersion.includes('-')) {
  clientVersion = clientVersion.slice(0, clientVersion.indexOf('-')) + 'p'
}
let transportVersion: string = require('@elastic/transport/package.json').version
if (transportVersion.includes('-')) {
  transportVersion = transportVersion.slice(0, transportVersion.indexOf('-')) + 'p'
}
const nodeVersion = process.versions.node

test('Create a client instance, single node as string', t => {
  const client = new Client({ node: 'http://localhost:9200' })
  t.ok(client.connectionPool instanceof WeightedConnectionPool)
  t.equal(client.connectionPool.size, 1)
  t.end()
})

test('Create a client instance, multi node as strings', t => {
  const client = new Client({ nodes: ['http://localhost:9200', 'http://localhost:9201'] })
  t.ok(client.connectionPool instanceof WeightedConnectionPool)
  t.equal(client.connectionPool.size, 2)
  t.end()
})

test('Create a client instance, single node as object', t => {
  const client = new Client({
    node: {
      url: new URL('http://localhost:9200')
    }
  })
  t.equal(client.connectionPool.size, 1)
  t.end()
})

test('Create a client instance, multi node as object', t => {
  const client = new Client({
    nodes: [{
      url: new URL('http://localhost:9200')
    }, {
      url: new URL('http://localhost:9201')
    }]
  })
  t.equal(client.connectionPool.size, 2)
  t.end()
})

test('Missing node(s)', t => {
  t.throws(() => new Client({}), errors.ConfigurationError)
  t.end()
})

test('multi nodes with roles, using default node filter', async t => {
  const client = new Client({
    nodes: [
      {
        url: new URL('http://node1:9200'),
        roles: { master: true, data: false, ingest: false, ml: false }
      },
      {
        url: new URL('http://node2:9200'),
        roles: { master: true, data: true, ingest: false, ml: false }
      },
    ]
  })
  const conn = client.connectionPool.getConnection({
    now: Date.now() + 1000 * 60 * 3,
    requestId: 1,
    name: 'elasticsearch-js',
    context: null
  })

  t.equal(conn?.url.hostname, 'node2')

  t.end()
})

test('Custom headers', t => {
  const client = new Client({
    node: 'http://localhost:9200',
    headers: { foo: 'bar' }
  })
  t.match(client.transport[symbols.kHeaders], { foo: 'bar' })
  t.end()
})

test('Custom headers should merge, not overwrite', t => {
  const client = new Client({
    node: 'http://localhost:9200',
    headers: { foo: 'bar' }
  })
  t.ok(client.transport[symbols.kHeaders]['user-agent']?.startsWith('elasticsearch-js/'))
  t.end()
})

test('Redaction options should merge, not overwrite', t => {
  const client = new Client({
    node: 'http://localhost:9200',
    redaction: { additionalKeys: ['foo'] } as RedactionOptions
  })
  t.equal(client.transport[symbols.kRedaction].type, 'replace')
  t.match(client.transport[symbols.kRedaction].additionalKeys, ['foo'])
  t.end()
})

test('Basic auth', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, { authorization: 'Basic aGVsbG86d29ybGQ=' })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection,
    auth: {
      username: 'hello',
      password: 'world'
    }
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Basic auth via url', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, { authorization: 'Basic aGVsbG86d29ybGQ=' })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://hello:world@localhost:9200',
    Connection
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('ApiKey as string', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, { authorization: 'ApiKey foobar' })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection,
    auth: {
      apiKey: 'foobar'
    }
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('ApiKey as object', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, { authorization: 'ApiKey Zm9vOmJhcg==' })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection,
    auth: {
      apiKey: {
        id: 'foo',
        api_key: 'bar'
      }
    }
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Bearer auth', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, { authorization: 'Bearer token' })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection,
    auth: {
      bearer: 'token'
    }
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Override authentication per request', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, { authorization: 'Basic foobar' })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection,
    auth: {
      username: 'hello',
      password: 'world'
    }
  })

  await client.transport.request(
    { method: 'GET', path: '/' },
    { headers: { authorization: 'Basic foobar' } }
  )
})

test('Child client headers merge over the parent headers', async t => {
  const root = new Client({ node: 'http://localhost:9200', headers: { a: 'parent', b: 'parent' } })
  const child = root.child({ headers: { b: 'child', c: 'child' } })
  const headers = child.transport[symbols.kHeaders]
  t.equal(headers.a, 'parent')
  t.equal(headers.b, 'child')
  t.equal(headers.c, 'child')
  t.equal(root.transport[symbols.kHeaders].c, undefined, 'parent should be unchanged')
})

test('Child client auth overrides parent auth when child headers are set', async t => {
  const root = new Client({ node: 'http://localhost:9200', auth: { apiKey: 'parent' } })
  const child = root.child({ auth: { apiKey: 'child' }, headers: { a: 'child' } })
  t.equal(child.transport[symbols.kHeaders].authorization, 'ApiKey child')
})

test('Child client auth should not affect sibling children', async t => {
  const requests: { label: string, auth: string | undefined }[] = []

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const root = new Client({
    node: 'http://localhost:9200',
    Connection,
  })

  const childA = root.child({
    auth: { username: 'userA', password: 'passA' }
  })

  const childB = root.child({
    auth: { username: 'userB', password: 'passB' }
  })

  const childC = root.child({
    auth: { username: 'userC', password: 'passC' }
  })

  const expectedA = 'Basic ' + Buffer.from('userA:passA').toString('base64')
  const expectedB = 'Basic ' + Buffer.from('userB:passB').toString('base64')
  const expectedC = 'Basic ' + Buffer.from('userC:passC').toString('base64')

  t.equal(childA.transport[symbols.kHeaders].authorization, expectedA, 'childA should have its own auth')
  t.equal(childB.transport[symbols.kHeaders].authorization, expectedB, 'childB should have its own auth')
  t.equal(childC.transport[symbols.kHeaders].authorization, expectedC, 'childC should have its own auth')

  // Parent should not have any auth
  t.equal(root.transport[symbols.kHeaders].authorization, undefined, 'parent should have no auth')

  t.end()
})

test('Custom headers per request', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, {
        foo: 'bar',
        faz: 'bar'
      })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection,
    headers: { foo: 'bar' }
  })

  await client.transport.request(
    { method: 'GET', path: '/' },
    { headers: { faz: 'bar' } }
  )
})

test('Close the client', async t => {
  t.plan(1)

  class MyConnectionPool extends BaseConnectionPool {
    async empty (): Promise<void> {
      t.pass('called')
    }
  }

  const client = new Client({
    node: 'http://localhost:9200',
    ConnectionPool: MyConnectionPool
  })

  await client.close()
})

test('Elastic Cloud config', t => {
  const client = new Client({
    cloud: {
      // 'localhost$abcd$'
      id: 'name:bG9jYWxob3N0JGFiY2Qk'
    },
    auth: {
      username: 'elastic',
      password: 'changeme'
    }
  })

  t.ok(client.connectionPool instanceof CloudConnectionPool)
  const connection = client.connectionPool.connections.find((c:any) => c.id === 'https://abcd.localhost/')

  t.equal(connection?.headers?.authorization, `Basic ${Buffer.from('elastic:changeme').toString('base64')}`)
  t.same(connection?.tls, { secureProtocol: 'TLSv1_2_method' })
  t.equal(connection?.url.hostname, 'abcd.localhost')
  t.equal(connection?.url.protocol, 'https:')

  t.test('Invalid Cloud ID will throw ConfigurationError', t => {
    t.throws(() => new Client({
      cloud: {
        id: 'invalidCloudIdThatIsNotBase64'
      },
      auth: {
        username: 'elastic',
        password: 'changeme'
      }

    }), errors.ConfigurationError)
    t.end()
  })

  t.test('Cloud ID decoding to an invalid host will throw ConfigurationError', t => {
    t.throws(() => new Client({
      cloud: {
        id: `name:${Buffer.from('a b$c').toString('base64')}`
      }
    }), errors.ConfigurationError)
    t.end()
  })

  t.test('Cloud ID decoding to a host with credentials will throw ConfigurationError', t => {
    t.throws(() => new Client({
      cloud: {
        id: `name:${Buffer.from('example.com$%user@host').toString('base64')}`
      }
    }), errors.ConfigurationError)
    t.throws(() => new Client({
      cloud: {
        id: `name:${Buffer.from('example.com$:pass%@host').toString('base64')}`
      }
    }), errors.ConfigurationError)
    t.end()
  })

  t.end()
})

test('Override default Elastic Cloud options', t => {
  const client = new Client({
    cloud: {
      // 'localhost$abcd$efgh'
      id: 'name:bG9jYWxob3N0JGFiY2QkZWZnaA==',
    },
    auth: {
      username: 'elastic',
      password: 'changeme'
    },
    compression: false,
    tls: {
      secureProtocol: 'TLSv1_1_method'
    }
  })

  t.ok(client.connectionPool instanceof CloudConnectionPool)
  t.equal(client.transport[symbols.kCompression], false)
  t.same(client.connectionPool._tls, { secureProtocol: 'TLSv1_1_method' })

  t.end()
})

test('Configure retryOnTimeout and retryBackoff', t => {
  const retryBackoff = (): number => 0
  const client = new Client({
    node: 'http://localhost:9200',
    retryOnTimeout: true,
    retryBackoff
  })

  t.equal(client.transport[symbols.kRetryOnTimeout], true)
  t.equal(client.transport[symbols.kRetryBackoff], retryBackoff)

  t.end()
})

test('Configure opaqueIdPrefix', t => {
  const client = new Client({
    node: 'http://localhost:9200',
    opaqueIdPrefix: 'foobar'
  })

  t.equal(client.transport[symbols.kOpaqueIdPrefix], 'foobar')

  t.end()
})

test('name as string', t => {
  const client = new Client({
    node: 'http://localhost:9200',
    name: 'es-client'
  })

  t.equal(client.name, 'es-client')

  t.end()
})

test('name as symbol', t => {
  const s = Symbol('symbol')
  const client = new Client({
    node: 'http://localhost:9200',
    name: s
  })

  t.equal(client.name, s)

  t.end()
})

test('Meta header enabled by default', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.match(opts.headers, { 'x-elastic-client-meta': `es=${clientVersion},js=${nodeVersion},t=${transportVersion},hc=${nodeVersion}` })
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Meta header disabled', async t => {
  t.plan(1)

  const Connection = connection.buildMockConnection({
    onRequest (opts) {
      t.notOk(opts.headers?.['x-elastic-client-meta'])
      return {
        statusCode: 200,
        body: { hello: 'world' }
      }
    }
  })

  const client = new Client({
    node: 'http://localhost:9200',
    Connection,
    enableMetaHeader: false
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Meta header indicates when UndiciConnection is used', async t => {
  t.plan(1)

  function handler (req: http.IncomingMessage, res: http.ServerResponse) {
    t.equal(req.headers['x-elastic-client-meta'], `es=${clientVersion},js=${nodeVersion},t=${transportVersion},un=${nodeVersion}`)
    res.end('ok')
  }

  const [{ port }, server] = await buildServer(handler)
  t.after(() => server.stop())

  const client = new Client({
    node: `http://localhost:${port}`,
    // Connection: UndiciConnection is the default
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Meta header indicates when HttpConnection is used', async t => {
  t.plan(1)

  function handler (req: http.IncomingMessage, res: http.ServerResponse) {
    t.equal(req.headers['x-elastic-client-meta'], `es=${clientVersion},js=${nodeVersion},t=${transportVersion},hc=${nodeVersion}`)
    res.end('ok')
  }

  const [{ port }, server] = await buildServer(handler)
  t.after(() => server.stop())

  const client = new Client({
    node: `http://localhost:${port}`,
    Connection: HttpConnection,
  })

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Meta header indicates when Bun is used', async t => {
  t.plan(1)

  function handler (req: http.IncomingMessage, res: http.ServerResponse) {
    t.equal(req.headers['x-elastic-client-meta'], `es=${clientVersion},js=${nodeVersion},t=${transportVersion},un=${nodeVersion},bn=1.2.3`)
    res.end('ok')
  }

  const [{ port }, server] = await buildServer(handler)
  t.after(() => server.stop())

  process.versions.bun = '1.2.3'
  const client = new Client({ node: `http://localhost:${port}` })
  delete process.versions.bun

  await client.transport.request({ method: 'GET', path: '/' })
})

test('Meta header indicates when Deno is used', async t => {
  t.plan(1)

  function handler (req: http.IncomingMessage, res: http.ServerResponse) {
    t.equal(req.headers['x-elastic-client-meta'], `es=${clientVersion},js=${nodeVersion},t=${transportVersion},un=${nodeVersion},dn=1.2.3`)
    res.end('ok')
  }

  const [{ port }, server] = await buildServer(handler)
  t.after(() => server.stop())

  process.versions.deno = '1.2.3'
  const client = new Client({ node: `http://localhost:${port}` })
  delete process.versions.deno

  await client.transport.request({ method: 'GET', path: '/' })
})

test('caFingerprint', t => {
  const client = new Client({
    node: 'https://localhost:9200',
    caFingerprint: 'FO:OB:AR'
  })

  t.equal(client.connectionPool[symbols.kCaFingerprint], 'FO:OB:AR')
  t.end()
})

test('caFingerprint can\'t be configured over http / 1', t => {
  t.throws(() => new Client({
    node: 'http://localhost:9200',
    caFingerprint: 'FO:OB:AR'
  }),
  errors.ConfigurationError
  )
  t.end()
})

test('caFingerprint can\'t be configured over http / 2', t => {
  t.throws(() => new Client({
    nodes: ['http://localhost:9200'],
    caFingerprint: 'FO:OB:AR'
  }),
  errors.ConfigurationError
  )
  t.end()
})

test('user agent is in the correct format', t => {
  const client = new Client({ node: 'http://localhost:9200' })
  const agentRaw = client.transport[symbols.kHeaders]['user-agent'] || ''
  const agentSplit = agentRaw.split(/\s+/)
  t.equal(agentSplit[0].split('/')[0], 'elasticsearch-js')
  t.ok(/^\d+\.\d+\.\d+/.test(agentSplit[0].split('/')[1]))
  t.end()
})

test('Ensure new client instance stores requestTimeout for each connection', t => {
  const client = new Client({
    node: { url: new URL('http://localhost:9200') },
    requestTimeout: 60000,
  })
  t.equal(client.connectionPool.connections[0].timeout, 60000)
  t.end()
})

test('No request timeout is set by default', t => {
  const client = new Client({
    node: { url: new URL('http://localhost:9200') },
  })
  t.equal(client.connectionPool.connections[0].timeout, null)
  t.end()
})

test('Ensure new client does not time out if requestTimeout is not set', async t => {
  const clock = FakeTimers.install({ toFake: ['setTimeout'] })
  t.teardown(() => clock.uninstall())

  function handler (_req: http.IncomingMessage, res: http.ServerResponse) {
    setTimeout(1000 * 60 * 60).then(() => {
      t.ok('timeout ended')
      res.setHeader('content-type', 'application/json')
      res.end(JSON.stringify({ success: true }))
    })
    clock.tick(1000 * 60 * 60)
  }

  const [{ port }, server] = await buildServer(handler)

  const client = new Client({
    node: `http://localhost:${port}`,
  })

  try {
    await client.transport.request({ method: 'GET', path: '/' })
  } catch (error: any) {
    t.fail('Error should not be thrown', error)
  } finally {
    server.stop()
    t.end()
  }
})

test('Pass disablePrototypePoisoningProtection option to serializer', async t => {
  let client = new Client({
    node: 'http://localhost:9200',
    disablePrototypePoisoningProtection: false
  })
  t.same(client.serializer[symbols.kJsonOptions], {
    protoAction: 'error',
    constructorAction: 'error'
  })

  client = new Client({
    node: 'http://localhost:9200',
    disablePrototypePoisoningProtection: true
  })
  t.same(client.serializer[symbols.kJsonOptions], {
    protoAction: 'ignore',
    constructorAction: 'ignore'
  })

  client = new Client({
    node: 'http://localhost:9200',
    disablePrototypePoisoningProtection: 'proto'
  })
  t.same(client.serializer[symbols.kJsonOptions], {
    protoAction: 'error',
    constructorAction: 'ignore'
  })

  client = new Client({
    node: 'http://localhost:9200',
    disablePrototypePoisoningProtection: 'constructor'
  })
  t.same(client.serializer[symbols.kJsonOptions], {
    protoAction: 'ignore',
    constructorAction: 'error'
  })
})

test('disablePrototypePoisoningProtection is true by default', async t => {
  const client = new Client({ node: 'http://localhost:9200' })
  t.same(client.serializer[symbols.kJsonOptions], {
    protoAction: 'ignore',
    constructorAction: 'ignore'
  })
})

test('serverless defaults', t => {
  t.test('uses CloudConnectionPool by default', t => {
    const client = new Client({ node: 'http://localhost:9200', serverMode: 'serverless' })
    t.ok(client.connectionPool instanceof CloudConnectionPool)
    t.equal(client.connectionPool.size, 1)
    t.end()
  })

  t.test('selects one node if multiple are provided', t => {
    const client = new Client({ nodes: ['http://localhost:9200', 'http://localhost:9201'], serverMode: 'serverless' })
    t.equal(client.connectionPool.size, 1)
    t.end()
  })

  t.test('uses TLSv1_2_method by default', t => {
    const client = new Client({
      node: 'https://localhost:9200',
      serverMode: 'serverless',
      auth: {
        username: 'elastic',
        password: 'changeme'
      }
    })

    const connection = client.connectionPool.connections.find((c:any) => c.id === 'https://localhost:9200/')

    t.equal(connection?.headers?.authorization, `Basic ${Buffer.from('elastic:changeme').toString('base64')}`)
    t.same(connection?.tls, { secureProtocol: 'TLSv1_2_method' })
    t.equal(connection?.url.hostname, 'localhost')
    t.equal(connection?.url.protocol, 'https:')

    t.end()
  })

  t.test('elastic-api-version header exists on all requests', async t => {
    t.plan(1)

    const Connection = connection.buildMockConnection({
      onRequest (opts) {
        t.equal(opts.headers?.['elastic-api-version'], '2023-10-31')
        return {
          statusCode: 200,
          body: { hello: 'world' }
        }
      }
    })

    const client = new Client({
      node: 'http://localhost:9200',
      serverMode: 'serverless',
      Connection,
    })

    await client.transport.request({ method: 'GET', path: '/' })
  })

  t.test('sniffing transport not used', t => {
    const client = new Client({ node: 'http://localhost:9200', serverMode: 'serverless' })
    t.ok(!(client.transport instanceof SniffingTransport))
    t.end()
  })

  t.end()
})

test('custom transport: class', async t => {
  t.plan(3)

  class MyTransport extends Transport {
    async request (params:any, options:any): Promise<any> {
      t.ok(true, 'custom Transport request function should be called')
      return super.request(params, options)
    }
  }

  function handler (_req: http.IncomingMessage, res: http.ServerResponse) {
    t.ok(true, 'handler should be called')
    res.end('ok')
  }

  const [{ port }, server] = await buildServer(handler)
  t.after(() => server.stop())

  const client = new Client({
    node: `http://localhost:${port}`,
    Transport: MyTransport
  })

  t.ok(client.transport instanceof MyTransport, 'Custom transport should be used')

  client.transport.request({ method: 'GET', path: '/' })
})

test('custom transport: disable otel via options', async t => {
  const exporter = new InMemorySpanExporter()
  const processor = new SimpleSpanProcessor(exporter)
  const provider = new BasicTracerProvider({
    spanProcessors: [processor]
  })
  provider.register()

  t.after(async () => {
    await provider.forceFlush()
    exporter.reset()
    await provider.shutdown()
  })

  class MyTransport extends Transport {
    async request (params:any, options = {}): Promise<any> {
      // @ts-expect-error
      options.openTelemetry = { enabled: false }
      return super.request(params, options)
    }
  }

  function handler (_req: http.IncomingMessage, res: http.ServerResponse) {
    res.end('ok')
  }

  const [{ port }, server] = await buildServer(handler)
  t.after(() => server.stop())

  const client = new Client({
    node: `http://localhost:${port}`,
    Transport: MyTransport
  })

  await client.transport.request({
    path: '/hello',
    method: 'GET',
    meta: { name: 'hello' },
  })

  t.equal(exporter.getFinishedSpans().length, 0)
  t.end()
})

test('custom transport: disable otel via env var', async t => {
  const exporter = new InMemorySpanExporter()
  const processor = new SimpleSpanProcessor(exporter)
  const provider = new BasicTracerProvider({
    spanProcessors: [processor]
  })
  provider.register()

  t.after(async () => {
    await provider.forceFlush()
    exporter.reset()
    await provider.shutdown()
  })

  function handler (_req: http.IncomingMessage, res: http.ServerResponse) {
    res.end('ok')
  }

  const [{ port }, server] = await buildServer(handler)
  t.after(() => server.stop())

  const client = new Client({
    node: `http://localhost:${port}`,
  })

  process.env.OTEL_ELASTICSEARCH_ENABLED = 'false'

  await client.transport.request({
    path: '/hello',
    method: 'GET',
    meta: { name: 'hello' },
  })

  t.equal(exporter.getFinishedSpans().length, 0)
  t.end()
})

test('Passes maxPathLength to Transport', t => {
  let captured: Record<string, unknown> | undefined
  class CaptureTransport extends Transport {
    constructor (opts: ConstructorParameters<typeof Transport>[0]) {
      super(opts)
      captured = opts as unknown as Record<string, unknown>
    }
  }

  // eslint-disable-next-line no-new
  new Client({
    node: 'http://localhost:9200',
    Transport: CaptureTransport as typeof Transport,
    maxPathLength: 3500
  })

  t.equal(captured?.maxPathLength, 3500)
  t.end()
})
