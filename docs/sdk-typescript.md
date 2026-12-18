---
title: TypeScript SDK
description: Install the AlsoAsked TypeScript SDK with npm install alsoasked, create a client, and find its methods, options, errors, webhook settings, and network behavior.
type: reference
---

# TypeScript SDK

The TypeScript SDK is the `alsoasked` package on npm. It calls the AlsoAsked API for you from TypeScript or JavaScript
on your server: it waits for each search, creates each search once, retries what's safe to retry, and verifies webhook
events. Its source code is in the
[AlsoAsked/also-asked-typescript](https://github.com/AlsoAsked/also-asked-typescript) repository. For the other
languages, see [Official SDKs](./sdks.md).

## Install the SDK

<!-- contract: typescript/install -->

```sh
npm install alsoasked
```

The SDK needs Node.js 22.12 or later, Bun, Deno or Cloudflare Workers; TypeScript 5.0 or later for the types.

<!-- contract:end -->

The package has no dependencies, and has both ES modules and CommonJS. Use it only in server code: your API key must
never reach a browser. To perform a first search, set the `ALSOASKED_API_KEY` environment variable to a sandbox API
key, then run this code. See the [Quickstart](./quickstart.md).

<!-- snippet: typescript/quickstart -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const search = await client.performSearch('how to brew coffee', { language: 'en', region: 'gb' });

for (const query of search.queries) {
  console.log(query.term);
  if (!query.isSuccess) {
    console.log(`  status: ${query.status}`);
  }
  for (const result of query.resultsDepthFirst()) {
    console.log(`  ${result.question}`);
  }
}
console.log(`Credits left: ${search.meta?.credits ?? 'unknown'}`);
```

The examples on these pages are TypeScript. Save one in a `.mjs` file if it has no types, as this one has none. Save
an example with types in a `.mts` file, which Node.js 22.18 or later runs. Don't use a `.ts` file in a folder where you
ran `npm init -y`: npm sets `"type": "commonjs"` in `package.json`, so Node.js refuses the `import` lines of a `.ts`
file. On an earlier version of Node.js, run the example with a TypeScript runner such as `tsx`, or compile it with
`tsc` first.

## Create a client

`AlsoAskedClient.fromEnv()` creates a client from these environment variables, which it reads from `process.env`, or
from `Deno.env` in Deno. Run Deno with `--allow-env`, for example `--allow-env=ALSOASKED_API_KEY,ALSOASKED_BASE_URL`:
a variable that Deno doesn't let the SDK read counts as unset.

- `ALSOASKED_API_KEY`: your API key. A missing or empty value throws `ConfigurationError`.
- `ALSOASKED_BASE_URL`: optional. Another server for the requests, for example a mock server. A `baseUrl` option
  takes precedence.

To pass the API key yourself, use `new AlsoAskedClient(apiKey)`. In Cloudflare Workers, pass the key from the `env`
argument of the `fetch` handler, as the [serverless example](#runtimes-and-deployment) does. Both take the client
options in [Retries, timeouts, and deadlines](#retries-timeouts-and-deadlines). Times are in milliseconds.

The SDK picks the API from the prefix of the API key: `aa-live-` for the live API, and `aa-sandbox-` for the sandbox
API. With another prefix, the client needs `baseUrl`, with the API version in its path, such as
`https://example.test/v1.1`, over HTTPS or over HTTP to a loopback address. A base URL whose path ends in `/v1` throws
`ConfigurationError`. The client's `environment` property is the API that it calls: `Environment.LIVE`,
`Environment.SANDBOX`, or `null` for another base URL with a key of another prefix and no `environment` option. In
tests, pass `environment: Environment.SANDBOX`: a live API key then throws `ConfigurationError` before the client sends
any request, so a test can't spend live credits. See [Sandbox API](./sandbox.md). The
[configuration example](https://github.com/AlsoAsked/also-asked-typescript/blob/v2.0.2/examples/core/configuration.ts)
creates a client with options.

The client checks its options when you create it. An option name that the client doesn't know, or an option of the
wrong type, throws `ConfigurationError`, so a misspelled option can't be ignored. The client also throws
`ConfigurationError` where a browser's `window` and `document` objects exist, because your API key must never reach a
browser. In tests that run in jsdom or happy-dom, pass `dangerouslyAllowBrowser: true`. Never pass it in code that runs
in a browser.

A client can't change after you create it, so you can share one client across your app. It holds no connections, so it
needs no closing, and it has no `close()` method.

## Methods

<!-- contract: typescript/methods -->

| Method | Request | Guide |
|---|---|---|
| `performSearch()` | `POST /v1.1/search` | [Perform a search](./perform-a-search.md) |
| `startSearch()` | `POST /v1.1/search` | [Synchronous and asynchronous searches](./searches.md) |
| `waitForSearch()` | `GET /v1.1/search/{searchId}` | [Synchronous and asynchronous searches](./searches.md) |
| `getSearch()` | `GET /v1.1/search/{searchId}` | [Search results](./search-results.md) |
| `listSearches()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `iterateSearches()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `deleteSearch()` | `DELETE /v1.1/search/{searchId}` | [Search history](./search-history.md) |
| `getAccount()` | `GET /v1.1/account` | [Account](./account.md) |
| `newIdempotencyKey()` | No request | [Retry a search safely](./retry-a-search-safely.md) |
| `verifyWebhook()` | No request | [Verify webhook signatures](./verify-webhook-signatures.md) |

<!-- contract:end -->

Each method has a doc comment with an example, and each property of each object is documented, so your editor shows how
to call a method. `verifyWebhook()` is a function that the `alsoasked` package exports, not a method of the client.
`iterateSearches()` returns an asynchronous iterator for `for await`. A call option that the method doesn't know throws
`InvalidArgumentError`. The account, a search, a page of searches and each search in it, a query, a result, and a
webhook event are classes: get them from the client or from `verifyWebhook()`, and don't create them from object
literals.

A search, a page of searches, and an account have the response metadata in their `meta` property, and `deleteSearch()`
returns it: `requestId`, `rayId`, `credits`, `rateLimit` (with `limit`, `remaining`, and `resetAt`), `idempotencyKey`
for a search, and `replayed`, which is `true` when the API returned the search that an earlier request with the same
idempotency key created. The searches in a page, and a search from a webhook event, have no metadata.

## Wait for a search

`performSearch()` returns when the search is complete:

- With one term, it sends a synchronous request, and the API waits for up to 90 seconds before it responds. With 2 or
  more terms, when `requestTimeout` or `waitTimeout` leaves less than 100 seconds, or when it sends the search again
  after an attempt that didn't show whether AlsoAsked created the search, it sends an asynchronous request. The SDK
  can't read the time left on a `signal`, so a `signal` doesn't change the request. See
  [Synchronous and asynchronous searches](./searches.md).
- If the search isn't complete, the SDK checks it with `GET /v1.1/search/{searchId}`. It waits 5, 10, 20, and 40 seconds
  between the first checks, then checks every 60 seconds. `waitForSearch()` checks once at the start, then on the same
  schedule. A `429 Too Many Requests` response to a check makes the SDK wait until the time in the `Retry-After` header,
  plus up to 1 second, or up to 8 seconds if the response has no `Retry-After` header, within `waitTimeout`:
  `maxRetryWait` and `maxRetries` don't apply to the `429 Too Many Requests` responses of checks.
- It stops after `waitTimeout`, 1,200,000 milliseconds (20 minutes) by default, and throws `SearchWaitTimeoutError`. The
  search keeps running: to wait again, call `waitForSearch()` with the `searchId` of the error. If `waitTimeout` ends
  before AlsoAsked returns the search, it throws `SearchOutcomeUnknownError` if no response showed whether AlsoAsked
  created the search, or `APITimeoutError` otherwise, also during a wait after a `429 Too Many Requests` response.
  `waitTimeout` must be a finite number: leave it out to use the default.
- `waitTimeout` doesn't limit the first check of `waitForSearch()`, so `waitTimeout: 0` gets the search once and then
  throws `SearchWaitTimeoutError` if the search isn't complete.
- If the search is deleted while the SDK waits, it throws `SearchDeletedError`, or `NotFoundError` if a check gets a
  `404 Not Found` response.
- After AlsoAsked creates the search, an error from a check of `performSearch()` has the `searchId` of the search, and
  its `retryable` property is `false`. Don't perform the search again, which costs credits again: call
  `waitForSearch()` with the `searchId` of the error.

`performSearch()` doesn't throw an error for a search with the status `error` or `no_results`, or for terms that
failed. Check the `status` of the search and the `isSuccess` property of each query. See
[Search results](./search-results.md).

In a web request, don't wait for a search. Call `startSearch()`, which returns as soon as AlsoAsked creates the
search, and get the result from a [webhook event](./webhooks.md) or with `waitForSearch()` later. `startSearch()`
doesn't wait, so it throws `InvalidArgumentError` if you pass `waitTimeout`:

<!-- snippet: typescript/start_and_wait -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const pending = await client.startSearch('When to plant out broad beans?');
console.log(`Started ${pending.id}, complete: ${pending.isComplete}`);

const search = await client.waitForSearch(pending.id, { waitTimeout: 120_000 });
console.log(`${search.id}: ${search.status}`);
```

<!-- snippet: typescript/wait_timeout -->
```ts
import { AlsoAskedClient, SearchWaitTimeoutError } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
let search = await client.startSearch('When to plant out broad beans?');

try {
  // Production: leave `waitTimeout` at its default of 20 minutes; 0 shows the timeout path here.
  search = await client.waitForSearch(search.id, { waitTimeout: 0 });
} catch (error) {
  if (!(error instanceof SearchWaitTimeoutError) || error.searchId === undefined) {
    throw error;
  }
  console.log(`Still running: ${error.searchId}`);
  search = await client.waitForSearch(error.searchId);
}
console.log(`Search ${search.id}: ${search.status}`);
```

## Retries, timeouts, and deadlines

The SDK sends a request again after no response, a `5xx` status code other than `525` and `526`, or a `429 Too Many
Requests` response whose `Retry-After` time is within `maxRetryWait` or that has no `Retry-After` header. After a `429
Too Many Requests` response, it waits until the time in the `Retry-After` header, plus up to 1 second. Otherwise, it
waits up to 1 second before the first retry and up to 2 seconds before the second. The SDK sends each search with an
`Idempotency-Key` header, so a retry of a search can't create a second search. If an earlier request with the same
idempotency key is still creating the search, the SDK waits and sends the search again until the earlier request
finishes. If that takes too long, it throws `SearchOutcomeUnknownError`: after 15 seconds for `startSearch()`, and at
the end of `waitTimeout` for `performSearch()`. These waits don't count toward `maxRetries`, so `maxRetries: 0` doesn't
turn them off. See [Retry a search safely](./retry-a-search-safely.md).

You set the client options when you create the client, and the other options on a call. Each method that sends a request
also takes `requestTimeout`, `maxRetries`, and `maxRetryWait`, which replace the client's options for that call. The
replaced options also apply to the retries and checks of that call. To limit the total time of a call, retries and waits
included, pass an `AbortSignal` as `signal`, for example `AbortSignal.timeout(60_000)`. A call that its signal stops
rejects with the reason of the signal, not with an error of the SDK: a `TimeoutError` from `AbortSignal.timeout()`, or
the value that you pass to `abort()`. For `iterateSearches()`, the signal limits the whole loop and stops the request
for a page, but the loop still returns the rest of a page that it already has. Stopping a call doesn't stop or refund a
search that AlsoAsked has created, and loses the idempotency key that the SDK created for it, so create the key yourself
with `newIdempotencyKey()` when you might stop a call.

<!-- contract: typescript/options -->

| Option | Set on | Default (times in milliseconds) | What it does |
|---|---|---|---|
| `environment` | The client | Taken from the API key | The API that the API key must be for: sandbox or live. A key for the other API fails with a configuration error before any request. Use it in tests. |
| `baseUrl` | The client | Taken from the API key | Another server for the requests, for example a mock server. |
| `requestTimeout` | The client, or one call | 130,000 | How long each request attempt may take, including the response headers and body. |
| `maxRetries` | The client, or one call | 2 | How many times to send a request again after no response, a `5xx` status code, or a `429 Too Many Requests` response. `0` turns retries off. |
| `maxRetryWait` | The client, or one call | 60,000 | The longest wait in the `Retry-After` header of a `429 Too Many Requests` response that the SDK waits out before it sends the request again. A longer wait ends the call with the rate limit error. |
| `httpClient` | The client | The runtime's `fetch` | Your own HTTP client, for a proxy, your own certificate authorities, or a mock in tests. |
| `fetch` | The client | The runtime's `fetch` | Another name for the HTTP client option. Pass one or the other, not both. |
| `userAgentSuffix` | The client | None | Text that the SDK adds to the `User-Agent` header. |
| `logger` | The client | None | Your logger, which gets a debug message for each request attempt, retry, and response. The messages never include the API key, the webhook signing key, or a request or response body. |
| `dangerouslyAllowBrowser` | The client | `false` | Lets you create the client where the SDK detects a browser, for example in a test that runs in jsdom or happy-dom. Never pass it in code that runs in a browser, because the browser would get your API key. |
| `waitTimeout` | `performSearch()` and `waitForSearch()` | 1,200,000 | How long `performSearch()` and `waitForSearch()` wait for the search to complete. |
| `signal` | Each call | None | An `AbortSignal` that stops the call. |

<!-- contract:end -->

<!-- snippet: typescript/timeouts_and_cancellation -->
```ts
import { AlsoAskedClient, APITimeoutError, SearchOutcomeUnknownError } from 'alsoasked';

const terms = ['When to plant out broad beans?'];
const client = AlsoAskedClient.fromEnv();
// Created before the call, so it survives a timeout or a cancel.
const idempotencyKey = client.newIdempotencyKey();

// Production: leave `requestTimeout` at its default; 1 ms exercises the timeout path here.
const impatient = AlsoAskedClient.fromEnv({ requestTimeout: 1, maxRetries: 0 });
try {
  await impatient.getAccount();
} catch (error) {
  if (error instanceof APITimeoutError) {
    console.log(`Timed out after ${error.attempts} attempt`);
  }
}
try {
  await impatient.performSearch(terms, { idempotencyKey });
} catch (error) {
  if (error instanceof SearchOutcomeUnknownError) {
    console.log(
      `Outcome unknown; the error carries the key: ${error.idempotencyKey === idempotencyKey}`,
    );
  }
}

// A signal cancels a call; it doesn't stop or refund a search, and the key still identifies it.
const search = await client.performSearch(terms, {
  idempotencyKey,
  signal: AbortSignal.timeout(120_000),
});
console.log(`Search ${search.id}: ${search.status}`);
```

To retry in your own loop instead, with `maxRetries: 0` and one idempotency key for every attempt, see the
[retry loop example](https://github.com/AlsoAsked/also-asked-typescript/blob/v2.0.2/examples/core/retry-loop.ts).

With the default options, a call usually ends within these times. They count each attempt in full, its response body
included, and the waits between attempts. A `429 Too Many Requests` response that is slow to arrive adds time.
`waitTimeout` limits the whole of `performSearch()` and `waitForSearch()`, except the first check of
`waitForSearch()`, and a `signal` limits the whole of any call.

<!-- contract: typescript/blocking -->

| Call | Longest time with the default options |
|---|---|
| `getAccount()`, `listSearches()`, `getSearch()`, and `deleteSearch()` | 406 seconds (about 6.8 minutes) |
| `startSearch()` | 421 seconds (about 7 minutes) |
| `performSearch()` with one term, to the response | 406 seconds (about 6.8 minutes) |
| `performSearch()` and `waitForSearch()`, the whole call | 1,200 seconds (about 20 minutes) |

<!-- contract:end -->

`requestTimeout` limits each attempt from the start of the request to the end of the response body, so a large
response body must arrive within it. After the response headers arrive, the SDK also ends an attempt that gets no bytes
of the body for 30 seconds. `waitTimeout` limits the whole of `performSearch()` and `waitForSearch()`, the last read
included, except the first check of `waitForSearch()`. In Node.js, the built-in `fetch` stops waiting for response
headers after 300 seconds, so a `requestTimeout` longer than 300,000 milliseconds also needs your own `fetch` with an
`Agent` from the `undici` package whose `headersTimeout` is longer.

## Errors

Each error that the SDK throws extends `AlsoAskedError`, apart from the reason of a `signal` that stops a call, an error
from reading the body of the `Request` that you pass to `verifyWebhook()`, and the `TypeError` that the SDK throws when
your `httpClient` returns something that isn't a `Response`. Check for the errors that you handle differently with
`instanceof`, then for `AlsoAskedError`. `instanceof` works even if your app loads both the ES module and the CommonJS
copy of the package, and `isAlsoAskedError()` checks for the base class too.

<!-- snippet: typescript/catch_errors -->
```ts
import {
  AlsoAskedClient,
  AlsoAskedError,
  InsufficientCreditsError,
  RateLimitError,
  ValidationError,
} from 'alsoasked';

const client = AlsoAskedClient.fromEnv();

try {
  const search = await client.performSearch('how to make cold brew');
  console.log(`Search ${search.id} is complete`);
} catch (error) {
  if (error instanceof InsufficientCreditsError) {
    console.log('Out of credits');
  } else if (error instanceof RateLimitError) {
    console.log(`Rate limited; retry after ${(error.retryAfter ?? 0) / 1000} seconds`);
  } else if (error instanceof ValidationError) {
    for (const fieldError of error.fieldErrors) {
      console.log(`${fieldError.field}: ${fieldError.message}`);
    }
  } else if (error instanceof AlsoAskedError) {
    console.log(`${error.message} (request ID ${error.requestId ?? 'none'})`);
  } else {
    throw error;
  }
}
```

<!-- contract: typescript/errors -->

| Error class | Parent | API error types | Retryable |
|---|---|---|---|
| `AlsoAskedError` | None | None | Depends on the subclass |
| `ConfigurationError` | `AlsoAskedError` | None | No |
| `InvalidArgumentError` | `AlsoAskedError` | None | No |
| `APIError` | `AlsoAskedError` | Any other error response | Yes for a `5xx` status code other than `525` and `526` |
| `AuthenticationError` | `APIError` | `missing_api_key`, `api_access_disabled`, `invalid_api_key` | No |
| `InsufficientPlanError` | `APIError` | `insufficient_plan` | No |
| `InsufficientCreditsError` | `APIError` | `insufficient_credits` | No |
| `BadRequestError` | `APIError` | `invalid_body` | No |
| `NotFoundError` | `APIError` | `not_found` | No |
| `UnknownEndpointError` | `APIError` | `unknown_endpoint` | No |
| `MethodNotAllowedError` | `APIError` | `method_not_allowed` | No |
| `ValidationError` | `APIError` | `validation` | No |
| `IdempotencyKeyMismatchError` | `APIError` | `idempotency_key_mismatch` | No |
| `RateLimitError` | `APIError` | `rate_limit_exceeded` or any `429` response, whatever its type | Yes |
| `ServerError` | `APIError` | `internal_server` | Yes |
| `UnexpectedResponseError` | `AlsoAskedError` | None | No |
| `APIConnectionError` | `AlsoAskedError` | None | Yes |
| `APITimeoutError` | `APIConnectionError` | None | Yes |
| `SearchOutcomeUnknownError` | `AlsoAskedError` | None | No |
| `SearchWaitTimeoutError` | `AlsoAskedError` | None | No |
| `SearchDeletedError` | `AlsoAskedError` | None | No |
| `WebhookVerificationError` | `AlsoAskedError` | None | No |
| `WebhookMalformedBodyError` | `AlsoAskedError` | None | No |
| `WebhookBodyTooLargeError` | `AlsoAskedError` | None | No |

<!-- contract:end -->

Each error has the `retryable` property. An error from a response has `requestId` if the response had an `X-Request-Id`
header. `APIError`, `APIConnectionError`, `UnexpectedResponseError`, and `SearchOutcomeUnknownError`, and the classes
that extend them, also have `requestIds`, which lists the request ID of each response. Send the request ID to support
with a question about a request. An error response without an error type, for example an HTML page from a proxy, throws
`APIError` with its status code in `statusCode`, or `RateLimitError` for a `429 Too Many Requests` response. A `3xx`
response throws `UnexpectedResponseError`. For a search whose earlier attempt got no response, a `409 Conflict` response
with the error type `idempotency_key_in_progress`, or a `5xx` response other than `525`, `526`, or the error type
`internal_server`, the SDK throws `SearchOutcomeUnknownError` instead of the error of the last response, unless that
response shows that AlsoAsked created no search: the error type `invalid_body` with `400 Bad Request`,
`insufficient_credits` with `402 Payment Required`, or `validation` or `idempotency_key_mismatch` with
`422 Unprocessable Content`. For each error type, see [Errors](./errors.md). The [error handling
example](https://github.com/AlsoAsked/also-asked-typescript/blob/v2.0.2/examples/core/handle-errors.ts) handles each
error class.

The errors without an API error type are thrown in these cases:

- **`ConfigurationError`:** the client's setup or a webhook signing key isn't valid, for example a missing API key,
  a base URL that the SDK can't use, an API key for the other environment, a client option that the SDK doesn't know,
  or a client in a browser. The SDK sends nothing.
- **`InvalidArgumentError`:** an argument of a call fails a check before any request, for example an empty list of
  terms, a call option that the method doesn't know, or `waitTimeout` on `startSearch()`. The SDK sends nothing.
- **`APIConnectionError`:** no response arrived after the retries, or a `2xx` body was cut off.
  `APITimeoutError` extends it, for a time limit that ended before the whole response arrived.
- **`UnexpectedResponseError`:** a `3xx` response, or a complete `2xx` body that the SDK can't decode, such as a body
  that starts with a UTF-8 byte order mark.
- **`SearchOutcomeUnknownError`, `SearchWaitTimeoutError`, and `SearchDeletedError`:** see the following list and
  [Wait for a search](#wait-for-a-search).
- **`WebhookVerificationError` and `WebhookMalformedBodyError`:** see
  [Webhooks in your framework](#webhooks-in-your-framework).
- **`WebhookBodyTooLargeError`:** `verifyWebhook()` throws it when you pass a `Request` with a body larger than its
  limit, 32 MiB by default. Answer with `413 Content Too Large`. See
  [Webhooks in your framework](#webhooks-in-your-framework).

These errors need a decision in your code:

- **`SearchOutcomeUnknownError`:** the SDK sent a search, but no response showed whether AlsoAsked created it, so the
  search can exist. Send the same
  search again, with the `idempotencyKey` and the `searchInputs` of the error, before the time in `retryBefore`.
  AlsoAsked then returns the search without a second charge. See
  [Retry a search safely](./retry-a-search-safely.md).
- **`SearchWaitTimeoutError`:** the search is still running. Call `waitForSearch()` with the `searchId` of the error.
- **`RateLimitError`:** the SDK's retries ended, or the `Retry-After` time is later than `maxRetryWait` allows. Wait
  for `retryAfter` milliseconds, which is `undefined` if the response had no `Retry-After` header, then send the
  request again. An error from `iterateSearches()` has the `page` to continue from. When `waitTimeout` ends during the
  wait after a `429 Too Many Requests` response, the SDK throws `APITimeoutError` instead, or
  `SearchOutcomeUnknownError` if no response showed whether AlsoAsked created the search, so catch these too. See
  [Rate limits](./rate-limits.md).
- **An error with a `searchId` from `performSearch()`:** AlsoAsked created the search, and a check failed. The error's
  `retryable` property is `false`. Call `waitForSearch()` with the `searchId` of the error, and don't perform the
  search again.

## Webhooks in your framework

`verifyWebhook()` throws `ConfigurationError` for an empty signing key, or one whose first or last character isn't
printable ASCII or is a space, so set the key before your server receives a webhook event. It checks the
headers and the timestamp, verifies the signature, refuses a webhook event that is more than 5 minutes older or newer
than the clock of your server, and returns the event with its search. It takes the raw body as a `Uint8Array`, the
headers, and your webhook signing key. Where your framework gives you a web `Request`, call
`verifyWebhook(request, signingKey)` instead. A refused webhook event throws `WebhookVerificationError`, with the
cause in `reason`: answer it with `401 Unauthorized`. A webhook event with a valid signature but a body that the SDK
can't read throws `WebhookMalformedBodyError`: answer it with a `2xx` status code, so AlsoAsked doesn't send it again.
The SDK reads only the v1.1 format, so the webhook event of a search that you performed with API `v1` also throws
`WebhookMalformedBodyError`. One signing key signs the events of both APIs, so compare `event.environment` with the
`environment` property of your client, and answer an event of the other API with a `2xx` status code without using it.
AlsoAsked can send a webhook event more than once, so use `event.eventId` to do the work of each event once. Answer
each webhook event within 30 seconds, and do the work in a queued job. See
[Verify webhook signatures](./verify-webhook-signatures.md).

<!-- snippet: typescript/verify_webhook -->
```ts
import process from 'node:process';
import { verifyWebhook, WebhookMalformedBodyError, WebhookVerificationError } from 'alsoasked';
import { sampleWebhookBody, signWebhookForTesting } from 'alsoasked/testing';

const signingKey = process.env['ALSOASKED_WEBHOOK_SIGNING_KEY'] ?? '';

/** Returns the HTTP status to answer a delivery with. */
async function handle(
  rawBody: Uint8Array,
  headers: Record<string, string>,
  appEnvironment: string,
): Promise<number> {
  try {
    const event = await verifyWebhook(rawBody, headers, signingKey);
    if (event.environment !== appEnvironment) {
      console.log(`Ignored an event from ${event.environment ?? 'an unknown environment'}`);
      return 200;
    }
    console.log(`Event ${event.eventId} for search ${event.search.id}`);
    return 200;
  } catch (error) {
    if (error instanceof WebhookVerificationError) {
      console.log(`Rejected: ${error.reason}`);
      return 401;
    }
    if (error instanceof WebhookMalformedBodyError) {
      console.log('Malformed body; log it and answer 2xx so it is not redelivered');
      return 200;
    }
    throw error;
  }
}

const body = sampleWebhookBody();
const signed = await signWebhookForTesting(body, signingKey);

// A delivery without the signature headers is rejected.
await handle(body, { 'content-type': 'application/json' }, 'live');
// A signed delivery from another environment is acknowledged and ignored.
await handle(body, signed, 'sandbox');
// A signed delivery from this app's environment is accepted.
await handle(body, signed, 'live');
```

The webhook event of a large search is a large request: about 250 MB for 1,000 terms at a depth of 3. A body over the
limit of your framework, of your platform, or of a proxy in front of your app, never reaches `verifyWebhook()`. When you
pass a `Request`, the SDK checks the headers and the timestamp first, then reads at most 33,554,432 bytes (32 MiB) of
the body, and throws `WebhookBodyTooLargeError` for a larger one, or for a `Content-Length` header over the limit:
answer it with `413 Content Too Large`. To change the limit, pass `{ maxBodyBytes }` as the third argument, for example
a little more than the size of your largest search. The raw body form has no limit. Raise the limits, or perform large
searches with `notifyWebhooks: false` and get them with `getSearch()`.

| Framework | Raw body | Body limit | Settings |
| --- | --- | --- | --- |
| Express | `express.raw({ type: 'application/json', limit })` on the route | 100 KB (the default `limit` of `express.raw()`) | `limit: '1gb'`. Add the route before a global `app.use(express.json())`, so that the JSON parser doesn't read the body first. |
| Fastify | `addContentTypeParser('application/json', { parseAs: 'buffer', bodyLimit })`, in the plugin of the route | 1 MiB (the default `bodyLimit`) | `bodyLimit: 1_073_741_824` on that parser. |
| Hono | `c.req.raw`, the web `Request` | The limit of your server in Node.js and Deno. In Bun, `Bun.serve()` refuses a body over 128 MiB with `413 Content Too Large`. The SDK reads at most 32 MiB. | `maxBodyBytes: 1_073_741_824` in the options of `verifyWebhook()`. In Bun, also `maxRequestBodySize` in the options of `Bun.serve()`. |
| Next.js App Router | `request`, the web `Request` of the route handler | None in the route handler. With a proxy (middleware), Next.js reads at most 10 MB of the body (`experimental.proxyClientMaxBodySize`), and the signature check then fails. On Vercel, a function gets at most 4.5 MB. The SDK reads at most 32 MiB. | `maxBodyBytes` in the options of `verifyWebhook()`. With a proxy, also `experimental: { proxyClientMaxBodySize: '1gb' }` in `next.config.ts`. |
| Cloudflare Workers | `request`, the web `Request` | 100 MB on the Free and Pro plans. A Worker has 128 MB of memory, so a large body can fail before that limit. | Perform large searches with `notifyWebhooks: false`. |

The SDK repository has a complete handler for
[Express](https://github.com/AlsoAsked/also-asked-typescript/tree/v2.0.2/examples/webhooks/express),
[Fastify](https://github.com/AlsoAsked/also-asked-typescript/tree/v2.0.2/examples/webhooks/fastify),
[Hono](https://github.com/AlsoAsked/also-asked-typescript/tree/v2.0.2/examples/webhooks/hono),
[Next.js](https://github.com/AlsoAsked/also-asked-typescript/blob/v2.0.2/examples/nextjs/app/api/webhooks/alsoasked/route.ts),
and [Cloudflare Workers](https://github.com/AlsoAsked/also-asked-typescript/blob/v2.0.2/examples/workers/src/webhook.ts).

## Queue jobs and large searches

A job that performs a search can run more than once, for example when a worker stops. Create the idempotency key when
you create the job, and store it with the job. Each run then returns the same search, and AlsoAsked charges once, if
the run is within 24 hours of the first request and sends the same terms in the same order with the same options. See
[Retry a search safely](./retry-a-search-safely.md). This example uses BullMQ:

<!-- snippet: typescript/queue_job -->
```ts
import { fileURLToPath } from 'node:url';
import { AlsoAskedClient } from 'alsoasked';
import { type Queue, Worker } from 'bullmq';

interface SearchJob {
  readonly terms: readonly string[];
  readonly idempotencyKey: string;
}

/** Runs a stored search; a redelivered job passes the same key, so the search is replayed, not repeated. */
async function runSearch(job: SearchJob): Promise<string> {
  const client = AlsoAskedClient.fromEnv();
  const search = await client.performSearch(job.terms, { idempotencyKey: job.idempotencyKey });
  return `${search.id}: ${search.status}`;
}

/** Creates the key before queueing and stores it with the job; `jobId` also de-duplicates the add. */
async function enqueue(queue: Queue<SearchJob>, terms: readonly string[]): Promise<void> {
  const idempotencyKey = AlsoAskedClient.fromEnv().newIdempotencyKey();
  await queue.add('search', { terms, idempotencyKey }, { jobId: idempotencyKey });
}

// In your worker process:
//   const connection = { host: 'localhost', port: 6379 };
//   new Worker<SearchJob>('searches', (job) => runSearch(job.data), { connection });
//   await enqueue(new Queue<SearchJob>('searches', { connection }), ['When to plant out broad beans?']);
export { enqueue, runSearch, Worker };

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const idempotencyKey = AlsoAskedClient.fromEnv().newIdempotencyKey();
  console.log(await runSearch({ terms: ['When to plant out broad beans?'], idempotencyKey }));
}
```

A search with 1,000 terms at a depth of 3 has a body of about 250 MB. The SDK reads the whole body into memory, then
decodes it, so the process needs enough memory for the body and the decoded search. If the process runs out of memory,
raise the heap size of Node.js with `--max-old-space-size`. A Cloudflare Worker has 128 MB of memory, so get large
searches in Node.js, Bun, or Deno. Node.js can't hold a string larger than about 512 MB, so the SDK can't decode a
body larger than that. `requestTimeout` includes the time to read the body, so each attempt to get a large search must
end within it, 130,000 milliseconds by default. On a slow network, pass a longer `requestTimeout` to `getSearch()` or
`waitForSearch()`.

## HTTP client and network

The SDK sends its requests with the `fetch` of your runtime. To use a proxy, your own certificate authorities, or a mock
in tests, pass your own `fetch` as `httpClient`, or as `fetch`, which is another name for the same option. Pass only
one of the two: if you pass both, the client throws `ConfigurationError`. The option takes any function of the
`FetchLike` type that the package exports, so your function doesn't need the extra properties of your runtime's
`fetch`. The SDK still sets the URL, the headers, `redirect: 'manual'`, and its own `AbortSignal` on each request, so
your `fetch` must pass on the options that it gets.

<!-- snippet: typescript/custom_http_client -->
```ts
import { AlsoAskedClient } from 'alsoasked';

// A fetch that counts requests: any function with the platform's `fetch` signature works, for example
// one that routes through your own proxy agent.
let requests = 0;
const countingFetch: typeof fetch = async (input, init) => {
  requests += 1;
  return await fetch(input, init);
};

const client = AlsoAskedClient.fromEnv({ httpClient: countingFetch });
const account = await client.getAccount();
console.log(`Credits: ${account.credits} after ${requests} request`);
```

- **Redirects:** the SDK never follows a redirect, so a redirect can't send your API key to another host. A `3xx`
  response throws `UnexpectedResponseError`.
- **Proxies and certificate authorities:** these come from your runtime. The `fetch` of Node.js doesn't read the
  `HTTPS_PROXY` environment variable, unless you set `NODE_USE_ENV_PROXY=1` on Node.js 22.21 or later, or pass a `fetch`
  that uses a `ProxyAgent` from the `undici` package. Bun and Deno read `HTTPS_PROXY` themselves. Node.js trusts its own
  certificate authorities, and the ones in the file that the `NODE_EXTRA_CA_CERTS` environment
  variable names.
- **Compression:** the SDK doesn't set the `Accept-Encoding` header, so your runtime's `fetch` asks for the encodings
  that it supports and decompresses the response. See [Compression](./overview.md#compression).
- **Request size:** the API refuses a request body larger than 8 MB with `413 Content Too Large`, which throws
  `APIError`. See [Responses in other formats](./errors.md#responses-in-other-formats).
- **Logging:** the SDK logs nothing unless you pass a function as the `logger` client option. The SDK then calls the
  function with one message for each request attempt, retry, and response, for example
  `logger: (message) => console.debug(message)`. A message never contains the API key, the webhook signing key, or a
  request or response body. The SDK ignores an error that the function throws, and doesn't wait for a function that
  returns a promise. Its errors, and the string and JSON forms of its objects, never contain the API key, and the
  string and JSON forms of the account leave out the name and the email address.

## Runtimes and deployment

The SDK runs in Node.js, Bun, Deno, and Cloudflare Workers. In a serverless function, such as a Next.js route handler, a
Worker, or AWS Lambda, don't wait for a search: start it, answer, and get the result from a webhook event. Set
`maxRetryWait: 0`, so that the function doesn't wait through a rate limit, and pass a `signal` to each call. This Worker
does that, and the [Next.js
route](https://github.com/AlsoAsked/also-asked-typescript/blob/v2.0.2/examples/nextjs/app/api/searches/route.ts) does
the same:

<!-- snippet: typescript/serverless_workers -->
```ts
import {
  AlsoAskedClient,
  InvalidArgumentError,
  RateLimitError,
  SearchOutcomeUnknownError,
} from 'alsoasked';

interface Env {
  readonly ALSOASKED_API_KEY: string;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { terms } = (await request.json()) as { terms: string[] };
    // `maxRetryWait: 0` stops 429 sleeps; the signal bounds the rest. The result arrives by webhook.
    const client = new AlsoAskedClient(env.ALSOASKED_API_KEY, { maxRetryWait: 0 });
    // A caller that sends the request again sends the same key, so a retry can't start a second search.
    const idempotencyKey = request.headers.get('Idempotency-Key') ?? client.newIdempotencyKey();
    const headers = { 'Idempotency-Key': idempotencyKey };
    const signal = AbortSignal.timeout(10_000);
    try {
      const search = await client.startSearch(terms, {
        notifyWebhooks: true,
        idempotencyKey,
        signal,
      });
      return new Response(search.id, { status: 202, headers });
    } catch (error) {
      if (error instanceof InvalidArgumentError) {
        return new Response(error.message, { status: 400 });
      }
      if (error instanceof RateLimitError) {
        return new Response(String((error.retryAfter ?? 0) / 1000), { status: 429 });
      }
      if (error instanceof SearchOutcomeUnknownError || signal.aborted) {
        // The search may exist: the caller sends the same request again with this key.
        return new Response('Send the request again.', { status: 503, headers });
      }
      throw error;
    }
  },
} satisfies ExportedHandler<Env>;
```

The example takes the idempotency key from the `Idempotency-Key` header of the caller's request, makes one only if the
caller sent none, and returns the key in the `Idempotency-Key` header of its response. A caller that sends the same
request again with that key then gets the same search, not a second one. When the call ends with
`SearchOutcomeUnknownError`, or its signal stops it, the example answers with `503 Service Unavailable`, so that the
caller sends the same request again with the same key. It answers `InvalidArgumentError`, such as an empty list of
terms, with `400 Bad Request`.

## Testing

Test with a sandbox API key and `environment: Environment.SANDBOX`. To test without a network, pass a `fetch` that
returns responses as `httpClient`. The objects that the SDK returns are classes, so get them from a client with such a
`fetch`, not from object literals. In a test that runs in jsdom or happy-dom, pass `dangerouslyAllowBrowser: true`, or
the client throws `ConfigurationError`. To test your webhook handler, `alsoasked/testing` has a sample webhook body and
`signWebhookForTesting()`, which signs a body as AlsoAsked does:

<!-- snippet: typescript/testing -->
```ts
import { AlsoAskedClient, AlsoAskedError, verifyWebhook } from 'alsoasked';
import { sampleWebhookBody, signWebhookForTesting } from 'alsoasked/testing';

