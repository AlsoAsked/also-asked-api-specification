---
title: Official SDKs
description: Find the official AlsoAsked SDKs for Python, TypeScript, and PHP, what each SDK does for you, how to install it, and which method sends each API request.
type: concept
---

# Official SDKs

An SDK is an official AlsoAsked library that calls the AlsoAsked API for you in one programming language. There's an
SDK for Python, for TypeScript, and for PHP. If your code is in one of these languages, use the SDK instead of sending
HTTP requests yourself: the SDK does the parts of an integration that are easy to get wrong.

## What an SDK does for you

- **Waits for a search.** The SDK performs a search and checks it until it's complete. It waits 5, 10, 20, and 40
  seconds between the first checks, then checks every 60 seconds, for up to 20 minutes. See
  [How long a search can take](./how-a-search-runs.md#how-long-a-search-can-take).
- **Creates each search once.** The SDK sends an `Idempotency-Key` header with each search. If a request gets no
  response, the SDK sends it again with the same idempotency key, so AlsoAsked creates the search once and doesn't
  charge you twice. See
  [Retry a search safely](./retry-a-search-safely.md).
- **Retries what's safe to retry.** The SDK sends a request again after no response, a `5xx` status code other than
  `525` and `526`, or a `429 Too Many Requests` response with a wait of up to 60 seconds, 2 times by default. After a
  `429 Too Many Requests` response, it waits until the time in the `Retry-After` header, and otherwise it waits up to 2
  seconds. See [Rate limits](./rate-limits.md).
- **Has an error class for each error type.** Each error says whether you can send the request again, and an error from
  a response has the request ID for support. See [Errors](./errors.md).
- **Verifies webhook events.** The SDK verifies the signature of a webhook event, refuses an old webhook event, and
  returns the event as an object. See [Verify webhook signatures](./verify-webhook-signatures.md).
- **Picks the API from the API key.** A live API key goes to the live API, and a sandbox API key goes to the sandbox
  API. See [Sandbox API](./sandbox.md).

## Install an SDK

<!-- contract: all/packages -->

| SDK | Install | Import | Requires | Package | Source code |
|---|---|---|---|---|---|
| Python | `pip install alsoasked` | `from alsoasked import AlsoAskedClient` | Python 3.11 or later | [`alsoasked` on PyPI](https://pypi.org/project/alsoasked/) | [AlsoAsked/also-asked-python](https://github.com/AlsoAsked/also-asked-python) |
| TypeScript | `npm install alsoasked` | `import { AlsoAskedClient } from 'alsoasked';` | Node.js 22.12 or later, Bun, Deno or Cloudflare Workers; TypeScript 5.0 or later for the types | [`alsoasked` on npm](https://www.npmjs.com/package/alsoasked) | [AlsoAsked/also-asked-typescript](https://github.com/AlsoAsked/also-asked-typescript) |
| PHP | `composer require alsoasked/also-asked-php guzzlehttp/guzzle` | `use AlsoAsked\Api\AlsoAskedClient;` | PHP 8.3 or later, with Guzzle or symfony/http-client | [`alsoasked/also-asked-php` on Packagist](https://packagist.org/packages/alsoasked/also-asked-php) | [AlsoAsked/also-asked-php](https://github.com/AlsoAsked/also-asked-php) |

<!-- contract:end -->

<!-- contract: all/lookalikes -->

AlsoAsked doesn't publish `also-asked`, `alsoasked-sdk`, or `@alsoasked/sdk`. Install only the packages in the table.

<!-- contract:end -->

Each SDK can read your API key from the `ALSOASKED_API_KEY` environment variable, when you create the client with
`AlsoAskedClient.from_env()` in Python or `AlsoAskedClient.fromEnv()` in TypeScript and PHP. To perform your first
search, see the [Quickstart](./quickstart.md).

## Methods for each endpoint

The methods in each row send requests to the endpoint in that row, with the same fields as the endpoint. The last row
is a function that verifies a webhook event without a request. Each method has a documentation comment with an
example, so your editor shows how to call it.

<!-- contract: all/methods -->

| Endpoint | Python | TypeScript | PHP |
|---|---|---|---|
| `GET /v1.1/account` | `get_account()` | `getAccount()` | `getAccount()` |
| `GET /v1.1/search` | `list_searches()`, `iterate_searches()` | `listSearches()`, `iterateSearches()` | `listSearches()`, `iterateSearches()` |
| `POST /v1.1/search` | `perform_search()`, `start_search()` | `performSearch()`, `startSearch()` | `performSearch()`, `startSearch()` |
| `GET /v1.1/search/{searchId}` | `get_search()`, `wait_for_search()` | `getSearch()`, `waitForSearch()` | `getSearch()`, `waitForSearch()` |
| `DELETE /v1.1/search/{searchId}` | `delete_search()` | `deleteSearch()` | `deleteSearch()` |
| Verify a webhook signature (no request) | `verify_webhook()` | `verifyWebhook()` | `Webhooks::verify()` |

<!-- contract:end -->

## Versions and support

Each SDK follows semantic versioning: a breaking change comes only in a new major version. A minor version can stop
supporting a version of your language that has reached its end of life. A name that an SDK deprecates stays until a
later major version, and for at least 6 months. The current major version of each SDK calls version v1.1 of the
AlsoAsked API, and only the current major version gets fixes. To find what changed in a version, see the changelog in
the repository of the SDK.

## Related

- [Quickstart](./quickstart.md)
- [Authentication](./authentication.md)
- [Errors](./errors.md)
- [Webhooks](./webhooks.md)
