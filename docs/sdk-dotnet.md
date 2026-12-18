---
title: .NET SDK
description: Install the AlsoAsked .NET SDK with dotnet add package AlsoAsked, create a client, and find its methods, options, errors, webhook settings, and network behavior.
type: reference
---

# .NET SDK

The .NET SDK is the `AlsoAsked` package on NuGet. It calls the AlsoAsked API for you from C# and the other .NET
languages: it waits for each search, creates each search once, retries what's safe to retry, and verifies webhook
events. Its source code is in the [AlsoAsked/also-asked-dotnet](https://github.com/AlsoAsked/also-asked-dotnet)
repository. For the other languages, see [Official SDKs](./sdks.md).

## Install the SDK

<!-- contract: dotnet/install -->

```sh
dotnet add package AlsoAsked
```

The SDK needs .NET 10, or .NET Framework 4.7.2 or later through netstandard2.0.

<!-- contract:end -->

On .NET 10, the package depends only on `Microsoft.Extensions.Logging.Abstractions`, version 8.0.0 or later. The
`netstandard2.0` build also depends on `Microsoft.Bcl.AsyncInterfaces`, `Microsoft.Bcl.TimeProvider`, and
`System.Text.Json`. To perform a first search, set the `ALSOASKED_API_KEY` environment variable to a sandbox API key,
then run this code. See the [Quickstart](./quickstart.md).

<!-- snippet: dotnet/quickstart -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var search = await client.PerformSearchAsync(
    ["how to brew coffee"],
    new SearchOptions { Language = "en", Region = "gb" }
);
foreach (var query in search.Queries)
{
    Console.WriteLine(query.Term);
    if (!query.IsSuccess)
    {
        Console.WriteLine($"  status: {query.Status}");
    }
    foreach (var result in query.ResultsDepthFirst())
    {
        Console.WriteLine($"  {result.Question}");
    }
}
Console.WriteLine($"Credits left: {search.Meta?.Credits}");
```

## Create a client

`AlsoAskedClient.FromEnvironmentVariables()` creates a client from these environment variables:

- `ALSOASKED_API_KEY`: your API key. A missing or empty value throws `ConfigurationException`.
- `ALSOASKED_BASE_URL`: optional. Another server for the requests, for example a mock server. The `BaseUrl` option
  takes precedence.

To pass the API key yourself, use `new AlsoAskedClient(apiKey, options)`. Both take an `AlsoAskedClientOptions` object
with the client options in [Retries, timeouts, and deadlines](#retries-timeouts-and-deadlines). The client copies the
options when you create it, so a later change to the `AlsoAskedClientOptions` object doesn't change the client.

The SDK picks the API from the prefix of the API key: `aa-live-` for the live API, and `aa-sandbox-` for the sandbox
API. With another prefix, the client needs `BaseUrl`, with the API version in its path, such as
`https://example.test/v1.1`, over HTTPS or over HTTP to a loopback address. The client's `Environment` property is the
API that it calls: `ApiEnvironment.Live`, `ApiEnvironment.Sandbox`, or `null` for another base URL with a key of
another prefix. In tests, set `Environment = ApiEnvironment.Sandbox`: a live API key then throws
`ConfigurationException` before the client sends any request, so a test can't spend live credits. See
[Sandbox API](./sandbox.md). The
[configuration example](https://github.com/AlsoAsked/also-asked-dotnet/blob/v2.0.1/examples/core/Configuration/Program.cs)
creates a client with options.

A client can't change after you create it, and you can use it from many threads and tasks at once. Create one client
and share it: with dependency injection, register it as a singleton. The client holds no connections of its own, so it
needs no closing: `AlsoAskedClient` doesn't implement `IDisposable`. An `HttpClient` that you pass in the `HttpClient`
option stays yours to dispose.

To get diagnostics, set the `Logger` option to a `Microsoft.Extensions.Logging.ILogger`. The SDK writes one message at
the debug level for each request attempt, retry, and response. The messages never contain your API key, your webhook
signing key, the request and response bodies, or all the headers. The SDK catches and ignores an exception from the
logger, so a logger can't change the result of a call. Without the `Logger` option, the SDK logs nothing.

## Methods

<!-- contract: dotnet/methods -->

| Method | Request | Guide |
|---|---|---|
| `PerformSearchAsync()` | `POST /v1.1/search` | [Perform a search](./perform-a-search.md) |
| `StartSearchAsync()` | `POST /v1.1/search` | [Synchronous and asynchronous searches](./searches.md) |
| `WaitForSearchAsync()` | `GET /v1.1/search/{searchId}` | [Synchronous and asynchronous searches](./searches.md) |
| `GetSearchAsync()` | `GET /v1.1/search/{searchId}` | [Search results](./search-results.md) |
| `ListSearchesAsync()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `IterateSearchesAsync()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `DeleteSearchAsync()` | `DELETE /v1.1/search/{searchId}` | [Search history](./search-history.md) |
| `GetAccountAsync()` | `GET /v1.1/account` | [Account](./account.md) |
| `NewIdempotencyKey()` | No request | [Retry a search safely](./retry-a-search-safely.md) |
| `Webhooks.Verify()` | No request | [Verify webhook signatures](./verify-webhook-signatures.md) |

<!-- contract:end -->

Each method and each property has an XML documentation comment, and most methods' comments have an example, so your
editor shows how to call a method. Each method that sends a request is asynchronous: the SDK has no synchronous
versions. `Webhooks.Verify()` is a method of the static `Webhooks` class, not of the client, and
`Webhooks.VerifyAsync()` reads the body from a `Stream`. `IterateSearchesAsync()` returns an `IAsyncEnumerable` for
`await foreach`.

A search, a page of searches, and an account have the response metadata in their `Meta` property, and
`DeleteSearchAsync()` returns it: `RequestId`, `RayId`, `Credits`, `RateLimit` (with `Limit`, `Remaining`, and
`ResetAt`), `IdempotencyKey` for a search, and `Replayed`, which is `true` when the API returned the search that an
earlier request with the same idempotency key created. The searches in a page, and a search from a webhook event, have
no metadata.

## Wait for a search

`PerformSearchAsync()` returns when the search is complete:

- With one term, it sends a synchronous request, and the API waits for up to 90 seconds before it responds. With 2 or
  more terms, or when `RequestTimeout` or `WaitTimeout` leaves less than 100 seconds, it sends an asynchronous request.
  The SDK can't read the time left on a `CancellationToken`, so a `CancellationToken` doesn't change the request. See
  [Synchronous and asynchronous searches](./searches.md).
- If the search isn't complete, the SDK checks it with `GET /v1.1/search/{searchId}`. It waits 5, 10, 20, and 40
  seconds between the first checks, then checks every 60 seconds. `WaitForSearchAsync()` checks once at the start,
  then on the same schedule. A `429 Too Many Requests` response to a check makes the SDK wait until the time in the
  `Retry-After` header, within `WaitTimeout`: `MaxRetryWait` and `MaxRetries` don't apply to the
  `429 Too Many Requests` responses of checks.
- It stops after `WaitTimeout`, 20 minutes by default, and throws `SearchWaitTimeoutException`. The search keeps
  running: to wait again, call `WaitForSearchAsync()` with the `SearchId` of the exception. If `WaitTimeout` ends
  before AlsoAsked returns the search, it throws `SearchOutcomeUnknownException` if no response showed whether
  AlsoAsked created the search, or `ApiTimeoutException` otherwise, also during a wait after a
  `429 Too Many Requests` response.
- If the search is deleted while the SDK waits, it throws `SearchDeletedException`, or `NotFoundException` if a check
  gets a `404 Not Found` response.
- If a check fails after AlsoAsked created the search, `PerformSearchAsync()` throws the exception of the check with
  the `SearchId` of the search, and with `Retryable` set to `false`. Call `WaitForSearchAsync()` with that `SearchId`.
  Don't call `PerformSearchAsync()` again, because a new call without the same idempotency key creates and charges a
  second search.

`PerformSearchAsync()` doesn't throw an exception for a search with the status `error` or `no_results`, or for terms
that failed. Check the `Status` of the search and the `IsSuccess` property of each query. See
[Search results](./search-results.md).

In a web request, don't wait for a search. Call `StartSearchAsync()`, which returns as soon as AlsoAsked creates the
search, and get the result from a [webhook event](./webhooks.md) or with `WaitForSearchAsync()` later:

<!-- snippet: dotnet/start_and_wait -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var pending = await client.StartSearchAsync(["When to plant out broad beans?"]);
Console.WriteLine($"Started {pending.Id}");

var search = await client.WaitForSearchAsync(
    pending.Id,
    new RequestOptions { WaitTimeout = TimeSpan.FromMinutes(2) }
);
Console.WriteLine($"{search.Id}: {search.Status}");
```

<!-- snippet: dotnet/wait_timeout -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var search = await client.StartSearchAsync(["When to plant out broad beans?"]);

try
{
    // Production: leave WaitTimeout at its default of 20 minutes. Zero reads the search once, then throws if it is
    // still running.
    search = await client.WaitForSearchAsync(
        search.Id,
        new RequestOptions { WaitTimeout = TimeSpan.Zero }
    );
}
catch (SearchWaitTimeoutException e) when (e.SearchId is not null)
{
    Console.WriteLine($"Still running: {e.SearchId}");
    search = await client.WaitForSearchAsync(e.SearchId);
}
Console.WriteLine($"Search {search.Id}: {search.Status} (complete: {search.IsComplete})");
```

## Retries, timeouts, and deadlines

The SDK sends a request again after no response, a `5xx` status code other than `525` and `526`, or a `429 Too Many
Requests` response whose `Retry-After` time is within `MaxRetryWait` or that has no `Retry-After` header. After a `429
Too Many Requests` response, it waits until the time in the `Retry-After` header. Otherwise, it waits up to 1 second
before the first retry and up to 2 seconds before the second. The SDK sends each search with an `Idempotency-Key`
header, so a retry of a search can't create a second search. If an earlier request with the same idempotency key is
still creating the search, the SDK waits and sends the search again until the earlier request finishes. If that takes
too long, it throws `SearchOutcomeUnknownException`. These waits don't count toward `MaxRetries`, so `MaxRetries = 0`
doesn't turn them off. See [Retry a search safely](./retry-a-search-safely.md).

You set the client options in `AlsoAskedClientOptions` when you create the client. Each method that calls the API also
takes a `RequestOptions` object before the `CancellationToken`, which sets `RequestTimeout`, `MaxRetries`, and
`MaxRetryWait` for that call only. `RequestOptions` also has `WaitTimeout`, which only `PerformSearchAsync()` and
`WaitForSearchAsync()` take: on another method, `WaitTimeout` throws `InvalidArgumentException` before any request. The
times are `TimeSpan` values.

The SDK has no deadline option: to limit a whole call, retries included, pass a `CancellationToken`, for example from a
`CancellationTokenSource` with a time limit. Each method takes the `CancellationToken` last, so pass it by name, as
`cancellationToken: token`, or after the `RequestOptions`. For `IterateSearchesAsync()`, the `CancellationToken` stops
the whole loop. A cancelled call throws `OperationCanceledException`, not an exception of the SDK, also when the SDK
sent a search and no response showed whether AlsoAsked created it. Cancelling a call doesn't stop or refund a search
that AlsoAsked has created, and loses the idempotency key that the SDK created for it, so create the key yourself with
`NewIdempotencyKey()` when you might cancel.

<!-- contract: dotnet/options -->

| Option | Set on | Default (times in seconds) | What it does |
|---|---|---|---|
| `Environment` | The client | Taken from the API key | The API that the API key must be for: sandbox or live. A key for the other API fails with a configuration error before any request. Use it in tests. |
| `BaseUrl` | The client | Taken from the API key | Another server for the requests, for example a mock server. |
| `RequestTimeout` | The client, or one call in `RequestOptions` | 130 | How long each request attempt may take, including the response headers and body. |
| `MaxRetries` | The client, or one call in `RequestOptions` | 2 | How many times to send a request again after no response, a `5xx` status code, or a `429 Too Many Requests` response. `0` turns retries off. |
| `MaxRetryWait` | The client, or one call in `RequestOptions` | 60 | The longest wait in the `Retry-After` header of a `429 Too Many Requests` response that the SDK waits out before it sends the request again. A longer wait ends the call with the rate limit error. |
| `HttpClient` | The client | Created by the SDK | Your own HTTP client, for a proxy, your own certificate authorities, or a mock in tests. |
| `UserAgentSuffix` | The client | None | Text that the SDK adds to the `User-Agent` header. |
| `Logger` | The client | None | Your logger, which gets a debug message for each request attempt, retry, and response. The messages never include the API key, the webhook signing key, or a request or response body. |
| `WaitTimeout` | `PerformSearchAsync()` and `WaitForSearchAsync()` | 1,200 | How long `PerformSearchAsync()` and `WaitForSearchAsync()` wait for the search to complete. |
| `cancellationToken` | Each call | None | A `CancellationToken` that stops the call. |

<!-- contract:end -->

<!-- snippet: dotnet/timeouts_and_cancellation -->
```csharp
using AlsoAsked;

string[] terms = ["When to plant out broad beans?"];
var client = AlsoAskedClient.FromEnvironmentVariables();

// Created before the call, so it survives a timeout or a cancel.
var options = new SearchOptions { IdempotencyKey = client.NewIdempotencyKey() };

var impatientOptions = new AlsoAskedClientOptions
{
    // Production: leave RequestTimeout and MaxRetries at their defaults; these exercise the timeout path here.
    MaxRetries = 0,
    RequestTimeout = TimeSpan.FromMilliseconds(1),
};
var impatient = AlsoAskedClient.FromEnvironmentVariables(impatientOptions);
try
{
    await impatient.GetAccountAsync();
}
catch (ApiTimeoutException e)
{
    Console.WriteLine($"Timed out after {e.Attempts} attempt");
}
try
{
    await impatient.PerformSearchAsync(terms, options);
}
catch (SearchOutcomeUnknownException e)
{
    Console.WriteLine(
        $"Outcome unknown; the error carries the key: {e.IdempotencyKey == options.IdempotencyKey}"
    );
}

// A token cancels a call and bounds it, retries included. It doesn't stop or refund a search; the key still
// identifies it.
using var deadline = new CancellationTokenSource(TimeSpan.FromMinutes(2));
var search = await client.PerformSearchAsync(terms, options, cancellationToken: deadline.Token);
Console.WriteLine($"Search {search.Id}: {search.Status}");
```

To retry in your own loop instead, with `MaxRetries = 0` and one idempotency key for every attempt, see the
[retry loop example](https://github.com/AlsoAsked/also-asked-dotnet/blob/v2.0.1/examples/core/RetryLoop/Program.cs).

With the default options, a call usually ends within these times. They count the time to the headers of the last
response, so reading a large body adds time, and so does a `429 Too Many Requests` response that is slow to arrive.
Only a `CancellationToken` limits a whole call.

<!-- contract: dotnet/blocking -->

| Call | Longest time with the default options |
|---|---|
| `GetAccountAsync()`, `ListSearchesAsync()`, `GetSearchAsync()`, and `DeleteSearchAsync()` | 406 seconds (about 6.8 minutes) |
| `StartSearchAsync()` | 421 seconds (about 7 minutes) |
| `PerformSearchAsync()` with one term, to the response | 406 seconds (about 6.8 minutes) |
| `PerformSearchAsync()` and `WaitForSearchAsync()`, the whole call | 1,200 seconds (about 20 minutes) |

<!-- contract:end -->

A large response body can take longer to read. `RequestTimeout` limits each attempt, including the time to read the
body, and the SDK ends a read that gets no bytes for 30 seconds. `WaitTimeout` limits the whole of
`PerformSearchAsync()` and `WaitForSearchAsync()`, the last read included, except the first check of
`WaitForSearchAsync()`, which only `RequestTimeout` limits. These limits hold with your own `HttpClient` too.

## Errors

Each exception that the SDK throws extends `AlsoAskedException`, apart from the `OperationCanceledException` of a call
that your `CancellationToken` stops. Catch the exceptions that you handle differently, then `AlsoAskedException`. Write
`AlsoAsked.AuthenticationException`, `AlsoAsked.ValidationException`, and `AlsoAsked.ConfigurationException` with the
namespace, as in the example, because .NET has its own types with these names.

<!-- snippet: dotnet/catch_errors -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
try
{
    var search = await client.PerformSearchAsync(["how to make cold brew"]);
    Console.WriteLine($"Search {search.Id} is complete");
}
catch (InsufficientCreditsException)
{
    Console.WriteLine("Out of credits");
}
catch (RateLimitException e)
{
    Console.WriteLine($"Rate limited; retry after {e.RetryAfter?.TotalSeconds} seconds");
}
catch (AlsoAsked.ValidationException e)
{
    foreach (var fieldError in e.FieldErrors)
    {
        Console.WriteLine($"{fieldError.Field}: {fieldError.Message}");
    }
}
catch (AlsoAskedException e)
{
    Console.WriteLine($"{e.Message} (request ID {e.RequestId ?? "none"})");
}
```

<!-- contract: dotnet/errors -->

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

Each exception has the `Retryable` property. An exception from a response has `RequestId` if the response had an
`X-Request-Id` header, and `RayId`, `Credits`, `RateLimit`, and `RetryAfter` from the last response.
`ApiException`, `ApiConnectionException`, `UnexpectedResponseException`, and `SearchOutcomeUnknownException`, and the
classes that extend them, also have `RequestIds`, which lists the request ID of each response, and `Attempts`. Send the
request ID to support with a question about a request. An error response without an error type, for example an HTML
page from a proxy, throws `ApiException` with its status code in `StatusCode`, or `RateLimitException` for a
`429 Too Many Requests` response. A `3xx` response throws `UnexpectedResponseException`. For a search whose earlier
attempt got no response, a `409 Conflict` response with the error type `idempotency_key_in_progress`, or a `5xx`
response other than `525`, `526`, or the error type `internal_server`, the SDK throws `SearchOutcomeUnknownException`
instead of the exception of the last response, unless that response shows that AlsoAsked created no search: the error
types `invalid_body`, `insufficient_credits`, `validation`, and `idempotency_key_mismatch`. For each error type, see
[Errors](./errors.md). The [error handling
example](https://github.com/AlsoAsked/also-asked-dotnet/blob/v2.0.1/examples/core/HandleErrors/Program.cs) handles each
exception class.

The exceptions without an API error type are thrown in these cases:

- **`ConfigurationException`:** the client's setup or a webhook signing key isn't valid, for example a missing API
  key, a base URL that the SDK can't use, or an API key for the other environment. The SDK sends nothing.
- **`InvalidArgumentException`:** an argument of a call fails a check before any request, for example an empty list of
  terms, or `WaitTimeout` on a method that doesn't wait. The SDK sends nothing.
- **`ApiConnectionException`:** no response arrived after the retries, or a `2xx` body was cut off.
  `ApiTimeoutException` extends it, for a time limit that ended with no response.
- **`UnexpectedResponseException`:** a `3xx` response, or a complete `2xx` body that the SDK can't decode.
- **`SearchOutcomeUnknownException`, `SearchWaitTimeoutException`, and `SearchDeletedException`:** see the following
  list and [Wait for a search](#wait-for-a-search).
- **`WebhookVerificationException`, `WebhookMalformedBodyException`, and `WebhookBodyTooLargeException`:** see
  [Webhooks in your framework](#webhooks-in-your-framework).

These exceptions need a decision in your code:

- **`SearchOutcomeUnknownException`:** the SDK sent a search, but no response showed whether AlsoAsked created it, so
  the search can exist. Send the same search again, with the `IdempotencyKey` and the `SearchInputs` of the exception,
  before the time in `RetryBefore`. `SearchInputs.Options` is a copy of the options without the idempotency key, so set
  `IdempotencyKey` on that copy. AlsoAsked then returns the search without a second charge. See
  [Retry a search safely](./retry-a-search-safely.md).
- **`SearchWaitTimeoutException`:** the search is still running. Call `WaitForSearchAsync()` with the `SearchId` of the
  exception.
- **`RateLimitException`:** the SDK's retries ended, or the `Retry-After` time is later than `MaxRetryWait` allows.
  Wait for `RetryAfter` if it isn't `null`, then send the request again. An exception from `IterateSearchesAsync()` has
  the `Page` to continue from. See [Rate limits](./rate-limits.md).

## Webhooks in your framework

`Webhooks.VerifyAsync()` reads the raw body from a `Stream`, such as `HttpRequest.Body` in ASP.NET Core, and takes the
headers and your webhook signing key. `Webhooks.Verify()` takes a body that you already read, as bytes. An empty
signing key, or one with spaces around it, throws `ConfigurationException`, so set the key before your server receives
a webhook event. Both methods verify the signature, refuse a webhook event that is more than 5 minutes older or newer
than the clock of your server, and return the event with its search. A refused webhook event throws
`WebhookVerificationException`, with the cause in `Reason`: answer it with `401 Unauthorized`. A webhook event with a
valid signature but a body that the SDK can't read throws `WebhookMalformedBodyException`: answer it with a `2xx`
status code, so AlsoAsked doesn't send it again. A webhook event in the v1 format, for a search that you performed with
API `v1`, also throws `WebhookMalformedBodyException`, because the SDK reads only the v1.1 format. One signing key signs
the events of both APIs, so compare `webhookEvent.Environment` with the `Environment` property of your client, and
answer an event of the other API with a `2xx` status code without using it. Answer each webhook event within 30
seconds, and do the work in a queued job. See [Verify webhook signatures](./verify-webhook-signatures.md).

`Webhooks.VerifyAsync()` reads the body from its start, so the body must be unread. If other middleware reads
`HttpRequest.Body` before your handler, call `HttpRequest.EnableBuffering()` in that middleware before it reads, and set
`HttpRequest.Body.Position` to `0` after it reads.

<!-- snippet: dotnet/verify_webhook -->
```csharp
using AlsoAsked;
using AlsoAsked.Testing;

var signingKey = Environment.GetEnvironmentVariable("ALSOASKED_WEBHOOK_SIGNING_KEY") ?? "";

// Returns the HTTP status to answer a delivery with.
int Handle(
    ReadOnlyMemory<byte> rawBody,
    IReadOnlyDictionary<string, IReadOnlyList<string>> headers,
    string appEnvironment
)
{
    try
    {
        var webhookEvent = Webhooks.Verify(rawBody.Span, headers, signingKey);
        if (webhookEvent.Environment != appEnvironment)
        {
            Console.WriteLine(
                $"Ignored an event from {webhookEvent.Environment ?? "an unknown environment"}"
            );
            return 200;
        }
        Console.WriteLine($"Event {webhookEvent.EventId} for search {webhookEvent.Search.Id}");
        return 200;
    }
    catch (WebhookVerificationException e)
    {
        Console.WriteLine($"Rejected: {e.Reason}");
        return 401;
    }
    catch (WebhookMalformedBodyException)
    {
        Console.WriteLine("Malformed body; log it and answer 2xx so it is not redelivered");
        return 200;
    }
}

var body = WebhookSigner.SampleBody;
var signed = WebhookSigner.SignWebhookForTesting(body.Span, signingKey, DateTimeOffset.UtcNow);

// A delivery without the signature headers is rejected.
Handle(
    body,
    new Dictionary<string, IReadOnlyList<string>>(StringComparer.OrdinalIgnoreCase)
    {
        ["content-type"] = ["application/json"],
    },
    ApiEnvironment.Live
);

// A signed delivery from another environment is acknowledged and ignored.
Handle(body, signed, ApiEnvironment.Sandbox);

// A signed delivery from this app's environment is accepted.
Handle(body, signed, ApiEnvironment.Live);
```

The webhook event of a large search is a large request: about 250 MB for 1,000 terms at a depth of 3. A body over the
limit of your server, or of a proxy in front of your app, never reaches `Webhooks.VerifyAsync()`.
`Webhooks.VerifyAsync()` has its own limit, the `maxBodyBytes` argument, 33,554,432 bytes (32 MiB) by default. It
checks the headers before it reads the body, and throws `WebhookBodyTooLargeException` for a signed body over the
limit: answer it with `413 Content Too Large`. AlsoAsked then sends the webhook event again for about 45 minutes. The
SDK holds the body in memory, so `maxBodyBytes` can be at most 2,147,483,591 bytes. `Webhooks.Verify()` has no limit.
Raise the limits, or perform large searches with `NotifyWebhooks = false` and get them with `GetSearchAsync()`.

| Server | Raw body | Body limit | Settings |
| --- | --- | --- | --- |
| ASP.NET Core with Kestrel | `HttpRequest.Body` | 30,000,000 bytes (`MaxRequestBodySize`). When `Webhooks.VerifyAsync()` reads a larger body, Kestrel throws a `BadHttpRequestException` and answers `413 Content Too Large`, so don't catch that exception in your handler. | `[RequestSizeLimit(...)]` on the endpoint, with the same value in the `maxBodyBytes` argument of `Webhooks.VerifyAsync()`. `[DisableRequestSizeLimit]` and `IHttpMaxRequestBodySizeFeature` also raise the limit of Kestrel. |
| ASP.NET Core in Internet Information Services (IIS) | `HttpRequest.Body` | 30,000,000 bytes (`maxAllowedContentLength` of IIS request filtering), which IIS applies before ASP.NET Core gets the request. | `<requestLimits maxAllowedContentLength="..." />` in `web.config`, together with the settings for ASP.NET Core. |

The SDK repository has a complete handler for
[ASP.NET Core minimal APIs](https://github.com/AlsoAsked/also-asked-dotnet/tree/v2.0.1/examples/webhooks/aspnetcore-minimal-api),
with [tests](https://github.com/AlsoAsked/also-asked-dotnet/tree/v2.0.1/examples/webhooks/aspnetcore-minimal-api.Tests)
that send it signed webhook events.

## Queue jobs and large searches

A job that performs a search can run more than once, for example when a worker stops. Create the idempotency key when
you create the job, and store it with the job. Each run then returns the same search, and AlsoAsked charges once, if
the run is within 24 hours of the first request and sends the same terms in the same order with the same options. See
[Retry a search safely](./retry-a-search-safely.md). The following example is a `BackgroundService` from
`Microsoft.Extensions.Hosting` that reads jobs from a `Channel`:

<!-- snippet: dotnet/queue_job -->
```csharp
using System.Threading.Channels;
using AlsoAsked;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

var builder = Host.CreateApplicationBuilder(args);
builder.Services.Configure<ConsoleLifetimeOptions>(options =>
    options.SuppressStatusMessages = true
);
builder.Services.AddSingleton(_ => AlsoAskedClient.FromEnvironmentVariables());
builder.Services.AddSingleton(Channel.CreateUnbounded<SearchJob>());
builder.Services.AddHostedService<SearchWorker>();
using var host = builder.Build();

// Create the key when the job is created and store it with the job. A redelivered job passes the same key,
// so the search is replayed, not charged twice.
var client = host.Services.GetRequiredService<AlsoAskedClient>();
var jobs = host.Services.GetRequiredService<Channel<SearchJob>>();
await jobs.Writer.WriteAsync(
    new SearchJob(["When to plant out broad beans?"], client.NewIdempotencyKey())
);
jobs.Writer.Complete();

await host.RunAsync();

internal sealed record SearchJob(IReadOnlyList<string> Terms, string IdempotencyKey);

internal sealed class SearchWorker(
    AlsoAskedClient client,
    Channel<SearchJob> jobs,
    IHostApplicationLifetime lifetime,
    ILogger<SearchWorker> logger
) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        await foreach (var job in jobs.Reader.ReadAllAsync(stoppingToken))
        {
            var search = await client.PerformSearchAsync(
                job.Terms,
                new SearchOptions { IdempotencyKey = job.IdempotencyKey },
                cancellationToken: stoppingToken
            );
            logger.LogInformation("{SearchId}: {Status}", search.Id, search.Status);
        }
        lifetime.StopApplication();
    }
}
```

The example passes the `stoppingToken` of the service to `PerformSearchAsync()`, so a stopping host cancels the call.
The search keeps running at AlsoAsked, and the next run of the job with the same idempotency key returns it.

A search with 1,000 terms at a depth of 3 has a body of about 250 MB. The SDK reads the whole body into memory, then
decodes it into objects, so the process needs memory for the body and for the objects. The SDK needs no setting for
it.

## HTTP client and network

By default, every client in a process shares one `HttpClient` that the SDK creates. On .NET 10, it uses a
`SocketsHttpHandler` that replaces each connection after 2 minutes. To use a proxy, your own certificate authorities, or
a mock in tests, pass your own `HttpClient` as the `HttpClient` option. The SDK still sets the URL and the headers of
each request, and its own time limits, and doesn't dispose your client. The following example creates the
`HttpClient` with `IHttpClientFactory`:

<!-- snippet: dotnet/custom_http_client -->
```csharp
using System.Net;
using AlsoAsked;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

var builder = Host.CreateApplicationBuilder(args);

// Don't add a resilience handler (for example AddStandardResilienceHandler, which Aspire
// ServiceDefaults adds to every factory client): its 10-second attempt timeout is invisible to
// the SDK, cuts a synchronous one-term PerformSearchAsync POST short, and makes the SDK resend
// the search asynchronously. The SDK retries by the API's own rules.
builder
    .Services.AddHttpClient("alsoasked")
    .ConfigureHttpClient(http => http.Timeout = Timeout.InfiniteTimeSpan)
    .ConfigurePrimaryHttpMessageHandler(() =>
        new SocketsHttpHandler
        {
            AllowAutoRedirect = false,
            PooledConnectionLifetime = TimeSpan.FromMinutes(2),
            AutomaticDecompression = DecompressionMethods.All,
        }
    )
    .SetHandlerLifetime(Timeout.InfiniteTimeSpan);
builder.Services.AddSingleton(services =>
    AlsoAskedClient.FromEnvironmentVariables(
        new AlsoAskedClientOptions
        {
            HttpClient = services
                .GetRequiredService<IHttpClientFactory>()
                .CreateClient("alsoasked"),
        }
    )
);

// The factory logs every request at Information, with the URL; keep that out of this example's output.
builder.Logging.AddFilter("System.Net.Http.HttpClient", LogLevel.Warning);

using var host = builder.Build();
var client = host.Services.GetRequiredService<AlsoAskedClient>();
var account = await client.GetAccountAsync();
Console.WriteLine($"Credits: {account.Credits}");
```

Set these things in your own `HttpClient`, as the example does:

- **No redirects:** set `AllowAutoRedirect = false` on the handler. The SDK treats a redirect that your client
  followed as a `3xx` response and throws `UnexpectedResponseException`, but your client has already sent the API key
  to the other address.
- **No time limit:** set `Timeout` to `Timeout.InfiniteTimeSpan`. The `Timeout` of your `HttpClient` limits each
  attempt, and a `Timeout` of less than 100 seconds makes `PerformSearchAsync()` send an asynchronous request, also for
  one term.
- **Compression:** set `AutomaticDecompression` on the handler, for example to `DecompressionMethods.All`. Without it,
  the API sends uncompressed responses, which are larger. A handler that sends an `Accept-Encoding` header but doesn't
  decompress the response makes each call throw `UnexpectedResponseException`.
- **No resilience handler:** don't add a resilience handler, such as `AddStandardResilienceHandler()`, which .NET
  Aspire service defaults add to every client of `IHttpClientFactory`. Its time limit of 10 seconds for each attempt
  ends a synchronous search early, and the SDK already retries as the API allows.

Other network behavior:

- **Redirects:** the `HttpClient` that the SDK creates never follows a redirect, so a redirect can't send your API key
  to another host. A `3xx` response throws `UnexpectedResponseException`.
- **Compression:** the `HttpClient` that the SDK creates decompresses the encodings in `DecompressionMethods.All` on
  .NET 10, and `gzip` and `deflate` on .NET Framework. See [Compression](./overview.md#compression).
- **Request size:** the API refuses a request body larger than 8 MB with `413 Content Too Large`, which throws
  `ApiException`. See [Responses in other formats](./errors.md#responses-in-other-formats).
- **Logging:** the SDK logs only to the `Logger` option. `IHttpClientFactory` logs each request with its URL at the
  `Information` level. The messages of the SDK and the `ToString()` of its objects never contain the API key, and the
  `ToString()` of the account has only its ID and plan. The `ToString()` of an exception replaces the API key with
  `[redacted]`, also in an inner exception from your own HTTP handler. The SDK doesn't change the text and the headers
  of a response, which it returns as the server sent them.

## Runtimes and deployment

The SDK has 2 builds: one for .NET 10, and one for `netstandard2.0`, which .NET Framework 4.7.2 or later uses.

- **.NET Framework:** the options classes have setters, so a project with C# 7.3, the default of .NET Framework, can set
  them in an object initializer. The `HttpClient` that the SDK creates removes the limit of 2 connections to each
  server, so a slow search doesn't hold up other calls.
- **Native ahead-of-time (AOT) compilation:** the .NET 10 build is marked as compatible with trimming and Native AOT,
  and each release is tested with a program compiled with Native AOT.
- **Strong name:** the assembly is strong-named, with the assembly version 2.0.0.0, so code built against version 1
  must be compiled again.

In a serverless function, such as AWS Lambda, don't wait for a search: start it, answer, and get the result from a
webhook event. Set `MaxRetryWait = TimeSpan.Zero`, so that the function doesn't sleep through a rate limit wait, and
limit each call with a `CancellationToken`:

<!-- snippet: dotnet/serverless -->
```csharp
using AlsoAsked;

// The platform calls the handler with an event and a token that is cancelled when it ends the invocation.
var handler = new SearchHandler();
var response = await handler.HandleAsync(
    new SearchEvent("job-1", ["When to plant out broad beans?"]),
    CancellationToken.None
);
Console.WriteLine($"{response.StatusCode} {response.Body}");

internal sealed record SearchEvent(string Id, IReadOnlyList<string> Terms);

internal sealed record SearchResponse(int StatusCode, string Body);

internal sealed class SearchHandler
{
    // Lambda creates one handler per execution environment, so every invocation reuses this client.
    private readonly AlsoAskedClient _client = AlsoAskedClient.FromEnvironmentVariables(
        // Zero makes a 429 throw at once instead of sleeping through the invocation, so the platform's retry paces it.
        new AlsoAskedClientOptions { MaxRetryWait = TimeSpan.Zero }
    );

    public async Task<SearchResponse> HandleAsync(
        SearchEvent input,
        CancellationToken cancellationToken
    )
    {
        // A deadline on each call, inside the invocation's own: leave time to answer. Production: set it from the
        // time the platform says is left.
        using var deadline = CancellationTokenSource.CreateLinkedTokenSource(cancellationToken);
        deadline.CancelAfter(TimeSpan.FromSeconds(20));
        try
        {
            // Start the search and return; the result arrives at your webhook endpoint, not in this invocation.
            // The event's own ID is the key, so a retried invocation resends the same search.
            var search = await _client.StartSearchAsync(
                input.Terms,
                new SearchOptions { NotifyWebhooks = true, IdempotencyKey = input.Id },
                cancellationToken: deadline.Token
            );
            return new SearchResponse(202, search.Id);
        }
        catch (OperationCanceledException)
        {
            return new SearchResponse(504, "Out of time; the platform retries with the same key");
        }
        catch (AlsoAskedException e)
        {
            return new SearchResponse(e.Retryable ? 503 : 500, e.Message);
        }
    }
}
```

The example uses the ID of the event as the idempotency key, so a platform that runs the same event again sends the
same search again. In your function, take an idempotency key from the caller and pass it as `IdempotencyKey`. The
example answers a cancelled call with `504 Gateway Timeout`, because the search may exist. It answers
`SearchOutcomeUnknownException` with `500 Internal Server Error`, because that exception isn't retryable: in your
function, answer `SearchOutcomeUnknownException` with a status code that asks the caller to send the same request again,
such as `503 Service Unavailable`.

## Testing

Test with a sandbox API key and `Environment = ApiEnvironment.Sandbox`. To test without a network, pass an
`HttpClient` with your own `HttpMessageHandler` as the `HttpClient` option. To test your webhook handler, the
`AlsoAsked.Testing` namespace has `WebhookSigner`, with a sample webhook body in `SampleBody` and
`SignWebhookForTesting()`, which signs a body as AlsoAsked does:

<!-- snippet: dotnet/testing -->
```csharp
using System.Net;
using System.Text;
using AlsoAsked;
using AlsoAsked.Testing;

const string signingKey = "a-test-signing-key";

// Your own code under test: it takes the client, so a test can pass one built on a fake HttpMessageHandler.
static async Task<string> DescribeCreditsAsync(AlsoAskedClient client) =>
    $"Credits: {(await client.GetAccountAsync()).Credits}";

// Your own webhook handler under test: it answers a status and queues the search ID of an event for its environment.
static int HandleWebhook(
    ReadOnlyMemory<byte> body,
    IReadOnlyDictionary<string, IReadOnlyList<string>> headers,
    string appEnvironment,
    List<string> queue
)
{
    try
    {
        var webhookEvent = Webhooks.Verify(body.Span, headers, signingKey);
        if (webhookEvent.Environment == appEnvironment)
        {
            queue.Add(webhookEvent.Search.Id);
        }
        return 204;
    }
    catch (WebhookVerificationException)
    {
        return 401;
    }
}

// A fake transport that answers the account call without a network.
const string accountJson = """
    {"id":"6G8QgoK9ar0E1pB7Rl0LN5mxljdAvBWb","name":"Example","email":"example@example.com","plan_type":"pro",
     "credits":110,"web_credits":100,"api_credits":10,
     "credits_reset_at":"2023-02-01T00:00:00+00:00","registered_at":"2023-01-01T00:00:00+00:00"}
    """;
using var handler = new FakeHandler(accountJson);
using var http = new HttpClient(handler);
var client = new AlsoAskedClient(
    "aa-sandbox-0000000000000000",
    new AlsoAskedClientOptions { HttpClient = http }
);
Console.WriteLine(await DescribeCreditsAsync(client));

// The sample body is a live event; sign it as AlsoAsked does, then send it each way a handler must cope with.
var body = WebhookSigner.SampleBody;
var now = DateTimeOffset.UtcNow;
var valid = WebhookSigner.SignWebhookForTesting(body.Span, signingKey, now);
var stale = WebhookSigner.SignWebhookForTesting(body.Span, signingKey, now.AddSeconds(-301));
var tampered = Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(body.Span) + " ");