const signingKey = '0'.repeat(96);

// A fetch that answers the account call without a network.
const fakeFetch: typeof fetch = () =>
  Promise.resolve(
    Response.json({
      id: '6G8QgoK9ar0E1pB7Rl0LN5mxljdAvBWb',
      name: 'Example',
      email: 'example@example.com',
      plan_type: 'pro',
      credits: 110,
      web_credits: 100,
      api_credits: 10,
      credits_reset_at: '2023-02-01T00:00:00+00:00',
      registered_at: '2023-01-01T00:00:00+00:00',
    }),
  );
const client = new AlsoAskedClient('aa-sandbox-0000000000000000', { httpClient: fakeFetch });
console.log(`Credits: ${(await client.getAccount()).credits}`);

const body = sampleWebhookBody();
const tampered = new Uint8Array([...body, 0x20]);
const now = Date.now();
const deliveries = [
  { label: 'valid', sent: body, at: now },
  { label: 'tampered', sent: tampered, at: now },
  { label: 'stale', sent: body, at: now - 301_000 },
];
for (const { label, sent, at } of deliveries) {
  const headers = await signWebhookForTesting(body, signingKey, new Date(at));
  try {
    const event = await verifyWebhook(sent, headers, signingKey);
    // A handler set up for the sandbox ignores this live event: compare `event.environment`.
    console.log(`${label}: ${event.eventId} from ${event.environment}`);
  } catch (error) {
    if (!(error instanceof AlsoAskedError)) {
      throw error;
    }
    console.log(`${label}: ${error.name}`);
  }
}
```

The [Sandbox API](./sandbox.md) has test terms that return a server error and a rate limit error. The `[rate_limit]`
test term returns a `Retry-After` time 10 seconds later, so the SDK retries 2 times before it throws `RateLimitError`.
To get the error at once, pass `maxRetries: 0`.

## Versions and support

This page is for version 2 of the SDK, which calls version v1.1 of the AlsoAsked API. The SDK follows semantic
versioning, from version 1.0.0. A minor version can stop supporting a version of Node.js that has reached its end of
life: the SDK supports Node.js 22 until 2027-04-30. A deprecated name keeps working for at least 6 months, and a major
version removes it. Only the current major version gets fixes.

- [Source code](https://github.com/AlsoAsked/also-asked-typescript)
- [Examples](https://github.com/AlsoAsked/also-asked-typescript/tree/main/examples)
- [Changelog](https://github.com/AlsoAsked/also-asked-typescript/blob/main/CHANGELOG.md)
- [Security policy](https://github.com/AlsoAsked/also-asked-typescript/blob/main/SECURITY.md)

### Upgrade from version 1

Version 2 of the SDK changes these things, which can break code written for version 1:

- **Client:** the client has no `close()` method. A client, call, or `verifyWebhook()` option that the SDK doesn't know
  throws an error instead of being ignored, a client option of the wrong type throws `ConfigurationError`, and
  `startSearch()` throws `InvalidArgumentError` for `waitTimeout`. A base URL whose path ends in `/v1` throws
  `ConfigurationError`. In a browser, the client throws `ConfigurationError`, unless you pass `dangerouslyAllowBrowser:
  true` in a test.
- **Timeouts:** `requestTimeout` is 130,000 milliseconds by default for every call, and limits each attempt with its
  response body. Version 1 waited 30,000 milliseconds for the response headers, except for `performSearch()` with one
  term. `waitTimeout` must be a finite number.
- **Errors:** when `waitTimeout` ends during the wait after a `429 Too Many Requests` response, the SDK throws
  `APITimeoutError`, not `RateLimitError`. After AlsoAsked creates the search, an error from `performSearch()` has a
  `retryable` property of `false`: call `waitForSearch()` instead. A `2xx` body or a signed webhook body that starts
  with a UTF-8 byte order mark is refused.
- **Objects:** the account, a search, a page of searches and each search in it, a query, a result, and a webhook event
  are classes. Use the `deleted` property of a search instead of `isDeleted`.
- **Webhooks:** the webhook event of a search that you performed with API `v1` throws `WebhookMalformedBodyError`, and
  `WebhookFormat.V1` is gone. The `eventId` property of an event is always a string. With a `Request`,
  `verifyWebhook()` reads at most 32 MiB of the body by default, not 1 GiB.

Version 2 also adds the `logger` and `dangerouslyAllowBrowser` client options, the `fetch` name for `httpClient`, and
the `requestTimeout`, `maxRetries`, and `maxRetryWait` options on each call. For each change and the code to update, see
the [upgrade guide](https://github.com/AlsoAsked/also-asked-typescript/blob/v2.0.2/UPGRADE.md).

## Related

- [Official SDKs](./sdks.md)
- [Quickstart](./quickstart.md)
- [Errors](./errors.md)
- [Verify webhook signatures](./verify-webhook-signatures.md)
