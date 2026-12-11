/*
 * Copyright Elasticsearch B.V. and contributors
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Client, ClientOptions, NodeOptions } from '@elastic/elasticsearch'

export const clientOptions: ClientOptions = {
  node: 'http://localhost:9200'
}

export const nodeOptions: NodeOptions = {
  url: new URL('http://localhost:9200')
}

export function checkBulkHelper (client: Client): ReturnType<Client['helpers']['bulk']> {
  return client.helpers.bulk({
    datasource: [{ title: 'a' }],
    refresh: true,
    onDocument () {
      return { index: { _index: 'my-index' } }
    }
  })
}

export function checkValueBody (client: Client): Array<Promise<unknown>> {
  return [
    client.bulk({
      index: 'my-index',
      refresh: true,
      body: [{ index: {} }, { title: 'a' }]
    }),
    client.bulk({
      body: '{"index":{}}\n{"title":"a"}\n'
    }),
    client.bulk({
      operations: [{ index: {} }, { title: 'a' }]
    }),
    client.index({
      index: 'my-index',
      body: { title: 'a' }
    }),
    client.index({
      index: 'my-index',
      document: { title: 'a' }
    }),
    client.create({
      index: 'my-index',
      id: '1',
      body: { title: 'a' }
    }),
    client.msearch({
      body: [{}, { query: { match_all: {} } }]
    }),
    client.monitoring.bulk({
      system_id: 'elasticsearch',
      system_api_version: '7',
      interval: '10s',
      body: [{ index: {} }, { title: 'a' }]
    })
  ]
}
