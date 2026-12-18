---
title: PHP SDK
description: Install the AlsoAsked PHP SDK with composer require alsoasked/also-asked-php, create a client, and find its methods, options, errors, webhook settings, and network behavior.
type: reference
---

# PHP SDK

The PHP SDK is the `alsoasked/also-asked-php` package on Packagist. It calls the AlsoAsked API for you from PHP: it
waits for each search, creates each search once, retries what's safe to retry, and verifies webhook events. Its source
code is in the [AlsoAsked/also-asked-php](https://github.com/AlsoAsked/also-asked-php) repository. For the other
languages, see [Official SDKs](./sdks.md).

## Install the SDK

<!-- contract: php/install -->

```sh
composer require alsoasked/also-asked-php
```

The SDK needs PHP 8.3 or later.

<!-- contract:end -->

Composer installs Guzzle 7.8 or later, or Guzzle 8, with the SDK, and the SDK sends its requests with Guzzle unless you
pass another HTTP client. See [HTTP client and network](#http-client-and-network). Composer also installs the `psr/log`
package in version 2 or 3. The SDK needs the `json`, `hash`, and `filter` extensions. To move from an earlier version of
the SDK, see [Versions and support](#versions-and-support).

To perform a first search, set the `ALSOASKED_API_KEY` environment variable to a sandbox API key, then run this code.
See the [Quickstart](./quickstart.md).

<!-- snippet: php/quickstart -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\SearchOptions;

$client = AlsoAskedClient::fromEnv();
$search = $client->performSearch(['how to brew coffee'], new SearchOptions(language: 'en', region: 'gb'));

foreach ($search->queries as $query) {
    echo $query->term, "\n";
    if (!$query->isSuccess()) {
        echo "  status: {$query->status->value}\n";
    }
    foreach ($query->resultsDepthFirst() as $result) {
        echo "  {$result->question}\n";
    }
}
echo 'Credits left: ', $search->meta->credits ?? 'unknown', "\n";
```

## Create a client

`AlsoAskedClient::fromEnv()` creates a client from these environment variables, which it reads with `getenv()`, then
from `$_ENV` and `$_SERVER`:

- `ALSOASKED_API_KEY`: your API key. A missing or empty value throws `ConfigurationException`.
- `ALSOASKED_BASE_URL`: optional. Another server for the requests, for example a mock server. A `baseUrl` argument
  takes precedence.

To pass the API key yourself, use `new AlsoAskedClient($apiKey)`. Both take the client options in
[Retries, timeouts, and deadlines](#retries-timeouts-and-deadlines) as named arguments, and the `logger` option in
[HTTP client and network](#http-client-and-network). Times are in seconds. An API key that isn't printable ASCII without
spaces, or a `userAgentSuffix` that isn't printable ASCII, throws `ConfigurationException`.

The SDK picks the API from the prefix of the API key: `aa-live-` for the live API, and `aa-sandbox-` for the sandbox
API. With another prefix, the client needs `baseUrl`, with the API version in its path, such as
`https://example.test/v1.1`, over HTTPS or over HTTP to a loopback address. A base URL whose last path segment is `v1`
throws `ConfigurationException`, because the SDK calls API v1.1. In tests, pass `environment:
Environment::Sandbox`: a live API key then throws `ConfigurationException` before the client sends any request, so a
test can't spend live credits. See [Sandbox API](./sandbox.md). The client's `environment()` method returns the
`environment` that you passed, or else the API of the API key's prefix: `Environment::Live`, `Environment::Sandbox`, or
`null` for a key of another prefix without `environment`. The
[configuration example](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/examples/core/configuration.php) creates
a client with options.

A client can't change after you create it, so you can share one client across your app, for example as a singleton in
your service container. A client owns no connection, so it has no `close()` method. A client never serializes its API
key, so PHP can't restore a serialized client: don't put one in a queued job, and create or inject it where the job
runs.

## Methods

<!-- contract: php/methods -->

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
| `Webhooks::verify()` | No request | [Verify webhook signatures](./verify-webhook-signatures.md) |

<!-- contract:end -->

Each method has a doc comment with an example, and each property of each object is documented, so your editor shows how
to call a method. `Webhooks::verify()` is a static method of the `Webhooks` class, not a method of the client.
`iterateSearches()` returns an iterable for `foreach`. The search methods take the terms as an array, or one term as a
string, and the other search inputs as a `SearchOptions` object.

A search, a page of searches, and an account have the response metadata in their `meta` property, and `deleteSearch()`
returns it: `requestId`, `rayId`, `credits`, `rateLimit` (with `limit`, `remaining`, and `resetAt`), `idempotencyKey`
for a search, and `replayed`, which is `true` when the API returned the search that an earlier request with the same
idempotency key created. The searches in a page, and a search from a webhook event, have no metadata.

## Wait for a search

`performSearch()` returns when the search is complete:

- With one term, it sends a synchronous request, and the API waits for up to 90 seconds before it responds. With 2 or
  more terms, or when `requestTimeout`, `waitTimeout`, or the time left before `deadline` leaves less than 100
  seconds, it sends an asynchronous request. It also sends an asynchronous request through a PSR-18 client other than
  Guzzle or Symfony, because the SDK can't see the timeout of that client. See
  [Synchronous and asynchronous searches](./searches.md).
- If the search isn't complete, the SDK checks it with `GET /v1.1/search/{searchId}`. It waits 5, 10, 20, and 40
  seconds between the first checks, then checks every 60 seconds. `waitForSearch()` checks once at the start, then
  on the same schedule. A `429 Too Many Requests` response to a check makes the SDK wait until the time in the
  `Retry-After` header, or up to 8 seconds without a `Retry-After` header, within `waitTimeout`: `maxRetryWait` and
  `maxRetries` don't apply to the `429 Too Many Requests` responses of checks.
- It stops after `waitTimeout`, 1,200 seconds (20 minutes) by default, and throws `SearchWaitTimeoutException`. The
  search keeps running: to wait again, call `waitForSearch()` with the `searchId` of the exception. If `waitTimeout`
  ends before AlsoAsked returns the search, it throws `SearchOutcomeUnknownException` if no response showed whether
  AlsoAsked created the search, or `ApiTimeoutException` otherwise, also during a wait after a
  `429 Too Many Requests` response. A `waitTimeout` of `0` makes `waitForSearch()` read the search once: the first
  request of `waitForSearch()` has the time that `requestTimeout` and `deadline` allow.
- If the search is deleted while the SDK waits, it throws `SearchDeletedException`, or `NotFoundException` if a check
  gets a `404 Not Found` response.

`performSearch()` doesn't throw an exception for a search with the status `error` or `no_results`, or for terms that
failed. Check the `status` of the search and `isSuccess()` on each query. See [Search results](./search-results.md).
If `performSearch()` throws an exception after AlsoAsked created the search, the exception has the `searchId` of the
search, and `retryable` is `false`: call `waitForSearch()` with the `searchId`, and don't perform the search again,
unless the exception says that the search is deleted or not found.

In a web request, don't wait for a search. Call `startSearch()`, which returns as soon as AlsoAsked creates the
search, and get the result from a [webhook event](./webhooks.md) or with `waitForSearch()` later:

<!-- snippet: php/start_and_wait -->
```php
use AlsoAsked\Api\AlsoAskedClient;

$client = AlsoAskedClient::fromEnv();
$pending = $client->startSearch(['When to plant out broad beans?']);
echo "Started {$pending->id}\n";

$search = $client->waitForSearch($pending->id, waitTimeout: 120);
echo "{$search->id}: {$search->status?->value}\n";
```

<!-- snippet: php/wait_timeout -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\SearchWaitTimeoutException;

$client = AlsoAskedClient::fromEnv();
$search = $client->startSearch(['When to plant out broad beans?']);

try {
    // Production: waitTimeout: 1200; with 0 it reads the search once, then raises if it is still running.
    $search = $client->waitForSearch($search->id, waitTimeout: 0);
} catch (SearchWaitTimeoutException $e) {
    echo "Still running: {$e->searchId}\n";
    if ($e->searchId === null) {
        throw $e;
    }
    $search = $client->waitForSearch($e->searchId);
}
echo "Search {$search->id}: {$search->status?->value}\n";
```

## Retries, timeouts, and deadlines

The SDK sends a request again after no response, a `5xx` status code other than `525` and `526`, or a `429 Too Many
Requests` response whose `Retry-After` time is within `maxRetryWait` or that has no `Retry-After` header. After a `429
Too Many Requests` response, it waits until the time in the `Retry-After` header. Otherwise, it waits up to 1 second
before the first retry and up to 2 seconds before the second. The SDK sends each search with an `Idempotency-Key`
header, so a retry of a search can't create a second search. If an earlier request with the same idempotency key is
still creating the search, the SDK waits and sends the search again until the earlier request finishes. If that takes
longer than 15 seconds for `startSearch()`, or than `waitTimeout` or `deadline` allows for `performSearch()`, it throws
`SearchOutcomeUnknownException`. These waits don't count toward `maxRetries`, so `maxRetries: 0`
doesn't turn them off. See [Retry a search safely](./retry-a-search-safely.md).

You set the client options when you create the client, and the other options on a call. Each method that sends a
request also takes `requestTimeout`, `maxRetries`, and `maxRetryWait` as named arguments, which replace the client
options for that call, its retries, and its checks. A value that isn't valid throws `InvalidArgumentException` for a
call, or `ConfigurationException` for the client, before any request. To limit the total time of a call, retries and
waits included, pass `deadline`: a number of seconds from now, or a `DateTimeInterface` time. When the deadline passes,
`performSearch()` and `startSearch()` throw `SearchOutcomeUnknownException` if no response showed whether AlsoAsked
created the search, and `performSearch()` and `waitForSearch()` throw `SearchWaitTimeoutException` once AlsoAsked has
returned the search ID. Otherwise, the deadline throws `ApiTimeoutException`, also when it ends the wait after a `429
Too Many Requests` response. For `iterateSearches()`, a number of seconds limits each request for a page, and a time
limits the whole loop.

<!-- contract: php/options -->

| Option | Set on | Default (times in seconds) | What it does |
|---|---|---|---|
| `environment` | The client | Taken from the API key | The API that the API key must be for: sandbox or live. A key for the other API fails with a configuration error before any request. Use it in tests. |
| `baseUrl` | The client | Taken from the API key | Another server for the requests, for example a mock server. |
| `requestTimeout` | The client, or one call | 130 | How long each request attempt may take, including the response headers and body. |
| `maxRetries` | The client, or one call | 2 | How many times to send a request again after no response, a `5xx` status code, or a `429 Too Many Requests` response. `0` turns retries off. |
| `maxRetryWait` | The client, or one call | 60 | The longest wait in the `Retry-After` header of a `429 Too Many Requests` response that the SDK waits out before it sends the request again. A longer wait ends the call with the rate limit error. |
| `httpClient` | The client | Created by the SDK | Your own HTTP client, for a proxy, your own certificate authorities, or a mock in tests. |
| `userAgentSuffix` | The client | None | Text that the SDK adds to the `User-Agent` header. |
| `logger` | The client | None | Your logger, which gets a debug message for each request attempt, retry, and response. The messages never include the API key, the webhook signing key, or a request or response body. |
| `waitTimeout` | `performSearch()` and `waitForSearch()` | 1,200 | How long `performSearch()` and `waitForSearch()` wait for the search to complete. |
| `deadline` | Each call | None | The longest time that one call can take, retries included. |

<!-- contract:end -->

<!-- snippet: php/timeouts_and_cancellation -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\SearchOutcomeUnknownException;
use AlsoAsked\Api\SearchOptions;

$terms = ['When to plant out broad beans?'];
$client = AlsoAskedClient::fromEnv();

// Created before the call, so it survives a timeout.
$key = $client->newIdempotencyKey();
$options = new SearchOptions(idempotencyKey: $key);

// Production: leave requestTimeout at its default; 0.001 exercises the timeout path here.
$impatient = AlsoAskedClient::fromEnv(requestTimeout: 0.001, maxRetries: 0);

try {
    $impatient->performSearch($terms, $options, deadline: 30);
} catch (SearchOutcomeUnknownException $e) {
    echo 'Outcome unknown; the error carries the key: ', $e->idempotencyKey === $key ? 'true' : 'false', "\n";
}

$search = $client->performSearch($terms, $options);
echo "Search {$search->id}: {$search->status?->value}\n";
```

To retry in your own loop instead, with `maxRetries: 0` and one idempotency key for every attempt, see the
[retry loop example](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/examples/core/retry_loop.php).

With the default options, a call usually ends within these times. `requestTimeout` limits each request attempt, from
the connection to the last byte of the response body, so these times include reading a large body. A Guzzle client with
its stream handler can take up to 30 seconds longer for each attempt, and a PSR-18 client other than Guzzle or Symfony
keeps its own timeouts. See [HTTP client and network](#http-client-and-network). Only `deadline` limits a whole call.

<!-- contract: php/blocking -->

| Call | Longest time with the default options |
|---|---|
| `getAccount()`, `listSearches()`, `getSearch()`, and `deleteSearch()` | 406 seconds (about 6.8 minutes) |
| `startSearch()` | 421 seconds (about 7 minutes) |
| `performSearch()` with one term, to the response | 406 seconds (about 6.8 minutes) |
| `performSearch()` and `waitForSearch()`, the whole call | 1,200 seconds (about 20 minutes) |

<!-- contract:end -->

After the response headers arrive, the SDK also ends an attempt whose body gets no bytes for 30 seconds. `waitTimeout`
limits the whole of `performSearch()` and `waitForSearch()`, apart from the first request of `waitForSearch()`, which
only `requestTimeout` and `deadline` limit. `deadline` limits the whole of any call.

## Errors

Each exception that the SDK throws extends `AlsoAskedException`, apart from two `LogicException`s: the one that
`Client::create()`, the version 1 client, throws with a link to the upgrade guide, and the one that `unserialize()`
throws for a client. Catch the exceptions that you handle differently, then `AlsoAskedException`. Import the namespace
under an alias, as this example does, because Laravel and Symfony have classes with the same names, such as
`ValidationException` and `AuthenticationException`.

<!-- snippet: php/catch_errors -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception as AlsoAsked;

$client = AlsoAskedClient::fromEnv();

try {
    $search = $client->performSearch(['how to make cold brew']);
    echo "Search {$search->id} is complete\n";
} catch (AlsoAsked\InsufficientCreditsException) {
    echo "Out of credits\n";
} catch (AlsoAsked\RateLimitException $e) {
    echo "Rate limited; retry after {$e->retryAfter} seconds\n";
} catch (AlsoAsked\ValidationException $e) {
    foreach ($e->fieldErrors as $fieldError) {
        echo "{$fieldError->field}: {$fieldError->message}\n";
    }
} catch (AlsoAsked\AlsoAskedException $e) {
    echo $e->getMessage(), ' (request ID ', $e->requestId ?? 'none', ")\n";
}
```

<!-- contract: php/errors -->

| Error class | Parent | API error types | Retryable |
|---|---|---|---|
| `AlsoAskedException` | None | None | Depends on the subclass |
| `ConfigurationException` | `AlsoAskedException` | None | No |
| `InvalidArgumentException` | `AlsoAskedException` | None | No |
| `ApiException` | `AlsoAskedException` | Any other error response | Yes for a `5xx` status code other than `525` and `526` |
| `AuthenticationException` | `ApiException` | `missing_api_key`, `api_access_disabled`, `invalid_api_key` | No |
| `InsufficientPlanException` | `ApiException` | `insufficient_plan` | No |
| `InsufficientCreditsException` | `ApiException` | `insufficient_credits` | No |
| `BadRequestException` | `ApiException` | `invalid_body` | No |
| `NotFoundException` | `ApiException` | `not_found` | No |
| `UnknownEndpointException` | `ApiException` | `unknown_endpoint` | No |
| `MethodNotAllowedException` | `ApiException` | `method_not_allowed` | No |
| `ValidationException` | `ApiException` | `validation` | No |
| `IdempotencyKeyMismatchException` | `ApiException` | `idempotency_key_mismatch` | No |
| `RateLimitException` | `ApiException` | `rate_limit_exceeded` or any `429` response, whatever its type | Yes |
| `ServerException` | `ApiException` | `internal_server` | Yes |
| `UnexpectedResponseException` | `AlsoAskedException` | None | No |
| `ApiConnectionException` | `AlsoAskedException` | None | Yes |
| `ApiTimeoutException` | `ApiConnectionException` | None | Yes |
| `SearchOutcomeUnknownException` | `AlsoAskedException` | None | No |
| `SearchWaitTimeoutException` | `AlsoAskedException` | None | No |
| `SearchDeletedException` | `AlsoAskedException` | None | No |
| `WebhookVerificationException` | `AlsoAskedException` | None | No |
| `WebhookMalformedBodyException` | `AlsoAskedException` | None | No |
| `WebhookBodyTooLargeException` | `AlsoAskedException` | None | No |

<!-- contract:end -->

Each exception has the `retryable` property. An exception from a response has `requestId` if the response had an
`X-Request-Id` header. `ApiException`, `ApiConnectionException`, `UnexpectedResponseException`, and
`SearchOutcomeUnknownException` also have `requestIds`, which lists the request ID of each response. Send the request ID
to support with a question about a request. An error response without an error type, for example an HTML page from a
proxy, throws `ApiException` with its status code in `statusCode`. Each `429 Too Many Requests` response throws
`RateLimitException`, whatever its error type. A `3xx` response throws `UnexpectedResponseException`. For a search whose
earlier attempt got no response, a `409 Conflict` response with the error type `idempotency_key_in_progress`, or a `5xx`
response other than `525`, `526`, or the error type `internal_server`, the SDK throws `SearchOutcomeUnknownException`
instead of the error of the last response, unless that response shows that AlsoAsked created no search: the error types
`invalid_body`, `insufficient_credits`, `validation`, and `idempotency_key_mismatch`. For each error type, see
[Errors](./errors.md). The [error handling
example](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/examples/core/handle_errors.php) handles each exception
class that a client method throws.

The exceptions without an API error type are thrown in these cases:

- **`ConfigurationException`:** the client's setup or a webhook signing key isn't valid, for example a missing API key,
  an API key that isn't printable ASCII without spaces, a base URL that the SDK can't use, or an API key for the
  other environment. The SDK sends nothing.
- **`InvalidArgumentException`:** an argument of a call fails a check before any request, for example an empty list of
  terms or a negative `maxRetries` for one call. The SDK sends nothing.
- **`ApiConnectionException`:** no response arrived after the retries, or a `2xx` body was cut off.
  `ApiTimeoutException` extends it, for a time limit that ended with no response, or a `2xx` body that got no bytes
  for 30 seconds.
- **`UnexpectedResponseException`:** a `3xx` response, or a complete `2xx` body that the SDK can't decode, for example
  a body that the HTTP client left compressed.
- **`SearchOutcomeUnknownException`, `SearchWaitTimeoutException`, and `SearchDeletedException`:** see the following
  list and [Wait for a search](#wait-for-a-search).
- **`WebhookVerificationException` and `WebhookMalformedBodyException`:** see
  [Webhooks in your framework](#webhooks-in-your-framework).
- **`WebhookBodyTooLargeException`:** see [Webhooks in your framework](#webhooks-in-your-framework).

These exceptions need a decision in your code:

- **`SearchOutcomeUnknownException`:** the SDK sent a search, but no response showed whether AlsoAsked created it, so
  the search can exist. Send the same search again, with the `idempotencyKey` and the `searchInputs` of the
  exception, before the time in `retryBefore`. AlsoAsked then returns the search without a second charge. See
  [Retry a search safely](./retry-a-search-safely.md).
- **`SearchWaitTimeoutException`:** the search is still running. Call `waitForSearch()` with the `searchId` of the
  exception.
- **Any other exception from `performSearch()` with a `searchId`:** AlsoAsked created the search before the
  exception, so `retryable` is `false`. Call `waitForSearch()` with the `searchId` of the exception, and don't perform
  the search again. After `SearchDeletedException` or `NotFoundException`, the search is gone, so don't wait for it.
- **`RateLimitException`:** the SDK's retries ended, or the `Retry-After` time is later than `maxRetryWait` allows. Wait
  for `retryAfter` seconds, which is `null` if the response had no `Retry-After` header that the SDK could read, then
  send the request again. An exception from `iterateSearches()` has the `page` to continue from. See [Rate
  limits](./rate-limits.md).

## Webhooks in your framework

`Webhooks::verify()` verifies the signature, refuses a webhook event that is more than 5 minutes older or newer than the
clock of your server, and returns the event with its search. It takes the raw body as a string, the headers as an array,
and your webhook signing key. The header names can be in any case, and the keys of `$_SERVER`, such as
`HTTP_X_ALSOASKED_SIGNATURE`, work too. An empty signing key, or one that starts or ends with a space or with a
character that isn't printable ASCII, throws `ConfigurationException`. A refused webhook event throws
`WebhookVerificationException`, with the cause in `reason`: answer it with `401 Unauthorized`. A webhook event with a
valid signature but a body that the SDK can't read throws `WebhookMalformedBodyException`: answer it with a `2xx`
status code, so AlsoAsked doesn't send it again. A webhook event in the v1 format, for a search that you performed with
API `v1`, also throws `WebhookMalformedBodyException`. One signing key signs the events of both APIs, so compare the
event's environment with the environment of your app, for example with `$event->environment?->is(Environment::Live)`,
and answer an event of the other API with a `2xx` status code without
using it. The event's environment is an `EnvironmentValue`, so `===` with an `Environment` case is always `false`. The
other values that come from the API work in the same way: the status, language, and region of a search, the status of
a query, the plan type of an account, and the format and type of a webhook event. Each is a value object that keeps
the text that the API sent, so a value that is new to your version of the SDK still reads. Compare it with its `is()`
method, or `match` on its `case` property with a `default` arm, because `case` is `null` for a new value. Answer each
webhook event within 30 seconds, and do the work in a queued job.
See [Verify webhook signatures](./verify-webhook-signatures.md), which has a Laravel route. This example verifies a
webhook event without a framework:

<!-- snippet: php/verify_webhook -->
```php
use AlsoAsked\Api\Enum\Environment;
use AlsoAsked\Api\Exception\ConfigurationException;
use AlsoAsked\Api\Exception\WebhookMalformedBodyException;
use AlsoAsked\Api\Exception\WebhookVerificationException;
use AlsoAsked\Api\Testing\WebhookSigner;
use AlsoAsked\Api\Webhooks;

/**
 * Answer a delivery from its raw body and headers; no framework is needed.
 *
 * @param array<null|list<null|string>|string> $headers
 *
 * @return int the HTTP status to answer with
 *
 * @throws ConfigurationException
 */
function handle(string $rawBody, array $headers, string $signingKey, Environment $appEnvironment): int
{
    try {
        $event = Webhooks::verify($rawBody, $headers, $signingKey);
    } catch (WebhookVerificationException $e) {
        echo "Rejected: {$e->reason->value}\n";

        return 401;
    } catch (WebhookMalformedBodyException) {
        echo "Malformed body; log it and answer 2xx so it isn't redelivered\n";

        return 200;
    }
    if ($event->environment?->is($appEnvironment) !== true) {
        echo "Ignored an event from {$event->environment?->value}\n";

        return 200;
    }
    echo "Event {$event->eventId} for search {$event->search->id}\n";

    return 200;
}

$signingKey = getenv('ALSOASKED_WEBHOOK_SIGNING_KEY');
if ($signingKey === false || $signingKey === '') {
    throw new RuntimeException('ALSOASKED_WEBHOOK_SIGNING_KEY is not set');
}

$body = WebhookSigner::sampleBody();
$signed = WebhookSigner::sign($body, $signingKey);

// A delivery without the signature headers is rejected.
handle($body, ['Content-Type' => 'application/json'], $signingKey, Environment::Sandbox);
// A signed delivery from another environment is acknowledged and ignored.
handle($body, $signed, $signingKey, Environment::Sandbox);
// A signed delivery from this app's environment is accepted.
handle($body, $signed, $signingKey, Environment::Live);
```

The webhook event of a large search is a large request: about 250 MB for 1,000 terms at a depth of 3. A body over the
limit of your framework, or of a web server or proxy in front of your app, never reaches `Webhooks::verify()`. For
example, nginx refuses a body over 1 MB by default: raise `client_max_body_size`. In Laravel 13, a large search also
needs the settings in this table, or Laravel answers its webhook event with `413 Content Too Large`.
`Webhooks::verify()` takes the body as a string, so it has no limit of its own, and never throws
`WebhookBodyTooLargeException`. Set `memory_limit` to about 3 times your largest webhook event. Raise the limits, or
perform large searches with `notifyWebhooks: false` and get them with `getSearch()`.

| Framework | Raw body and headers | Body limit | Settings |
| --- | --- | --- | --- |
| Laravel | `$request->getContent()` and `$request->headers->all()` | `post_max_size` of PHP, 8 MB by default: the `ValidatePostSize` middleware answers a larger body with `413 Content Too Large`. From Laravel 13, the `TrimStrings` and `ConvertEmptyStringsToNull` middleware decode a JSON body, and answer `413 Content Too Large` when its keys add up to more than 20 MiB, which a search with a few hundred terms can reach. | `post_max_size` in `php.ini` or the PHP-FPM pool, more than your largest webhook event. In `bootstrap/app.php`, skip the 2 middleware for the webhook route: `$middleware->trimStrings(except: [$isWebhook])` and `$middleware->convertEmptyStringsToNull(except: [$isWebhook])`, with `$isWebhook = fn (Request $request): bool => $request->is('api/alsoasked/webhook')`, because Laravel puts the `api/` prefix in front of the routes in `routes/api.php`. Put the route in `routes/api.php`, which `php artisan install:api` creates, so that CSRF protection doesn't refuse it. |
| Symfony | `$request->getContent()` and `$request->headers->all()` | None | None |
| PSR-7 | `(string) $request->getBody()` and `$request->getHeaders()` | The limit of your framework | The settings of your framework |
| Plain PHP | `file_get_contents('php://input')` and `$_SERVER` | None. For a JSON body over `post_max_size`, PHP logs a warning, but still reads the body. | None |

The SDK repository has a complete handler for
[Laravel](https://github.com/AlsoAsked/also-asked-php/tree/v3.0.1/examples/webhooks/laravel) and
[Symfony](https://github.com/AlsoAsked/also-asked-php/tree/v3.0.1/examples/webhooks/symfony). The Laravel example puts
its route in `routes/api.php`, so the route is `api/alsoasked/webhook`.

In Laravel, also set up these things:

- **The signing key:** the route reads it with `config()->string('services.alsoasked.webhook_signing_key')`, so add
  `'alsoasked' => ['webhook_signing_key' => env('ALSOASKED_WEBHOOK_SIGNING_KEY')]` to `config/services.php`.
- **The API key under `config:cache`:** after `php artisan config:cache`, Laravel doesn't read the `.env` file, so
  `AlsoAskedClient::fromEnv()` finds the API key only in a real environment variable. Put the API key in
  `config/services.php` too, as `'api_key' => env('ALSOASKED_API_KEY')`, and create the client from the configuration.
- **The client in a queue job:** the Laravel container can't create the client for the `handle()` method of a job by
  itself, because the client needs the API key. Bind the client in the `register()` method of a service provider, with
  `$this->app->singleton(AlsoAskedClient::class, $makeClient)`, where `$makeClient` is a function that returns
  `new AlsoAskedClient(config()->string('services.alsoasked.api_key'))`.

## Queue jobs and large searches

A job that performs a search can run more than once, for example when a worker stops. Create the idempotency key when
you create the job, and store it with the job. Each run then returns the same search, and AlsoAsked charges once, if the
run is within 24 hours of the first request and sends the same terms in the same order with the same options. See [Retry
a search safely](./retry-a-search-safely.md). This job is for Laravel, and the SDK repository also has a [Symfony
Messenger handler](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/examples/jobs/symfony_messenger.php):

<!-- snippet: php/queue_job_laravel -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\AlsoAskedException;
use AlsoAsked\Api\Exception\ConfigurationException;
use AlsoAsked\Api\Exception\InvalidArgumentException;
use AlsoAsked\Api\Exception\SearchOutcomeUnknownException;
use AlsoAsked\Api\SearchOptions;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Psr\Log\LoggerInterface;

final class RunSearch implements ShouldQueue
{
    use Queueable;

    public int $tries = 5;

    /**
     * performSearch() can block for 20 minutes, and a Laravel worker stops a job after 60 seconds by default.
     * Keep the queue connection's `retry_after` above this, or the job is redelivered while it still runs.
     */
    public int $timeout = 1500;

    /**
     * Keep the idempotency key with the job, so a retry or a redelivery can't charge twice.
     *
     * @param list<string> $terms
     */
    public function __construct(
        public readonly array $terms,
        public readonly string $key,
    ) {}

    /**
     * Create the key when the job is dispatched, not when it runs.
     *
     * @param list<string> $terms
     *
     * @throws ConfigurationException
     * @throws InvalidArgumentException
     */
    public static function enqueue(AlsoAskedClient $client, array $terms): void
    {
        self::dispatch($terms, $client->newIdempotencyKey());
    }

    /**
     * Run the search; an unknown outcome is thrown so the queue retries the job with the same key.
     *
     * @throws AlsoAskedException
     */
    public function handle(AlsoAskedClient $client, LoggerInterface $logger): void
    {
        try {
            $search = $client->performSearch($this->terms, new SearchOptions(idempotencyKey: $this->key));
        } catch (SearchOutcomeUnknownException $e) {
            $logger->warning('AlsoAsked search outcome unknown; retrying with the same key', ['key' => $this->key]);

            throw $e;
        }
        $logger->info("{$search->id}: {$search->status?->value}");
    }
}
```

A search with 1,000 terms at a depth of 3 has a body of about 250 MB. To read a search, PHP needs about 3 times the
size of its body in memory. Set `memory_limit` to about 3 times the size of your largest search, in your queue workers
too.

## HTTP client and network

With no `httpClient`, the SDK creates a Guzzle client with its curl handler, or with its stream handler if the `curl`
extension isn't loaded. You can pass your own Guzzle client, Symfony `HttpClientInterface`, or other PSR-18 client as
`httpClient`. On a Guzzle or Symfony client, the SDK still sets the URL, the headers, the timeouts, and no redirects on
each request. Another PSR-18 client keeps its own timeouts and redirects. The `Psr18Client` of Symfony is such a client.

<!-- snippet: php/custom_http_client -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use GuzzleHttp\Client;
use Symfony\Component\HttpClient\HttpClient;

// The SDK sets the URL, the timeouts and no redirects on each request it sends through Guzzle or Symfony.
$guzzle = new Client(['allow_redirects' => false]);
$client = AlsoAskedClient::fromEnv(httpClient: $guzzle);
echo "Credits: {$client->getAccount()->credits}\n";

$symfony = HttpClient::create(['max_redirects' => 0]);
$client = AlsoAskedClient::fromEnv(httpClient: $symfony);
echo "Credits: {$client->getAccount()->credits}\n";
```

- **Redirects:** the SDK never follows a redirect on a Guzzle or Symfony client, so a redirect can't send your API key
  to another host. A `3xx` response throws `UnexpectedResponseException`. Turn redirects off in any other PSR-18 client
  that you pass.
- **Proxies and certificate authorities:** these come from the HTTP client. Guzzle reads the `HTTPS_PROXY` environment
  variable when it creates its client, and the Symfony client reads `HTTPS_PROXY` or `https_proxy` from `$_SERVER`. The
  curl clients trust the certificate authorities of libcurl, or the file in the `curl.cainfo` setting of PHP, and the
  others the ones in the `openssl.cafile` and `openssl.capath` settings, or the ones of OpenSSL. To change these, pass
  your own client.
- **Timeouts:** on a Guzzle or Symfony client, the SDK gives `requestTimeout` to the client as the timeout of each
  request attempt, and also limits the read of the response body to the same time. The stream handler of Guzzle can go
  past `requestTimeout` by up to one gap of 30 seconds without bytes of the body. A Guzzle client that you create with
  `new Client()` sends the requests of the SDK with its stream handler, because the SDK reads each response body as a
  stream. To use the curl handler, create the client with `'handler' => HandlerStack::create(new CurlHandler())`. The
  SDK can't see the timeouts of another PSR-18 client, so set a timeout in that client. Through such a client,
  `performSearch()` sends its first request with `async: true`, so that the API responds before the search is complete.
- **Resent requests:** a Symfony curl client that you pass sends a `GET` request again itself, up to 2 times, when the
  connection fails before the response headers arrive. The SDK can't see these requests, so each `GET` request of the
  SDK can count up to 9 times against the [rate limit](./rate-limits.md). It never sends a `POST` or `DELETE` request
  again that way.
- **Compression:** the HTTP client asks for compressed responses and decompresses them. Guzzle and the Symfony client
  ask for gzip. The SDK doesn't decompress a response itself, so a `2xx` response that is still compressed when it
  reaches the SDK throws `UnexpectedResponseException`. See [Compression](./overview.md#compression).
- **Request size:** the API refuses a request body larger than 8 MB with `413 Content Too Large`, which throws
  `ApiException`. See [Responses in other formats](./errors.md#responses-in-other-formats).
- **Logging:** pass a PSR-3 `LoggerInterface`, or a callable that takes a string, as the `logger` option of the client.
  The SDK then logs one debug message for each request attempt, retry, and response, with the method, the path, and
  the status code. The messages never contain the API key, a request or response body, or full headers, and the SDK
  ignores an exception from the logger. Without `logger`, the SDK doesn't log. Its exceptions, `var_dump()` and the
  serialized forms of its objects never contain the API key or the webhook signing key, and the dump of the account
  leaves out the name and the email address.

## Runtimes and deployment

The SDK runs wherever PHP 8.3 or later runs, for example in PHP-FPM, on the command line, in queue workers, and on
serverless platforms. In a serverless function, such as AWS Lambda, don't wait for a search: start it, answer, and get
the result from a webhook event. Set `maxRetryWait: 0`, so that a `429 Too Many Requests` response with a
`Retry-After` header ends the call at once, and pass a `deadline` to each call:

<!-- snippet: php/serverless -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\AlsoAskedException;
use AlsoAsked\Api\Exception\InvalidArgumentException;
use AlsoAsked\Api\Exception\RateLimitException;
use AlsoAsked\Api\Exception\SearchOutcomeUnknownException;
use AlsoAsked\Api\SearchOptions;

// A 429 that asks for a wait is raised at once, and a deadline bounds each call; the webhook carries the result.
$client = AlsoAskedClient::fromEnv(maxRetryWait: 0);

return static function (array $event) use ($client): array {
    $body = json_decode(is_string($event['body'] ?? null) ? $event['body'] : '{}', true, 512, JSON_THROW_ON_ERROR);
    $terms = is_array($body) && is_array($body['terms'] ?? null)
        ? array_values(array_filter($body['terms'], is_string(...)))
        : ['When to plant out broad beans?'];
    // A caller that sends the request again sends the same key, so a retry can't start a second search.
    $headers = array_change_key_case(is_array($event['headers'] ?? null) ? $event['headers'] : []);
    $callerKey = is_string($headers['idempotency-key'] ?? null) ? $headers['idempotency-key'] : null;

    try {
        $key = $callerKey ?? $client->newIdempotencyKey();
        $search = $client->startSearch($terms, new SearchOptions(notifyWebhooks: true, idempotencyKey: $key), deadline: 10);
    } catch (InvalidArgumentException $e) {
        return ['statusCode' => 400, 'body' => $e->getMessage()];
    } catch (RateLimitException $e) {
        return ['statusCode' => 429, 'body' => (string) $e->retryAfter];
    } catch (SearchOutcomeUnknownException $e) {
        // The search may exist: the caller sends the same request again with this key.
        return ['statusCode' => 503, 'headers' => ['Idempotency-Key' => $e->idempotencyKey], 'body' => 'Send the request again.'];
    } catch (AlsoAskedException $e) {
        return ['statusCode' => 500, 'body' => $e->getMessage()];
    }

    return ['statusCode' => 202, 'headers' => ['Idempotency-Key' => $key], 'body' => $search->id];
};
```

The example takes the idempotency key from the `Idempotency-Key` header of the caller's request, or creates one, and
passes it as `idempotencyKey`. It returns the key with its answer, so a caller that sends the request again sends the
same key, and AlsoAsked doesn't create a second search. When the call ends with `SearchOutcomeUnknownException`, the
example answers with `503 Service Unavailable` and the key, which asks the caller to send the same request again.

## Testing

Test with a sandbox API key and `environment: Environment::Sandbox`. To test without a network, pass a Guzzle client
with a `MockHandler` as `httpClient`. To test your webhook handler, `Testing\WebhookSigner` has a sample webhook body
and `sign()`, which signs a body as AlsoAsked does:

<!-- snippet: php/testing -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Enum\Environment;
use AlsoAsked\Api\Exception\AlsoAskedException;
use AlsoAsked\Api\Exception\ConfigurationException;
use AlsoAsked\Api\Exception\WebhookMalformedBodyException;
use AlsoAsked\Api\Exception\WebhookVerificationException;
use AlsoAsked\Api\Testing\WebhookSigner;
use AlsoAsked\Api\Webhooks;
use GuzzleHttp\Client;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Psr7\Response;

/**
 * Your own code: read the credits left.
 *
 * @throws AlsoAskedException
 */
function creditsLeft(AlsoAskedClient $client): int
{
    return $client->getAccount()->credits;
}

/**
 * Your own code: answer a webhook delivery for a live app.
 *
 * @param array<string, string> $headers
 *
 * @throws ConfigurationException
 */
function answer(string $body, array $headers, string $signingKey): string
{
    try {
        $event = Webhooks::verify($body, $headers, $signingKey);
    } catch (WebhookVerificationException) {
        return 'rejected';
    } catch (WebhookMalformedBodyException) {
        return 'malformed';
    }

    return $event->environment?->is(Environment::Live) === true ? "queued {$event->search->id}" : 'ignored';
}

// A mock PSR-18 client answers the account call without a network.
$account = json_encode([
    'id' => '6G8QgoK9ar0E1pB7Rl0LN5mxljdAvBWb',
    'name' => 'Example',
    'email' => 'example@example.com',
    'plan_type' => 'pro',
    'credits' => 110,
    'web_credits' => 100,
    'api_credits' => 10,
    'credits_reset_at' => '2023-02-01T00:00:00+00:00',
    'registered_at' => '2023-01-01T00:00:00+00:00',
], JSON_THROW_ON_ERROR);
$mock = new MockHandler([new Response(200, ['Content-Type' => 'application/json'], $account)]);
$client = new AlsoAskedClient(
    'aa-sandbox-0000000000000000',
    environment: Environment::Sandbox,
    httpClient: new Client(['handler' => HandlerStack::create($mock)]),
);
echo 'Credits: ', creditsLeft($client), "\n";

// WebhookSigner signs the deliveries your handler receives in tests.
$key = str_repeat('0', 96);
$live = WebhookSigner::sampleBody();
$other = str_replace('"environment":"live"', '"environment":"sandbox"', $live);

echo 'valid: ', answer($live, WebhookSigner::sign($live, $key), $key), "\n";
echo 'tampered: ', answer($live.' ', WebhookSigner::sign($live, $key), $key), "\n";
echo 'stale: ', answer($live, WebhookSigner::sign($live, $key, time() - 301), $key), "\n";
echo 'other environment: ', answer($other, WebhookSigner::sign($other, $key), $key), "\n";
```

The [Sandbox API](./sandbox.md) has test terms that return a server error and a rate limit error. The `[rate_limit]`
test term returns a `Retry-After` time 10 seconds later, so the SDK retries 2 times before it throws
`RateLimitException`. To get the exception at once, pass `maxRetries: 0`.

## Versions and support

The SDK follows semantic versioning, from version 2.0.0. This page describes version 3, which calls version v1.1 of the
AlsoAsked API. A minor version can stop supporting a version of PHP that has reached its end of life: the SDK supports
PHP 8.3 until 2027-12-31. A deprecated name keeps working for at least 6 months, and a major version removes it. Only
the current major version gets fixes.

- [Source code](https://github.com/AlsoAsked/also-asked-php)
- [Examples](https://github.com/AlsoAsked/also-asked-php/tree/v3.0.1/examples)
- [Changelog](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/CHANGELOG.md)
- [Security policy](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/SECURITY.md)

### Upgrade from version 2

Version 3 keeps the client of version 2 and API v1.1. These changes can break your code:

- **`close()`:** the client has no `close()` method. Remove each call to it.
- **`isDeleted()`:** `Search::isDeleted()` and `SearchSummary::isDeleted()` are removed. Read the `deleted` property.
- **`requestTimeout`:** it limits each whole request attempt, the response body included, and its default is 130
  seconds for every method. In version 2, it limited the wait for the response headers, with a default of 30 seconds
  except for `performSearch()` with one term. With the default options, a call can now take about 6.8 minutes, where
  it took about 2.5 minutes in version 2, so check the time limits of your requests and jobs.
- **Rate limit waits:** when `deadline` ends the wait after a `429 Too Many Requests` response, the call throws
  `ApiTimeoutException`, not `RateLimitException`.
- **Webhook events:** `Webhooks::verify()` throws `WebhookMalformedBodyException` for a webhook event in the v1 format,
  from a search that you performed with API `v1`. `WebhookFormat::V1` is removed, and the `eventId` of a webhook event
  is always a string.
- **Configuration:** a base URL whose last path segment is `v1`, an API key that isn't printable ASCII without
  spaces, and a `userAgentSuffix` that isn't printable ASCII throw `ConfigurationException`.
- **Dependencies:** the SDK now comes with Guzzle and `psr/log`, which Composer installs. Through a PSR-18 client
  other than Guzzle or Symfony, `performSearch()` sends its first request with `async: true`.
- **Response fields:** a float or an out-of-range number in an integer field, or a timestamp without a time zone
  offset, reads as missing, where version 2 rounded, clamped, or guessed the value.
- **`retryable`:** an exception that `performSearch()` throws after AlsoAsked created the search has `retryable` set to
  `false`. Call `waitForSearch()` with its `searchId` instead of performing the search again.
- **Testing:** `WebhookSigner::sampleBody()` returns an event of the live API, where version 2 returned one of the
  sandbox API.

Version 3 also adds the `logger` option, and the `requestTimeout`, `maxRetries`, and `maxRetryWait` options of each
call. See the [upgrade guide](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/UPGRADE.md).

### Upgrade from version 1

Version 2 replaced the generated version 1 client, which called API `v1`, with a new client for API v1.1. Version 2 and
later need PHP 8.3 or later. The default depth of API v1.1 is 2, where version 1 used a default depth of 3: pass
`depth: 3` in `SearchOptions` to keep the results of version 1. `Client::create()`, the version 1 client, throws a
`LogicException` with a link to the upgrade guide. See the
[upgrade guide](https://github.com/AlsoAsked/also-asked-php/blob/v3.0.1/UPGRADE.md).

## Related

- [Official SDKs](./sdks.md)
- [Quickstart](./quickstart.md)
- [Errors](./errors.md)
- [Verify webhook signatures](./verify-webhook-signatures.md)