var queue = new List<string>();
Console.WriteLine(
    $"valid: {HandleWebhook(body, valid, ApiEnvironment.Live, queue)}, queued {queue.Count}"
);
Console.WriteLine(
    $"tampered: {HandleWebhook(tampered, valid, ApiEnvironment.Live, queue)}, queued {queue.Count}"
);
Console.WriteLine(
    $"stale: {HandleWebhook(body, stale, ApiEnvironment.Live, queue)}, queued {queue.Count}"
);
Console.WriteLine(
    $"other environment: {HandleWebhook(body, valid, ApiEnvironment.Sandbox, queue)}, queued {queue.Count}"
);

internal sealed class FakeHandler(string json) : HttpMessageHandler
{
    protected override Task<HttpResponseMessage> SendAsync(
        HttpRequestMessage request,
        CancellationToken cancellationToken
    ) =>
        Task.FromResult(
            new HttpResponseMessage(HttpStatusCode.OK)
            {
                Content = new StringContent(json, Encoding.UTF8, "application/json"),
            }
        );
}
```

The [Sandbox API](./sandbox.md) has test terms that return a server error and a rate limit error. The `[rate_limit]`
test term returns a `Retry-After` time 10 seconds later, so the SDK retries 2 times before it throws
`RateLimitException`. To get the exception at once, set `MaxRetries = 0`.

## Versions and support

The SDK follows semantic versioning, from version 1.0.0, and version 2 calls version v1.1 of the AlsoAsked API. A minor
version can stop supporting a runtime that has reached its end of life: the SDK supports .NET 10 until 2028-11-14, and
.NET Framework 4.7.2 until Microsoft ends its support. A deprecated name has the `[Obsolete]` attribute and keeps
working for at least 6 months, and a major version removes it. Only the current major version gets fixes.

- [Source code](https://github.com/AlsoAsked/also-asked-dotnet)
- [Examples](https://github.com/AlsoAsked/also-asked-dotnet/tree/main/examples)
- [Changelog](https://github.com/AlsoAsked/also-asked-dotnet/blob/main/CHANGELOG.md)
- [Security policy](https://github.com/AlsoAsked/also-asked-dotnet/blob/main/SECURITY.md)

### Upgrade from version 1

Version 2 calls the same version v1.1 of the AlsoAsked API, with the same client. These changes can need changes in
your code:

- **`RequestOptions`:** each method that calls the API takes a `RequestOptions` object before the `CancellationToken`.
  The `waitTimeout` argument of `PerformSearchAsync()` and `WaitForSearchAsync()` is now `RequestOptions.WaitTimeout`.
  Code that passes a `CancellationToken` as the next argument, such as `GetAccountAsync(ct)`, doesn't compile: pass it
  as `cancellationToken: ct`.
- **No `Dispose()`:** `AlsoAskedClient` doesn't implement `IDisposable`. Remove `using` and `Dispose()` for the client.
- **Time limits:** `RequestTimeout` is 130 seconds for each method, and limits the whole attempt, body included.
  Version 1 had 30 seconds for each request other than a synchronous search. When `WaitTimeout` ends the wait after a
  `429 Too Many Requests` response, the call throws `ApiTimeoutException`, not `RateLimitException`. A
  `CancellationToken` that ends the wait throws `OperationCanceledException`.
- **Compression:** your own `HttpClient` gets compressed responses only if its handler sets `AutomaticDecompression`.
- **Webhooks:** a webhook event in the v1 format throws `WebhookMalformedBodyException`, `WebhookFormat.V1` is gone,
  and `EventId` is never `null`. `Webhooks.VerifyAsync()` reads up to 32 MiB by default, not 1 GiB. The SDK checks the
  timestamp before the signature, so a webhook event that is too old and wrongly signed has the reason
  `TimestampOutsideTolerance`.
- **Removed:** `Search.IsDeleted` and `SearchSummary.IsDeleted`. Use `Deleted`.
- **Assembly version:** 2.0.0.0, so compile your code again against version 2.

For each change, with code before and after, see the
[upgrade guide](https://github.com/AlsoAsked/also-asked-dotnet/blob/v2.0.1/UPGRADE.md).

## Related

- [Official SDKs](./sdks.md)
- [Quickstart](./quickstart.md)
- [Errors](./errors.md)
- [Verify webhook signatures](./verify-webhook-signatures.md)
