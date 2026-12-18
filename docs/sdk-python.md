---
title: Python SDK
description: Install the AlsoAsked Python SDK with pip install alsoasked, create a client, and find its methods, options, errors, webhook settings, and network behavior.
type: reference
---

# Python SDK

The Python SDK is the `alsoasked` package on PyPI. It calls the AlsoAsked API for you from Python: it waits for each
search, creates each search once, retries what's safe to retry, and verifies webhook events. Its source code is in the
[AlsoAsked/also-asked-python](https://github.com/AlsoAsked/also-asked-python) repository. For the other languages, see
[Official SDKs](./sdks.md).

## Install the SDK

<!-- contract: python/install -->

```sh
pip install alsoasked
```

The SDK needs Python 3.11 or later.

<!-- contract:end -->

The SDK sends its requests with httpx2, which pip installs with it. To perform a first search, set the
`ALSOASKED_API_KEY` environment variable to a sandbox API key, then run this code. See the
[Quickstart](./quickstart.md).

<!-- snippet: python/quickstart -->
```python
from alsoasked import AlsoAskedClient

with AlsoAskedClient.from_env() as client:
    search = client.perform_search(["how to brew coffee"], language="en", region="gb")
for query in search.queries:
    print(query.term)
    if not query.is_success:
        print(f"  status: {query.status}")
    for result in query.results_depth_first():
        print(f"  {result.question}")
if search.meta is not None:
    print(f"Credits left: {search.meta.credits}")
```

## Create a client

`AlsoAskedClient.from_env()` creates a client from these environment variables:

- `ALSOASKED_API_KEY`: your API key. A missing or empty value raises `ConfigurationError`.
- `ALSOASKED_BASE_URL`: optional. Another server for the requests, for example a mock server. A `base_url` argument
  takes precedence.

To pass the API key yourself, use `AlsoAskedClient(api_key)`. Both take the client options in
[Retries, timeouts, and deadlines](#retries-timeouts-and-deadlines).

The SDK picks the API from the prefix of the API key: `aa-live-` for the live API, and `aa-sandbox-` for the sandbox
API. With another prefix, the client needs `base_url`, with the API version in its path, such as
`https://example.test/v1.1`, over HTTPS or over HTTP to a loopback address. A `base_url` whose path ends in `/v1`
raises `ConfigurationError`, because the SDK calls API v1.1. The client's `environment` property is the
API that it calls: `Environment.LIVE`, `Environment.SANDBOX`, or `None` for another base URL with a key of another
prefix. In tests, pass `environment=Environment.SANDBOX`: a live API
key then raises `ConfigurationError` before the client sends any request, so a test can't spend live credits. See
[Sandbox API](./sandbox.md). The
[configuration example](https://github.com/AlsoAsked/also-asked-python/blob/v2.0.1/examples/core/configuration.py)
creates a client with options.

A client can't change after you create it, and you can share it between threads. Create one client for each process.
If your server or task queue forks worker processes, for example Gunicorn or Celery, create the client in each worker
after the fork. Close the client with a `with` block or `close()`. Closing is optional, and closes only the HTTP client
that the SDK created. Calls that are in progress when you close the client finish first. After `close()`, each new call
raises `ConfigurationError` before it sends a request, also with your own `http_client`. `new_idempotency_key()` still
works.

For `asyncio` code, use `AsyncAlsoAskedClient`. It has the same methods, which you await, and `iterate_searches()`
returns an asynchronous iterator for `async for`. `from_env()` and `new_idempotency_key()` don't need `await`. Close
the client with an `async with` block or `await client.close()`. The SDK supports `asyncio` only, not Trio.

## Methods

<!-- contract: python/methods -->

| Method | Request | Guide |
|---|---|---|
| `perform_search()` | `POST /v1.1/search` | [Perform a search](./perform-a-search.md) |
| `start_search()` | `POST /v1.1/search` | [Synchronous and asynchronous searches](./searches.md) |
| `wait_for_search()` | `GET /v1.1/search/{searchId}` | [Synchronous and asynchronous searches](./searches.md) |
| `get_search()` | `GET /v1.1/search/{searchId}` | [Search results](./search-results.md) |
| `list_searches()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `iterate_searches()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `delete_search()` | `DELETE /v1.1/search/{searchId}` | [Search history](./search-history.md) |
| `get_account()` | `GET /v1.1/account` | [Account](./account.md) |
| `new_idempotency_key()` | No request | [Retry a search safely](./retry-a-search-safely.md) |
| `verify_webhook()` | No request | [Verify webhook signatures](./verify-webhook-signatures.md) |

<!-- contract:end -->

Each method has a docstring with an example, and each field of each object is documented, so your editor shows how to
call a method. `verify_webhook()` is a function of the `alsoasked` module, not a method of the client.

A search, a page of searches, and an account have the response metadata in their `meta` field, and `delete_search()`
returns it: `request_id`, `ray_id`, `credits`, `rate_limit` (with `limit`, `remaining`, and `reset_at`),
`idempotency_key` for a search, and `replayed`, which is `True` when the API returned the search that an earlier request
with the same idempotency key created. The searches in a page, and a search from a webhook event, have no metadata.

## Wait for a search

`perform_search()` returns when the search is complete:

- With one term, it sends a synchronous request, and the API waits for up to 90 seconds before it responds. With 2 or
  more terms, or when `request_timeout`, `wait_timeout`, or `deadline` leaves less than 100 seconds, it sends an
  asynchronous request. See
  [Synchronous and asynchronous searches](./searches.md).
- If the search isn't complete, the SDK checks it with `GET /v1.1/search/{searchId}`. It waits 5, 10, 20, and 40
  seconds between the first checks, then checks every 60 seconds. `wait_for_search()` checks once at the start, then
  on the same schedule. `wait_timeout` doesn't limit that first check, so `wait_for_search()` with `wait_timeout=0`
  reads the search once and returns it if it's complete. A `429 Too Many Requests` response to a check makes the SDK
  wait until the time in the `Retry-After` header, within `wait_timeout`. Without a `Retry-After` header, the SDK waits
  longer after each `429 Too Many Requests` response in a row, up to 8 seconds. `max_retry_wait` and `max_retries`
  don't apply to the `429 Too Many Requests` responses of checks.
- It stops after `wait_timeout`, 1,200 seconds (20 minutes) by default, and raises `SearchWaitTimeoutError`. The search
  keeps running: to wait again, call `wait_for_search()` with the `search_id` of the error. If `wait_timeout` ends
  before AlsoAsked returns the search, it raises `SearchOutcomeUnknownError` if no response showed whether AlsoAsked
  created the search, or `APITimeoutError` otherwise. This is also true when `wait_timeout` ends during a wait after a
  `429 Too Many Requests` response.
- If the search is deleted while the SDK waits, it raises `SearchDeletedError`, or `NotFoundError` if a check gets a
  `404 Not Found` response. If the idempotency key returns a search that's already deleted, `perform_search()` raises
  `SearchDeletedError`, and `start_search()` returns the search with `deleted` set to `True`.

`perform_search()` doesn't raise an error for a search with the status `error` or `no_results`, or for terms that
failed. Check the `status` of the search and the `is_success` property of each query. See
[Search results](./search-results.md).

An error that `perform_search()` raises after AlsoAsked created the search, for example from a check, has the
`search_id` of the search, and its `retryable` attribute is `False`. Call `wait_for_search()` with that `search_id`,
not `perform_search()`, so that you don't pay for a second search.

In a web request, don't wait for a search. Call `start_search()`, which returns as soon as AlsoAsked creates the
search, and get the result from a [webhook event](./webhooks.md) or with `wait_for_search()` later:

<!-- snippet: python/start_and_wait -->
```python
from alsoasked import AlsoAskedClient

with AlsoAskedClient.from_env() as client:
    pending = client.start_search(["When to plant out broad beans?"])
    print(f"Started {pending.id}")
    search = client.wait_for_search(pending.id, wait_timeout=120)
    print(f"{search.id}: {search.status}")
```

<!-- snippet: python/wait_timeout -->
```python
"""A wait bound raises SearchWaitTimeoutError; resume waiting with the same search ID."""

import alsoasked
from alsoasked import AlsoAskedClient

with AlsoAskedClient.from_env() as client:
    search = client.start_search(["When to plant out broad beans?"])
    try:
        # Production: wait_timeout=1200; with 0 it reads the search once, then raises if running.
        search = client.wait_for_search(search.id, wait_timeout=0)
    except alsoasked.SearchWaitTimeoutError as error:
        print(f"Still running: {error.search_id}")
        if error.search_id is None:
            raise
        search = client.wait_for_search(error.search_id)
    print(f"Search {search.id}: {search.status}")
```

## Retries, timeouts, and deadlines

The SDK sends a request again after no response, a `5xx` status code other than `525` and `526`, or a `429 Too Many
Requests` response whose `Retry-After` time is within `max_retry_wait` or that has no `Retry-After` header. After a `429
Too Many Requests` response, it waits until the time in the `Retry-After` header. Otherwise, it waits up to 1 second
before the first retry and up to 2 seconds before the second. The SDK sends each search with an `Idempotency-Key`
header, so a retry of a search can't create a second search. If an earlier request with the same idempotency key is
still creating the search, the SDK waits and sends the search again until the earlier request finishes. If that takes
more than 15 seconds for `start_search()`, or more than `wait_timeout` or `deadline` allows for `perform_search()`, it
raises `SearchOutcomeUnknownError`. These waits don't count toward `max_retries`, so `max_retries=0`
doesn't turn them off. See [Retry a search safely](./retry-a-search-safely.md).

You set the client options when you create the client, and the other options on a call. Each method of
`AlsoAskedClient` and `AsyncAlsoAskedClient` that calls the API takes `deadline`. It also takes `request_timeout`,
`max_retries`, and `max_retry_wait`, which replace the client options for that call, including its retries and checks.
`request_timeout` must be more than 0, and `wait_timeout` and `deadline` must be finite and 0 or more. A value outside
these limits raises `ConfigurationError` on the client, and `InvalidArgumentError` on a call. For `iterate_searches()`,
`deadline` and the other options apply to the request for each page, not the whole loop. When `deadline` ends a call,
the error depends on how far the call got: `SearchWaitTimeoutError` if the search exists,
`SearchOutcomeUnknownError` if the SDK sent a search and no response showed whether AlsoAsked created it, or
`APITimeoutError` otherwise. A `deadline` that ends during the wait after a `429 Too Many Requests` response raises
one of these errors too, not `RateLimitError`.

With `AsyncAlsoAskedClient`, you can also stop a call with `asyncio.timeout()` or cancel its task. The SDK can't see an
`asyncio.timeout()` around a call, so a search with one term still sends a synchronous request that can take 90
seconds. To limit a search to less than about 100 seconds, set `deadline` or `wait_timeout`. Cancelling a call doesn't
stop or refund a search that AlsoAsked has created, and loses the idempotency key that the SDK created for it, so
create the key yourself with `new_idempotency_key()` when you might cancel.

<!-- contract: python/options -->

| Option | Set on | Default (times in seconds) | What it does |
|---|---|---|---|
| `environment` | The client | Taken from the API key | The API that the API key must be for: sandbox or live. A key for the other API fails with a configuration error before any request. Use it in tests. |
| `base_url` | The client | Taken from the API key | Another server for the requests, for example a mock server. |
| `request_timeout` | The client, or one call | 130 | How long each request attempt may take, including the response headers and body. |
| `max_retries` | The client, or one call | 2 | How many times to send a request again after no response, a `5xx` status code, or a `429 Too Many Requests` response. `0` turns retries off. |
| `max_retry_wait` | The client, or one call | 60 | The longest wait in the `Retry-After` header of a `429 Too Many Requests` response that the SDK waits out before it sends the request again. A longer wait ends the call with the rate limit error. |
| `http_client` | The client | Created by the SDK | Your own HTTP client, for a proxy, your own certificate authorities, or a mock in tests. |
| `user_agent_suffix` | The client | None | Text that the SDK adds to the `User-Agent` header. |
| `logger` | The client | None | Your logger, which gets a debug message for each request attempt, retry, and response. The messages never include the API key, the webhook signing key, or a request or response body. |
| `wait_timeout` | `perform_search()` and `wait_for_search()` | 1,200 | How long `perform_search()` and `wait_for_search()` wait for the search to complete. |
| `deadline` | Each call | None | The longest time that one call can take, retries included. |

<!-- contract:end -->

<!-- snippet: python/timeouts_and_cancellation -->
```python
"""Bound a call with a request timeout, and resend with the key you generated before it."""

import alsoasked
from alsoasked import AlsoAskedClient

terms = ["When to plant out broad beans?"]
with AlsoAskedClient.from_env() as client:
    # Created before the call, so it survives a timeout or a cancel.
    key = client.new_idempotency_key()
    # Production: leave request_timeout at its default; 0.001 exercises the timeout path here.
    with AlsoAskedClient.from_env(request_timeout=0.001, max_retries=0) as impatient:
        try:
            impatient.perform_search(terms, idempotency_key=key)
        except alsoasked.SearchOutcomeUnknownError as error:
            print(f"Outcome unknown; the error carries the key: {error.idempotency_key == key}")
    search = client.perform_search(terms, idempotency_key=key)
    print(f"Search {search.id}: {search.status}")
```

To retry in your own loop instead, with `max_retries=0` and one idempotency key for every attempt, see the
[retry loop example](https://github.com/AlsoAsked/also-asked-python/blob/v2.0.1/examples/core/retry_loop.py).

`request_timeout` limits each request attempt as a whole, from the connection to the last byte of the response body, to
130 seconds by default. After the response headers arrive, the SDK also ends a body read that gets no bytes for 30
seconds. With the default options, a call usually ends within these times, the body of the last response included. The
times count a `429 Too Many Requests` response as one that arrives at once, so a `429 Too Many Requests` response that
is slow to arrive adds time. `deadline` limits a whole call, and so does `asyncio.timeout()` around a call of
`AsyncAlsoAskedClient`.

<!-- contract: python/blocking -->

| Call | Longest time with the default options |
|---|---|
| `get_account()`, `list_searches()`, `get_search()`, and `delete_search()` | 406 seconds (about 6.8 minutes) |
| `start_search()` | 421 seconds (about 7 minutes) |
| `perform_search()` with one term, to the response | 406 seconds (about 6.8 minutes) |
| `perform_search()` and `wait_for_search()`, the whole call | 1,200 seconds (about 20 minutes) |

<!-- contract:end -->

`wait_timeout` limits the whole of `perform_search()` and `wait_for_search()`, the last read included, except the first
check of `wait_for_search()`, and `deadline` limits the whole of any call. A large response body must arrive within
`request_timeout` too: to get a large search on a slow network, raise `request_timeout`. See
[Queue jobs and large searches](#queue-jobs-and-large-searches).

With `AlsoAskedClient`, a server that sends the response headers or the body a few bytes at a time can make a call take
longer than `request_timeout`, `wait_timeout`, or `deadline`. This is true with the HTTP client that the SDK creates and
with your own `httpx2.Client`. `AsyncAlsoAskedClient` limits each request attempt and body read with
`asyncio.timeout()`, so its limits hold, also with your own `httpx2.AsyncClient`.

## Errors

Each error that the SDK raises is a subclass of `AlsoAskedError`, apart from the `TypeError` that `verify_webhook()`
raises for a body that isn't `bytes`. Catch the errors that you
handle differently, then `AlsoAskedError`. Catch them through the `alsoasked` module, as in the example, because Django
and other libraries also have classes with names such as `ValidationError`.

<!-- snippet: python/catch_errors -->
```python
import alsoasked
from alsoasked import AlsoAskedClient

try:
    with AlsoAskedClient.from_env() as client:
        search = client.perform_search(["how to make cold brew"])
    print(f"Search {search.id} is complete")
except alsoasked.InsufficientCreditsError:
    print("Out of credits")
except alsoasked.RateLimitError as error:
    print(f"Rate limited; retry after {error.retry_after} seconds")
except alsoasked.ValidationError as error:
    for field_error in error.field_errors:
        print(f"{field_error.field}: {field_error.message}")
except alsoasked.AlsoAskedError as error:
    print(f"{error} (request ID {error.request_id})")
```

<!-- contract: python/errors -->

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

Each error has the `retryable` attribute. An error from a response has `request_id` if the response had an
`X-Request-Id` header. `APIError`, `APIConnectionError`, `UnexpectedResponseError`, and `SearchOutcomeUnknownError`,
and the classes that extend them, also have `request_ids`, which lists the request ID of each response. Send the
request ID to support with a question about a request. An error response without an error type, for example an HTML
page from a proxy, raises `APIError` with its status code in `status_code`, or `RateLimitError` for a `429 Too Many
Requests` response. A `3xx` response raises `UnexpectedResponseError`. For a search whose earlier attempt got no
response, a `409 Conflict` response with the error type `idempotency_key_in_progress`, or a `5xx` response other than
`525`, `526`, or the error type `internal_server`, the SDK raises `SearchOutcomeUnknownError` instead of the error of
the last response, unless that response shows that AlsoAsked created no search: a `400 Bad Request` response with the
error type `invalid_body`, a `402 Payment Required` response with `insufficient_credits`, or a `422 Unprocessable
Content` response with `validation` or `idempotency_key_mismatch`. For each error type, see [Errors](./errors.md). The
[error handling example](https://github.com/AlsoAsked/also-asked-python/blob/v2.0.1/examples/core/handle_errors.py)
handles each error class.

The errors without an API error type are raised in these cases:

- **`ConfigurationError`:** the client's setup or a webhook signing key isn't valid, for example a missing API key,
  a base URL that the SDK can't use, an API key for the other environment, or a `logger` that is an `async def`
  function. A call on a closed client raises it too. The SDK sends nothing.
- **`InvalidArgumentError`:** an argument of a call fails a check before any request, for example an empty list of
  terms. The SDK sends nothing.
- **`APIConnectionError`:** no response arrived after the retries, or a `2xx` body was cut off.
  `APITimeoutError` extends it, for a time limit that ended with no response.
- **`UnexpectedResponseError`:** a `3xx` response, or a complete `2xx` body that the SDK can't decode.
- **`SearchOutcomeUnknownError`, `SearchWaitTimeoutError`, and `SearchDeletedError`:** see the following list and
  [Wait for a search](#wait-for-a-search).
- **`WebhookVerificationError` and `WebhookMalformedBodyError`:** see
  [Webhooks in your framework](#webhooks-in-your-framework).
- **`WebhookBodyTooLargeError`:** see [Webhooks in your framework](#webhooks-in-your-framework).

These errors need a decision in your code:

- **`SearchOutcomeUnknownError`:** the SDK sent a search, but no response showed whether AlsoAsked created it, so the
  search can exist. Send the same
  search again, with the `idempotency_key` and the `search_inputs` of the error, before the time in `retry_before`.
  AlsoAsked then returns the search without a second charge. See
  [Retry a search safely](./retry-a-search-safely.md).
- **`SearchWaitTimeoutError`:** the search is still running. Call `wait_for_search()` with the `search_id` of the error.
- **`RateLimitError`:** the SDK's retries ended, or the `Retry-After` time is later than `max_retry_wait` allows. Wait
  for `retry_after` seconds if it isn't `None`, then send the request again. An error from `iterate_searches()` has the
  `page` to continue from. When `deadline` or `wait_timeout` ends during the wait after a `429 Too Many Requests`
  response, the SDK raises a timeout error instead, not `RateLimitError`, so catch `APITimeoutError` too around a
  call with a `deadline`. See [Rate limits](./rate-limits.md).

The Python SDK never raises `WebhookBodyTooLargeError`: `verify_webhook()` takes a body that your framework already
read, so the body limit is the limit of your framework.

## Webhooks in your framework

`alsoasked.verify_webhook()` takes the raw body, the headers, and your webhook signing key. A signing key that is empty,
or that starts or ends with a space, a control character, or a character outside printable ASCII, raises
`ConfigurationError`, so set the key before your server receives a webhook event. `verify_webhook()` refuses a webhook
event that is more than 5 minutes older or newer than the clock of your server, then verifies the signature, and
returns the event with its search. A refused webhook event raises `WebhookVerificationError`, with the cause in
`reason`: answer it with `401 Unauthorized`. A webhook event with a valid signature but a body that the SDK can't read
raises `WebhookMalformedBodyError`: answer it with a `2xx` status code, so AlsoAsked doesn't send it again. A webhook
event in the v1 format, for a search that you performed with API `v1`, has no `event_id` field and raises
`WebhookMalformedBodyError` too. One signing key signs the events of both APIs, so compare `event.environment` with the
`environment` property of your client, and answer an event of the other API with a `2xx` status code without using it.
Answer each webhook event within 30 seconds, and do the work in a queued job. See [Verify webhook
signatures](./verify-webhook-signatures.md).

<!-- snippet: python/verify_webhook -->
```python
"""Verify a webhook event from raw bytes and headers, as a handler would."""

import os
import time

import alsoasked
from alsoasked.testing import SAMPLE_WEBHOOK_BODY, sign_webhook_for_testing

signing_key = os.environ["ALSOASKED_WEBHOOK_SIGNING_KEY"]


def handle(raw_body: bytes, headers: dict[str, str], app_environment: str) -> int:
    """Return the HTTP status to answer a delivery with."""
    try:
        event = alsoasked.verify_webhook(raw_body, headers, signing_key)
    except alsoasked.WebhookVerificationError as error:
        print(f"Rejected: {error.reason}")
        return 401
    except alsoasked.WebhookMalformedBodyError:
        print("Malformed body; log it and answer 2xx so it isn't redelivered")
        return 200
    if event.environment != app_environment:
        print(f"Ignored an event from {event.environment}")
        return 200
    print(f"Event {event.event_id} for search {event.search.id}")
    return 200


signed = sign_webhook_for_testing(SAMPLE_WEBHOOK_BODY, signing_key, int(time.time()))
# A delivery without the signature headers is rejected.
handle(SAMPLE_WEBHOOK_BODY, {"Content-Type": "application/json"}, "live")
# A signed delivery from another environment is acknowledged and ignored.
handle(SAMPLE_WEBHOOK_BODY, signed, "sandbox")
# A signed delivery from this app's environment is accepted.
handle(SAMPLE_WEBHOOK_BODY, signed, "live")
```

The webhook event of a large search is a large request: about 250 MB for 1,000 terms at a depth of 3. A body over the
limit of your framework, or of a proxy in front of your app, never reaches `verify_webhook()`. Raise the limit, or
perform large searches with `notify_webhooks=False` and get them with `get_search()`.

| Framework | Raw body | Body limit | Settings |
| --- | --- | --- | --- |
| Django | `request.body` | 2,621,440 bytes (`DATA_UPLOAD_MAX_MEMORY_SIZE`). Reading a larger `request.body` raises `RequestDataTooBig`, which Django answers with `400 Bad Request` unless your view catches it. | `DATA_UPLOAD_MAX_MEMORY_SIZE = 1024 * 1024 * 1024` in your settings, and `@csrf_exempt` on the view. Without `@csrf_exempt`, Django answers with `403 Forbidden`. |
| Flask | `request.get_data()` | None (`MAX_CONTENT_LENGTH` is `None`) | None |
| FastAPI | `await request.body()` | None. With `max_body_size`, a larger body gets `413 Content Too Large`. | If you set `max_body_size`, set it to more than your largest webhook event. |

The SDK repository has a complete handler for
[Django](https://github.com/AlsoAsked/also-asked-python/tree/v2.0.1/examples/webhooks/django),
[Flask](https://github.com/AlsoAsked/also-asked-python/tree/v2.0.1/examples/webhooks/flask), and
[FastAPI](https://github.com/AlsoAsked/also-asked-python/tree/v2.0.1/examples/webhooks/fastapi).

## Queue jobs and large searches

A job that performs a search can run more than once, for example when a worker stops. Create the idempotency key when
you create the job, and store it with the job. Each run then returns the same search, and AlsoAsked charges once, if
the run is within 24 hours of the first request and sends the same terms in the same order with the same options. See
[Retry a search safely](./retry-a-search-safely.md).

<!-- snippet: python/queue_job -->
```python
"""A Celery task that keeps the idempotency key with the job, so a redelivery is safe."""

from alsoasked import AlsoAskedClient
from celery import Celery

app = Celery("searches", broker="redis://localhost:6379/0")


def run_search(terms: list[str], idempotency_key: str) -> str:
    """Run a stored search; a redelivered task passes the same key, so it can't charge twice."""
    with AlsoAskedClient.from_env() as client:
        search = client.perform_search(terms, idempotency_key=idempotency_key)
        return f"{search.id}: {search.status}"


run_search_task = app.task(name="run_search")(run_search)


def enqueue(terms: list[str]) -> None:
    """Create the key before queueing, then store it with the job."""
    with AlsoAskedClient.from_env() as client:
        key = client.new_idempotency_key()
    run_search_task.apply_async(args=[terms, key])


if __name__ == "__main__":
    with AlsoAskedClient.from_env() as client:
        key = client.new_idempotency_key()
    print(run_search(["When to plant out broad beans?"], key))
```

A search with 1,000 terms at a depth of 3 has a body of about 250 MB. The SDK reads the whole body into memory, then
decodes it. The SDK needs no setting for it, only enough memory for the body and the decoded search. The whole body
must arrive within `request_timeout`, 130 seconds by default. On a slow network, raise `request_timeout` for the call
that gets a large search, for example `client.get_search(search_id, request_timeout=600)`.

## HTTP client and network

The SDK sends its requests with httpx2. To use a proxy, your own certificate authorities, or a mock in tests, pass your
own `httpx2.Client` as `http_client` (an `httpx2.AsyncClient` for `AsyncAlsoAskedClient`). The SDK still sets the URL,
the headers, and the timeouts of each request, and doesn't close your client.

<!-- snippet: python/custom_http_client -->
```python
"""Inject an httpx2 client; the SDK still sets the URL, timeouts and no redirects."""

import httpx2
from alsoasked import AlsoAskedClient

with httpx2.Client() as http_client, AlsoAskedClient.from_env(http_client=http_client) as client:
    account = client.get_account()
    print(f"Credits: {account.credits}")
```

- **Redirects:** the SDK never follows a redirect, so a redirect can't send your API key to another host. A `3xx`
  response raises `UnexpectedResponseError`.
- **Proxies and certificate authorities:** the HTTP client that the SDK creates reads the `HTTPS_PROXY`,
  `HTTP_PROXY`, and `NO_PROXY` environment variables, and the `SSL_CERT_FILE` environment variable for certificate
  authorities.
- **Compression:** httpx2 sends the `Accept-Encoding` header, and the SDK decompresses the response. It supports
  `gzip` and `deflate`, `br` if the `brotli` or `brotlicffi` package is installed, and `zstd` on Python 3.14 or later,
  or on Python 3.11 to 3.13 if the `backports.zstd` package is installed, for example with `httpx2[zstd]`. A `2xx`
  response with a `Content-Encoding` header that no decoder handles raises `UnexpectedResponseError`, which names the
  encoding.
  See [Compression](./overview.md#compression).
- **Request size:** the API refuses a request body larger than 8 MB with `413 Content Too Large`, which raises
  `APIError`. See [Responses in other formats](./errors.md#responses-in-other-formats).
- **Logging:** the SDK logs only if you pass the `logger` client option: a `logging.Logger` or
  `logging.LoggerAdapter`, which gets each message at the `DEBUG` level, or a function that takes one string. The SDK
  logs one message for each request attempt, retry, and response. An `async def` function raises `ConfigurationError`
  when you create the client. The SDK ignores an error that your logger raises, so a logger can't fail a call. httpx2
  logs the method, the URL, and the status code of each request at the `INFO` level with the `httpx2` logger, without
  the headers. The log messages and errors of the SDK, and the string forms of its objects, never contain the API key,
  and the string form of the account leaves out the name and the email address. The log messages of the SDK never
  contain a webhook signing key, a body, or the headers.

## Runtimes and deployment

In a serverless function, such as AWS Lambda, don't wait for a search: start it,
answer, and get the result from a webhook event. Set `max_retry_wait=0`, so that the function doesn't sleep through a
rate limit wait, and set `deadline` on each call:

<!-- snippet: python/serverless -->
```python
"""A Lambda-style handler: no retry wait, a deadline per call, the caller's idempotency key, and results by webhook."""

import json
from typing import cast

import alsoasked
from alsoasked import AlsoAskedClient


def handler(event: dict[str, object], context: object) -> dict[str, object]:
    """Start a search with the caller's idempotency key, and let the webhook carry the result."""
    _ = context
    body = cast("dict[str, object]", json.loads(str(event.get("body") or "{}")))
    terms_value = body.get("terms", ["When to plant out broad beans?"])
    terms = (
        [str(term) for term in cast("list[object]", terms_value)]
        if isinstance(terms_value, list)
        else [str(terms_value)]
    )
    headers = cast("dict[str, str]", event.get("headers") or {})
    # A caller that sends the request again sends the same key, so a retry can't start a second search.
    key = next(
        (value for name, value in headers.items() if name.lower() == "idempotency-key"), None
    )
    # A function shouldn't sleep through a rate-limit wait: raise at once and answer 429.
    with AlsoAskedClient.from_env(max_retry_wait=0) as client:
        key = key or client.new_idempotency_key()
        try:
            search = client.start_search(
                terms, notify_webhooks=True, idempotency_key=key, deadline=10
            )
        except alsoasked.InvalidArgumentError as error:
            return {"statusCode": 400, "body": error.message}
        except alsoasked.RateLimitError as error:
            return {"statusCode": 429, "body": str(error.retry_after)}
        except alsoasked.SearchOutcomeUnknownError:
            # The search may exist: the caller sends the same request again with this key.
            return {
                "statusCode": 503,
                "headers": {"Idempotency-Key": key},
                "body": "Send the request again.",
            }
        except alsoasked.AlsoAskedError as error:
            return {"statusCode": 500, "body": error.message}
    return {"statusCode": 202, "headers": {"Idempotency-Key": key}, "body": search.id}


if __name__ == "__main__":
    print(handler({"headers": {"Idempotency-Key": "lambda-example-request-1"}}, None))
```

The example takes the idempotency key from the `Idempotency-Key` header of the caller's request, and creates one only
if the header is missing. It returns the key in its response, so a caller that sends the request again sends the same
key, and can't start a second search. When the call ends with `SearchOutcomeUnknownError`, the example answers with
`503 Service Unavailable` and the key, so that the caller sends the same request again.

## Testing

Test with a sandbox API key and `environment=Environment.SANDBOX`. To test without a network, pass an `httpx2.Client`
with an `httpx2.MockTransport` as `http_client`. To test your webhook handler, `alsoasked.testing` has a sample webhook
body and `sign_webhook_for_testing()`, which signs a body as AlsoAsked does:

<!-- snippet: python/testing -->
```python
"""Test your own code with an injected transport and a signed webhook."""

import time

import alsoasked
import httpx2
from alsoasked import AlsoAskedClient
from alsoasked.testing import SAMPLE_WEBHOOK_BODY, sign_webhook_for_testing

SIGNING_KEY = "0" * 96


def account_handler(request: httpx2.Request) -> httpx2.Response:
    """Answer the account call without a network."""
    return httpx2.Response(
        200,
        json={
            "id": "6G8QgoK9ar0E1pB7Rl0LN5mxljdAvBWb",
            "name": "Example",
            "email": "example@example.com",
            "plan_type": "pro",
            "credits": 110,
            "web_credits": 100,
            "api_credits": 10,
            "credits_reset_at": "2023-02-01T00:00:00+00:00",
            "registered_at": "2023-01-01T00:00:00+00:00",
        },
        headers={"Content-Type": "application/json"},
    )


with (
    httpx2.Client(transport=httpx2.MockTransport(account_handler)) as http_client,
    AlsoAskedClient(
        "aa-sandbox-0000000000000000",
        environment=alsoasked.Environment.SANDBOX,
        http_client=http_client,
    ) as client,
):
    print(f"Credits: {client.get_account().credits}")

now = int(time.time())
for label, signed_body, sent_body, timestamp in [
    ("valid", SAMPLE_WEBHOOK_BODY, SAMPLE_WEBHOOK_BODY, now),
    ("tampered", SAMPLE_WEBHOOK_BODY, SAMPLE_WEBHOOK_BODY + b" ", now),
    ("stale", SAMPLE_WEBHOOK_BODY, SAMPLE_WEBHOOK_BODY, now - 301),
]:
    headers = sign_webhook_for_testing(signed_body, SIGNING_KEY, timestamp)
    try:
        event = alsoasked.verify_webhook(sent_body, headers, SIGNING_KEY)
    except alsoasked.AlsoAskedError as error:
        print(f"{label}: {type(error).__name__}")
    else:
        # A handler set up for the sandbox ignores this live event: compare event.environment.
        print(f"{label}: {event.event_id} from {event.environment}")
```

The [Sandbox API](./sandbox.md) has test terms that return a server error and a rate limit error. The `[rate_limit]`
test term returns a `Retry-After` time 10 seconds later, so the SDK retries 2 times before it raises `RateLimitError`.
To get the error at once, pass `max_retries=0`.

## Versions and support

The SDK follows semantic versioning, from version 1.0.0. This page is for version 2, which calls version v1.1 of the
AlsoAsked API. A minor version can stop supporting a version of Python that has reached its end of life: the SDK
supports Python 3.11 until 2027-10-31. Because `http_client` takes httpx2 types, support for httpx2 3 comes in a new
major version. A deprecated name keeps working for at least 6 months, and a major version removes it. Only the current
major version gets fixes.

- [Source code](https://github.com/AlsoAsked/also-asked-python)
- [Examples](https://github.com/AlsoAsked/also-asked-python/tree/main/examples)
- [Changelog](https://github.com/AlsoAsked/also-asked-python/blob/main/CHANGELOG.md)
- [Security policy](https://github.com/AlsoAsked/also-asked-python/blob/main/SECURITY.md)

### Upgrade from version 1

Version 2 changes these things. The
[upgrade guide](https://github.com/AlsoAsked/also-asked-python/blob/v2.0.1/UPGRADE.md) has the full list.

- **Request timeout:** `request_timeout` limits each request attempt with its response body, and is 130 seconds for
  every request. In version 1, it limited the time to the response headers, and was 30 seconds for each request other
  than the `POST /v1.1/search` request of `perform_search()` with one term. To keep a 30-second limit, pass
  `request_timeout=30`, which then includes the body. `request_timeout=0` raises `ConfigurationError`, and
  `wait_timeout` and `deadline` must be finite.
- **Errors after the search exists:** an error that `perform_search()` raises after AlsoAsked created the search has
  `retryable` set to `False`. Call `wait_for_search()` with its `search_id`. See
  [Wait for a search](#wait-for-a-search).
- **Rate limit waits:** when `deadline` or `wait_timeout` ends the wait after a `429 Too Many Requests` response, the
  SDK raises a timeout error, such as `APITimeoutError`, not `RateLimitError`.
- **Webhooks:** `verify_webhook()` raises `WebhookMalformedBodyError` for a webhook event in the API v1 format, and
  `WebhookFormat.V1` is gone. `event_id` is always a string. Remove code that reads an `environment` of `None` as a
  webhook event in the v1 format.
- **Deleted searches:** the `is_deleted` property of `Search` and `SearchSummary` is gone. Read `deleted`.
- **Closed client:** after `close()`, a call raises `ConfigurationError`, not `RuntimeError`, also with your own
  `http_client`.
- **Base URL:** a `base_url` whose path ends in `/v1` raises `ConfigurationError`. Use `/v1.1`.
- **Response values:** an integer outside its range, or a time without a time zone, reads as missing. Times are in
  Coordinated Universal Time (UTC).
- **New options:** the `logger` client option, `deadline` on each method of `AsyncAlsoAskedClient`, and
  `request_timeout`, `max_retries`, and `max_retry_wait` on each method of both clients.

## Related

- [Official SDKs](./sdks.md)
- [Quickstart](./quickstart.md)
- [Errors](./errors.md)
- [Verify webhook signatures](./verify-webhook-signatures.md)
