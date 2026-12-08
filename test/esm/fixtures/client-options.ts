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
