---
navigation_title: "Elasticsearch JavaScript Client"
mapped_pages:
  - https://www.elastic.co/guide/en/elasticsearch/client/javascript-api/current/changelog-client.html
---

# Elasticsearch JavaScript Client release notes [elasticsearch-javascript-client-release-notes]

Review the changes, fixes, and more in each version of Elasticsearch JavaScript Client.

To check for security updates, go to [Security announcements for the Elastic stack](https://discuss.elastic.co/c/announcements/security-announcements/31).

% Release notes include only features, enhancements, and fixes. Add breaking changes, deprecations, and known issues to the applicable release notes sections.

% ## version.next [elasticsearch-javascript-client-next-release-notes]

% ### Features and enhancements [elasticsearch-javascript-client-next-features-enhancements]
% \*

% ### Fixes [elasticsearch-javascript-client-next-fixes]
% \*

## 9.6.2 [elasticsearch-javascript-client-9.6.2]

### Fixes [elasticsearch-javascript-client-9.6.2-fixes]

- **`body` type-checks on value-body APIs:** Named body fields such as `BulkRequest.operations`, `IndexRequest.document`, and `MsearchRequest.searches` are optional again, so `client.bulk({ body })` compiles. The runtime already accepted `body` ([#3533](https://github.com/elastic/elasticsearch-js/issues/3533)).

## 9.6.1 [elasticsearch-javascript-client-9.6.1]

### Fixes [elasticsearch-javascript-client-9.6.1-fixes]

- **Bulk helper options no longer require `operations`:** `BulkHelperOptions` now omits `operations` from `BulkRequest`, since `helpers.bulk()` builds each batch from `datasource`. Previously, calling `client.helpers.bulk()` without `operations` failed TypeScript compilation ([#3528](https://github.com/elastic/elasticsearch-js/issues/3528)).

## 9.6.0 [elasticsearch-javascript-client-9.6.0]

### Features and enhancements [elasticsearch-javascript-client-9.6.0-features-enhancements]

- **Compatibility with Elasticsearch 9.6:** All changes and additions to Elasticsearch APIs for its 9.6 release are reflected in this release.
- **Bulk helper `maxRequestBytes` option:** Adds a `maxRequestBytes` option to the bulk helper that caps the size of each bulk request body, including newlines. Buffered operations are sent before adding an operation that would exceed the limit. Unlike `flushBytes`, which is a threshold, this is a ceiling.

### Fixes [elasticsearch-javascript-client-9.6.0-fixes]

- **Msearch helper accepts empty options:** `helpers.msearch()` can be created without `searches`. Searches are queued afterward with `search()`. Generated `MsearchRequest.searches` is required, so the helper type keeps that field optional.
- **`retryOnTimeout` and `retryBackoff` client options are now applied:** Both options are now accepted by `ClientOptions` and forwarded to the transport. Previously, they were ignored.
- **ES|QL Arrow types no longer break ESM type-checking:** The `apache-arrow` type definitions were removed from the package entrypoint and moved to an opt-in `@elastic/elasticsearch/helpers-arrow` module. Previously, ESM consumers using `nodenext` resolution hit a `TS2307` error even without using the Arrow helpers. See [breaking changes](breaking-changes.md) for details ([#3419](https://github.com/elastic/elasticsearch-js/issues/3419)).
- **Child client headers are merged with the parent's:** `client.child({ headers })` now merges the given headers over the parent's headers instead of replacing them. Previously, a grandchild client lost its parent's headers. An inherited `authorization` header is dropped when the child sets its own `auth`.
- **Bulk helper handles throttled deletes correctly:** When retries for throttled (`429`) operations are exhausted, `delete` actions are now reported correctly in `onDrop`. Previously, the next action was reported as the delete's document, and a trailing delete threw a `DeserializationError`.
- **Invalid `cloud.id` values throw `ConfigurationError`:** A `cloud.id` that decodes to an invalid host, or to a host that contains credentials, now throws `ConfigurationError`. Previously, it threw a `TypeError` or `URIError`.

## 9.5.1 [elasticsearch-javascript-client-9.5.1]

### Fixes [elasticsearch-javascript-client-9.5.1-fixes]

- **`InnerRetriever` type fix:** `weight` and `normalizer` on `InnerRetriever` (used in `LinearRetriever.retrievers[]`) are now optional, matching server behavior. Previously, TypeScript rejected valid requests that omitted these fields.
- **`KnnRetriever` type fix:** `num_candidates` on `KnnRetriever` is now optional, matching the server change in Elasticsearch 9.5 that defaults it to `Math.min(1.5 * k, 10_000)`.
- **`bbq_disk` index options:** Added missing `cluster_size`, `default_visit_percentage`, `bits`, `precondition`, and `auto_calibrate` properties to `DenseVectorIndexOptions`.
- **`confidence_interval` deprecation:** Marked as deprecated since Elasticsearch 9.5 (Lucene 10.4 computes it automatically).
- **New API types:** Updated specification types for ES|QL data sources, transform destination aliases, and `columnar_stored` source field mode.

## 9.5.0 [elasticsearch-javascript-client-9.5.0-release-notes]

### Features and enhancements [elasticsearch-javascript-client-9.5.0-features-enhancements]

- **Compatibility with Elasticsearch 9.5:** All changes and additions to Elasticsearch APIs for its 9.5 release are reflected in this release.
- **`maxPathLength` option:** Adds a `maxPathLength` client option to reject requests whose path and query string exceed a configurable byte length before they are sent, preventing uncaught errors from HAProxy or Elasticsearch's `http.max_initial_line_length` limit.

## 9.4.3 [elasticsearch-javascript-client-9.4.3]

### Features and enhancements [elasticsearch-javascript-client-9.4.3-features-enhancements]

- **`maxPathLength` option:** Adds a `maxPathLength` client option to reject requests whose path and query string exceed a configurable byte length before they are sent, preventing uncaught errors from HAProxy or Elasticsearch's `http.max_initial_line_length` limit.

## 9.4.2 [elasticsearch-javascript-client-9.4.2]

### Fixes [elasticsearch-javascript-client-9.4.2-fixes]

- Only throw an error when `bulk` API's `operations` value is truly empty

## 9.4.1 [elasticsearch-javascript-client-9.4.1]

### Fixes [elasticsearch-javascript-client-9.4.1-fixes]

- Throw errors properly when `bulk` helper is given a stream

## 9.4.0 [elasticsearch-javascript-client-9.4.0-release-notes]

### Features and enhancements [elasticsearch-javascript-client-9.4.0-features-enhancements]

- **Compatibility with Elasticsearch 9.4:** All changes and additions to Elasticsearch APIs for its 9.4 release are reflected in this release.
- **Apache Arrow is optional:** The `apache-arrow` package was added to support some useful ES|QL helpers, but is not needed unless those functions are used. It's a large package, so making it an optional peer dependency helps make the dependency tree smaller.
- **`onFlush` callback for bulk helper:** The `helpers.bulk()` helper now accepts an `onFlush` callback that is called each time the bulk buffer is flushed, receiving the same stats object as `onDrop`. This makes it easier to track progress or trigger side effects on each batch.
- **Minimum supported Node.js version is now 20:** Node.js 18 reached end-of-life in April 2025. The minimum supported version has been updated to Node.js 20.

### Fixes [elasticsearch-javascript-client-9.4.0-fixes]

- **Improved error handling in Apache Arrow ES|QL helper:** The `esql.toArrowReader()` helper now correctly surfaces server error responses as a `ResponseError` instead of passing the raw error stream to Apache Arrow, which could produce a confusing parse failure.

## 9.3.4 [elasticsearch-javascript-client-9.3.4-release-notes]

### Fixes [elasticsearch-javascript-client-9.3.4-fixes]

- Pins transport 9.3.5 for client v9.3.4+.

## 9.3.3 [elasticsearch-javascript-client-9.3.3-release-notes]

### Fixes [elasticsearch-javascript-client-9.3.3-fixes]

- **Categorized `acceptedParams` in transport metadata:** `acceptedParams` now provides `path`, `body`, and `query` categorization so consumers can determine where to inject parameters like `project_routing`.

## 9.3.2 [elasticsearch-javascript-client-9.3.2-release-notes]

### Fixes [elasticsearch-javascript-client-9.3.2-fixes]

- **Improved compatibility with Elasticsearch 9.3:** improvements and corrections to the Elasticsearch specification that improve compatibility with Elasticsearch 9.3 are reflected here.

## 9.3.1 [elasticsearch-javascript-client-9.3.1-release-notes]

### Fixes [elasticsearch-javascript-client-9.3.1-fixes]

- **Improved ESM compatibility:** Ensure `estypes` is exported for ESM-based projects, and that ESM modules work correctly for JavaScript bundlers.
- **Improved compatibility with Elasticsearch 9.3:** improvements and corrections to the Elasticsearch specification that improve compatibility with Elasticsearch 9.3 are reflected here.

## 9.3.0 [elasticsearch-javascript-client-9.3.0-release-notes]

### Features and enhancements [elasticsearch-javascript-client-9.3.0-features-enhancements]

- **Compatibility with Elasticsearch 9.3:** All changes and additions to Elasticsearch APIs for its 9.3 release are reflected in this release.
- **Improved support for ESM imports:** the client now supports ESM imports, which means that you can import it directly from the `elasticsearch` package without having to use a bundler like Webpack or Rollup.

## 9.2.1 [elasticsearch-javascript-client-9.2.1-release-notes]

### Fixes [elasticsearch-javascript-client-9.2.1-fixes]

- **Fix child client auth header mutation:** When creating child clients with different `auth` options, the authorization header from the first child was incorrectly shared with sibling children. This has been fixed by cloning the headers object before mutation.

## 9.2.0 [elasticsearch-javascript-client-9.2.0-release-notes]

### Features and enhancements [elasticsearch-javascript-client-9.2.0-features-enhancements]

- **Compatibility with Elasticsearch 9.2:** All changes and additions to Elasticsearch APIs for its 9.2 release are reflected in this release.

- **Accepted parameter names added to transport request metadata:** All requests sent through `@elastic/transport` already included some metadata about the request (API name, path parameters). An `acceptedParams` array has been added that includes the names of all parameters that an API supports. This helps support more flexible pre-flight request modifications made by custom transports.

## 9.1.1 [elasticsearch-javascript-client-9.1.1-release-notes]

### Fixes [elasticsearch-javascript-client-9.1.1-fixes]

- **Propagate telemetry disabling option to transport:** an upcoming version of `@elastic/transport` will include the `x-elastic-client-meta` HTTP header that is used to capture some basic client telemetry. This change ensures the client's `enableMetaHeader` setting, which disables collecting this telemetry, is propagated to the transport.

## 9.1.0 [elasticsearch-javascript-client-9.1.0-release-notes]

### Features and enhancements [elasticsearch-javascript-client-9.1.0-features-enhancements]

- **Compatibility with Elasticsearch 9.1:** All changes and additions to Elasticsearch APIs for its 9.1 release are reflected in this release.

### Fixes [elasticsearch-javascript-client-9.1.0-fixes]

- **Deep merge nested options on client instantiation:** If custom values for `redaction` and `headers` options were set by the user during `Client` instantiation, nested default values would be dropped rather than deep-merged. This has been fixed.

## 9.0.4

### Fixes [elasticsearch-javascript-client-9.0.4-fixes]

- **Propagate telemetry disabling option to transport:** an upcoming version of `@elastic/transport` will include the `x-elastic-client-meta` HTTP header that is used to capture some basic client telemetry. This change ensures the client's `enableMetaHeader` setting, which disables collecting this telemetry, is propagated to the transport.

## 9.0.3

### Fixes [elasticsearch-javascript-client-9.0.3-fixes]

- **Improved compatibility with Elasticsearch 9.0:** Several fixes and improvements have been made to APIs and TypeScript type definitions to better reflect the Elasticsearch 9.0 specification.

## 9.0.2

### Fixes [elasticsearch-javascript-client-9.0.2-fixes]

- **Remove dangling references to `typesWithBodyKey`:** the `typesWithBodyKey.ts` file and `estypesWithBody` export were removed in 9.0.0 but were still being referenced in the `index.d.ts` file that declares TypeScript types. This reference has been removed.

## 9.0.1

### Fixes [elasticsearch-javascript-client-9.0.1-fixes]

- **Reinstate `nodeFilter` and node `roles` feature:** The docs note a `nodeFilter` option on the client that will, by default, filter the nodes based on any `roles` values that are set at instantiation. At some point, this functionality was partially disabled. This brings the feature back, ensuring that it matches what the documentation has said it does all along.

- **Ensure Apache Arrow ES|QL helper uses async iterator:** the [`esql.toArrowReader()` helper function](/reference/client-helpers.md#_toarrowreader) was trying to return `RecordBatchStreamReader`&mdash;a synchronous iterator&mdash;despite the fact that the `apache-arrow` package was, in most cases, automatically coercing it to `AsyncRecordBatchStreamReader`, its asynchronous counterpart. It now is always returned as an async iterator.

## 9.0.0 [elasticsearch-javascript-client-9.0.0-release-notes]

### Features and enhancements [elasticsearch-javascript-client-9.0.0-features-enhancements]

- **Compatibility with Elasticsearch 9.0:** All changes and additions to Elasticsearch APIs for its 9.0 release are reflected in this release.
- **Serverless client merged in:** the `@elastic/elasticsearch-serverless` client is being deprecated, and its functionality has been merged back into this client. This should have zero impact on the way the client works by default, except that a new `serverMode` option has been added. When it's explicitly set to `"serverless"` by a user, a few default settings and behaviors are changed:

  - turns off sniffing and ignores any sniffing-related options
  - ignores all nodes passed in config except the first one, and ignores any node filtering and selecting options
  - enables compression and `TLSv1_2_method` (same as when configured for Elastic Cloud)
  - adds an `elastic-api-version` HTTP header to all requests
  - uses `CloudConnectionPool` by default instead of `WeightedConnectionPool`
  - turns off vendored `content-type` and `accept` headers in favor or standard MIME types

  Docstrings for types that differ between stack and serverless have also been updated to indicate when that is the case.

- **Improved Cloud ID parsing:** when using a Cloud ID as the `cloud` parameter to instantiate the client, that ID was assumed to be in the correct format. New assertions have been added to verify that format and throw a `ConfigurationError` if it is invalid. See [#2694](https://github.com/elastic/elasticsearch-js/issues/2694).

% ### Fixes [elasticsearch-javascript-client-9.0.0-fixes]
