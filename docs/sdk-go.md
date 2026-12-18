---
title: Go SDK
description: Install the AlsoAsked Go SDK with go get github.com/AlsoAsked/also-asked-go, create a client, and find its methods, options, errors, webhook settings, and network behavior.
type: reference
---

# Go SDK

The Go SDK is the `github.com/AlsoAsked/also-asked-go` module, with the package name `alsoasked`. It calls the
AlsoAsked API for you from Go: it waits for each search, creates each search once, retries what's safe to retry, and
verifies webhook events. Its source code is in the
[AlsoAsked/also-asked-go](https://github.com/AlsoAsked/also-asked-go) repository. For the other languages, see
[Official SDKs](./sdks.md).

## Install the SDK

<!-- contract: go/install -->

```sh
go get github.com/AlsoAsked/also-asked-go
```

The SDK needs Go 1.26 or later.

<!-- contract:end -->

The SDK has no dependencies outside the Go standard library. The last part of the module path, `also-asked-go`, isn't
the package name, so import the package with the alias `alsoasked`:
`alsoasked "github.com/AlsoAsked/also-asked-go"`. To perform a first search, set the `ALSOASKED_API_KEY` environment
variable to a sandbox API key, then run this program. See the [Quickstart](./quickstart.md).

<!-- snippet: go/quickstart -->
```go
package main

import (
	"context"
	"fmt"
	"log"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

func main() {
	client, err := alsoasked.NewClientFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	search, err := client.PerformSearch(
		context.Background(),
		[]string{"how to brew coffee"},
		&alsoasked.SearchOptions{Language: alsoasked.LanguageEn, Region: alsoasked.RegionGB},
	)
	if err != nil {
		log.Fatal(err)
	}
	for _, query := range search.Queries {
		fmt.Println(query.Term)
		if !query.IsSuccess() {
			fmt.Println("  status:", query.Status)
		}
		for result := range query.ResultsDepthFirst() {
			fmt.Println("  " + result.Question)
		}
	}
	if credits := search.Meta.Credits; credits != nil {
		fmt.Println("Credits left:", *credits)
	}
}
```

## Create a client

`alsoasked.NewClientFromEnv()` creates a client from these environment variables:

- `ALSOASKED_API_KEY`: your API key. A missing or empty value returns `*alsoasked.ConfigurationError`.
- `ALSOASKED_BASE_URL`: optional. Another server for the requests, for example a mock server. A `WithBaseURL` option
  takes precedence.

To pass the API key yourself, use `alsoasked.NewClient(apiKey)`. Both take the client options in
[Retries, timeouts, and deadlines](#retries-timeouts-and-deadlines), as functional options such as
`alsoasked.WithMaxRetries(0)`, and both return the client and an error.

The SDK picks the API from the prefix of the API key: `aa-live-` for the live API, and `aa-sandbox-` for the sandbox
API. With another prefix, the client needs `WithBaseURL`, with the API version in its path, such as
`https://example.test/v1.1`, over HTTPS or over HTTP to a loopback address. The client's `Environment()` method returns
the API that it calls: `alsoasked.EnvironmentLive`, `alsoasked.EnvironmentSandbox`, or an empty string for another
base URL with a key of another prefix. In tests, pass `alsoasked.WithEnvironment(alsoasked.EnvironmentSandbox)`: a
live API key then returns `*alsoasked.ConfigurationError` before the client sends any request, so a test can't spend
live credits. See [Sandbox API](./sandbox.md). The
[configuration example](https://github.com/AlsoAsked/also-asked-go/blob/v1.0.1/examples/core/configuration/main.go)
creates a client with options.

A client can't change after you create it, and it's safe to use from many goroutines at the same time. Create one
client for each process and share it. The client has no `Close` method: the clients that the SDK creates share
`http.DefaultTransport`, so they own no connections of their own.

## Methods

<!-- contract: go/methods -->

| Method | Request | Guide |
|---|---|---|
| `PerformSearch()` | `POST /v1.1/search` | [Perform a search](./perform-a-search.md) |
| `StartSearch()` | `POST /v1.1/search` | [Synchronous and asynchronous searches](./searches.md) |
| `WaitForSearch()` | `GET /v1.1/search/{searchId}` | [Synchronous and asynchronous searches](./searches.md) |
| `GetSearch()` | `GET /v1.1/search/{searchId}` | [Search results](./search-results.md) |
| `ListSearches()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `IterateSearches()` | `GET /v1.1/search` | [Search history](./search-history.md) |
| `DeleteSearch()` | `DELETE /v1.1/search/{searchId}` | [Search history](./search-history.md) |
| `GetAccount()` | `GET /v1.1/account` | [Account](./account.md) |
| `NewIdempotencyKey()` | No request | [Retry a search safely](./retry-a-search-safely.md) |
| `VerifyWebhook()` | No request | [Verify webhook signatures](./verify-webhook-signatures.md) |

<!-- contract:end -->

Each method and each field has a doc comment, so your editor shows how to call a method. Each method that calls the
API takes a `context.Context` as its first argument, and call options after its other arguments.
`PerformSearch()` and `StartSearch()` take the terms as a `[]string` and the other search inputs in an
`*alsoasked.SearchOptions`, which can be `nil`. `IterateSearches()` returns an iterator for a `for` loop with
`range`, which yields each search and an error. `VerifyWebhook()` and `VerifyWebhookRequest()` are functions of the
`alsoasked` package, not methods of the client: `VerifyWebhookRequest()` takes the `*http.Request` and reads its body.

A field that the API can send as `null` is a pointer, which is `nil` when the API sent no value. A search, a page of
searches, and an account have the response metadata in their `Meta` field, and `DeleteSearch()` returns it:
`RequestID`, `RayID`, `Credits`, `RateLimit` (with `Limit`, `Remaining`, and `ResetAt`), `IdempotencyKey` for a
search, and `Replayed`, which is `true` when the API returned the search that an earlier request with the same
idempotency key created. The searches in a page, and a search from a webhook event, have no metadata.

## Wait for a search

`PerformSearch()` returns when the search is complete:

- With one term, it sends a synchronous request, and the API waits for up to 90 seconds before it responds. With 2 or
  more terms, or when `WithRequestTimeout`, `WithWaitTimeout`, or the deadline of the context leaves less than
  100 seconds, it sends an asynchronous request. See
  [Synchronous and asynchronous searches](./searches.md).
- If the search isn't complete, the SDK checks it with `GET /v1.1/search/{searchId}`. It waits 5, 10, 20, and 40
  seconds between the first checks, then checks every 60 seconds. `WaitForSearch()` checks once at the start, then on
  the same schedule. A `429 Too Many Requests` response to a check makes the SDK wait until the time in the
  `Retry-After` header, within the wait timeout: `WithMaxRetryWait` and `WithMaxRetries` don't apply to the
  `429 Too Many Requests` responses of checks.
- It stops after the wait timeout, 20 minutes by default, and returns `*alsoasked.SearchWaitTimeoutError`. Set the
  wait timeout with `alsoasked.WithWaitTimeout()` on the call. The search keeps running: to wait again, call
  `WaitForSearch()` with the `SearchID` of the error. If the wait timeout ends before AlsoAsked returns the search, it
  returns `*alsoasked.SearchOutcomeUnknownError` if no response showed whether AlsoAsked created the search, or
  `*alsoasked.APITimeoutError` otherwise.
- If the search is deleted while the SDK waits, it returns `*alsoasked.SearchDeletedError`, or an
  `*alsoasked.APIError` that matches `alsoasked.ErrNotFound` if a check gets a `404 Not Found` response.

`PerformSearch()` doesn't return an error for a search with the status `error` or `no_results`, or for terms that
failed. Check the `Status` field of the search and the `IsSuccess()` method of each query. See
[Search results](./search-results.md).

In a web request, don't wait for a search. Call `StartSearch()`, which returns as soon as AlsoAsked creates the search,
and get the result from a [webhook event](./webhooks.md) or with `WaitForSearch()` later. `WithWaitTimeout(0)` on
`WaitForSearch()` gets the search once, and returns `*alsoasked.SearchWaitTimeoutError` at once if the search isn't
complete.

<!-- snippet: go/start_and_wait -->
```go
ctx := context.Background()
pending, err := client.StartSearch(ctx, []string{"When to plant out broad beans?"}, nil)
if err != nil {
	log.Fatal(err)
}
fmt.Printf("Started %s, complete: %t\n", pending.ID, pending.IsComplete())

search, err := client.WaitForSearch(ctx, pending.ID, alsoasked.WithWaitTimeout(2*time.Minute))
if err != nil {
	log.Fatal(err)
}
status := "unknown"
if search.Status != nil {
	status = string(*search.Status)
}
fmt.Printf("%s: %s\n", search.ID, status)
```

<!-- snippet: go/wait_timeout -->
```go
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

func main() {
	client, err := alsoasked.NewClientFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	ctx := context.Background()

	// Production: leave WithWaitTimeout at its default of 20 minutes; 3 seconds shows the timeout path here.
	search, err := client.PerformSearch(ctx, []string{"When to plant out broad beans?"}, nil, alsoasked.WithWaitTimeout(3*time.Second))
	if timeout, ok := errors.AsType[*alsoasked.SearchWaitTimeoutError](err); ok {
		fmt.Println("Still running:", timeout.SearchID)
		// The search exists and is paid for: wait for it, don't perform it again.
		search, err = client.WaitForSearch(ctx, timeout.SearchID)
	}
	if err != nil {
		log.Fatal(err)
	}
	status := "unknown"
	if search.Status != nil {
		status = string(*search.Status)
	}
	fmt.Printf("Search %s: %s\n", search.ID, status)
}
```

## Retries, timeouts, and deadlines

The SDK sends a request again after no response, a `5xx` status code other than `525` and `526`, or a `429 Too Many
Requests` response whose `Retry-After` time is within `WithMaxRetryWait` or that has no `Retry-After` header. After a
`429 Too Many Requests` response, it waits until the time in the `Retry-After` header, plus up to 1 second. Otherwise,
it waits up to 1 second before the first retry and up to 2 seconds before the second. The SDK sends each search with
an `Idempotency-Key` header, so a retry of a search can't create a second search. If an earlier request with the same
idempotency key is still creating the search, the SDK waits and sends the search again until the earlier request
finishes. If that takes more than 15 seconds for `StartSearch()`, or more than the wait timeout for `PerformSearch()`,
it returns `*alsoasked.SearchOutcomeUnknownError`. These waits don't count toward `WithMaxRetries`, so
`WithMaxRetries(0)` doesn't turn them off. See
[Retry a search safely](./retry-a-search-safely.md).

You set the client options when you create the client. Each call also takes `WithCallRequestTimeout`,
`WithCallMaxRetries`, and `WithCallMaxRetryWait`, which change `WithRequestTimeout`, `WithMaxRetries`, and
`WithMaxRetryWait` for that call only. Only `PerformSearch()` and `WaitForSearch()` take `WithWaitTimeout`, and Go
doesn't compile it on another method. A client option with a value that isn't valid, such as a negative
`WithMaxRetries`, returns `*alsoasked.ConfigurationError` when you create the client, and a call option with a value
that isn't valid returns `*alsoasked.InvalidArgumentError` before the SDK sends anything.

To stop a call, use its `context.Context`. A deadline or a cancel of the context stops the whole call, its retries,
its waits, and its checks included. For `IterateSearches()`, the context limits the whole loop. When the deadline of
the context ends a call, the error depends on how far the call got: `*alsoasked.SearchWaitTimeoutError` if the search
exists, `*alsoasked.SearchOutcomeUnknownError` if the SDK sent a search and no response showed whether AlsoAsked
created it, or `*alsoasked.APITimeoutError` otherwise. Each of these errors matches `context.DeadlineExceeded` with
`errors.Is`. When you cancel the context, the call returns the error of the context, `context.Canceled`, or
`*alsoasked.SearchOutcomeUnknownError` if the SDK sent a search and no response showed whether AlsoAsked created it.
Stopping a call doesn't stop or refund a search that AlsoAsked has created, and loses the idempotency key that the SDK
created for it, unless you read the key from the error. Create the key yourself with `NewIdempotencyKey()` when you
might stop a search call.

<!-- contract: go/options -->

| Option | Set on | Default (times in seconds) | What it does |
|---|---|---|---|
| `WithEnvironment` | The client | Taken from the API key | The API that the API key must be for: sandbox or live. A key for the other API fails with a configuration error before any request. Use it in tests. |
| `WithBaseURL` | The client | Taken from the API key | Another server for the requests, for example a mock server. |
| `WithRequestTimeout` | The client, or one call with `WithCallRequestTimeout` | 130 | How long each request attempt may take, including the response headers and body. |
| `WithMaxRetries` | The client, or one call with `WithCallMaxRetries` | 2 | How many times to send a request again after no response, a `5xx` status code, or a `429 Too Many Requests` response. `0` turns retries off. |
| `WithMaxRetryWait` | The client, or one call with `WithCallMaxRetryWait` | 60 | The longest wait in the `Retry-After` header of a `429 Too Many Requests` response that the SDK waits out before it sends the request again. A longer wait ends the call with the rate limit error. |
| `WithHTTPClient` | The client | Created by the SDK | Your own HTTP client, for a proxy, your own certificate authorities, or a mock in tests. |
| `WithUserAgentSuffix` | The client | None | Text that the SDK adds to the `User-Agent` header. |
| `WithLogger` | The client | None | Your logger, which gets a debug message for each request attempt, retry, and response. The messages never include the API key, the webhook signing key, or a request or response body. |
| `WithWaitTimeout` | `PerformSearch()` and `WaitForSearch()` | 1,200 | How long `PerformSearch()` and `WaitForSearch()` wait for the search to complete. |
| `ctx` | Each call | None | The `context.Context` whose deadline or cancellation stops the call. |

<!-- contract:end -->

Durations are `time.Duration` values, for example `alsoasked.WithRequestTimeout(30 * time.Second)`. A
`WithRequestTimeout` of zero or less returns `*alsoasked.ConfigurationError`. `WithMaxRetryWait(0)` is valid: then
any `Retry-After` wait ends the call with the rate limit error, and a `429 Too Many Requests` response without a
`Retry-After` header is still sent again.

<!-- snippet: go/timeouts_and_cancellation -->
```go
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"time"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

func main() {
	terms := []string{"When to plant out broad beans?"}
	client, err := alsoasked.NewClientFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	// Created before the call, so it survives a timeout or a cancel.
	options := &alsoasked.SearchOptions{IdempotencyKey: client.NewIdempotencyKey()}

	impatient, err := alsoasked.NewClientFromEnv(
		// Production: leave WithRequestTimeout at its default (130 seconds for every operation); 1 ms reaches the
		// timeout path here.
		alsoasked.WithRequestTimeout(time.Millisecond),
		alsoasked.WithMaxRetries(0), // Production: leave at the default of 2; 0 shows the first timeout at once.
	)
	if err != nil {
		log.Fatal(err)
	}
	if _, callErr := impatient.GetAccount(context.Background()); callErr != nil {
		if timeout, ok := errors.AsType[*alsoasked.APITimeoutError](callErr); ok {
			fmt.Println("Timed out; attempts:", timeout.Attempts)
		}
	}
	if _, callErr := impatient.PerformSearch(context.Background(), terms, options); callErr != nil {
		if unknown, ok := errors.AsType[*alsoasked.SearchOutcomeUnknownError](callErr); ok {
			fmt.Println("Outcome unknown; the error carries the key:", unknown.IdempotencyKey == options.IdempotencyKey)
		}
	}

	// A context deadline bounds the whole call, retries included. Cancelling doesn't stop or refund a search, and the
	// key still identifies it.
	ctx, cancel := context.WithTimeout(context.Background(), 2*time.Minute)
	defer cancel()
	search, err := client.PerformSearch(ctx, terms, options)
	if err != nil {
		log.Fatal(err)
	}
	status := "unknown"
	if search.Status != nil {
		status = string(*search.Status)
	}
	fmt.Printf("Search %s: %s\n", search.ID, status)
}
```

To retry in your own loop instead, with `WithMaxRetries(0)` and one idempotency key for every attempt, see the
[retry loop example](https://github.com/AlsoAsked/also-asked-go/blob/v1.0.1/examples/core/retry_loop/main.go).

With the default options, a call usually ends within these times. They include reading the body of each response,
because `WithRequestTimeout` limits the whole of each attempt, the body included. A `429 Too Many Requests` response
that is slow to arrive adds time. Only the context limits a whole call, apart from the wait timeout of
`PerformSearch()` and `WaitForSearch()`.

<!-- contract: go/blocking -->

| Call | Longest time with the default options |
|---|---|
| `GetAccount()`, `ListSearches()`, `GetSearch()`, and `DeleteSearch()` | 406 seconds (about 6.8 minutes) |
| `StartSearch()` | 421 seconds (about 7 minutes) |
| `PerformSearch()` with one term, to the response | 406 seconds (about 6.8 minutes) |
| `PerformSearch()` and `WaitForSearch()`, the whole call | 1,200 seconds (about 20 minutes) |

<!-- contract:end -->

After the response headers arrive, the SDK also ends an attempt that gets no bytes of the body for 30 seconds. The wait
timeout limits the whole of `PerformSearch()` and `WaitForSearch()`, the last read included. The first check of
`WaitForSearch()` is the exception: the wait timeout doesn't limit it, so `WithWaitTimeout(0)` still gets the search
once.

## Errors

The SDK has no error type that all of its errors share. An error response from the API is an `*alsoasked.APIError`:
match its error type with `errors.Is` and a sentinel error, such as `alsoasked.ErrRateLimit`, and read its fields with
`errors.As` or `errors.AsType`. Each other error is a struct type of its own, which you match with `errors.As` or
`errors.AsType` on a pointer, such as `*alsoasked.SearchOutcomeUnknownError`. Match
`*alsoasked.SearchOutcomeUnknownError` first, as in the example, because it isn't an `*alsoasked.APIError`.

<!-- snippet: go/catch_errors -->
```go
search, err := client.PerformSearch(context.Background(), []string{"how to make cold brew"}, nil)
if err == nil {
	fmt.Printf("Search %s is complete\n", search.ID)
	return
}
// The search may have been created and charged: resend it with this key, never a new one.
if unknown, ok := errors.AsType[*alsoasked.SearchOutcomeUnknownError](err); ok {
	fmt.Println("The search may exist; send it again with the idempotency key", unknown.IdempotencyKey)
	return
}
// The classic errors.As; errors.AsType (Go 1.26) does the same without the variable.
var apiErr *alsoasked.APIError
switch {
case !errors.As(err, &apiErr):
	fmt.Println(err) // The API sent no error response: a connection failure, a timeout, a bad argument.
case errors.Is(err, alsoasked.ErrInsufficientCredits):
	fmt.Println("Out of credits")
case errors.Is(err, alsoasked.ErrRateLimit) && apiErr.RetryAfter != nil:
	fmt.Println("Rate limited; retry after", *apiErr.RetryAfter)
case errors.Is(err, alsoasked.ErrValidation):
	for _, fieldError := range apiErr.FieldErrors {
		if fieldError.Field != nil {
			fmt.Print(*fieldError.Field, ": ")
		}
		fmt.Println(fieldError.Message)
	}
default:
	fmt.Printf("%v (request ID %q)\n", err, apiErr.RequestID)
}
```

In the following table, a name that starts with `Err` is a sentinel error, which an `*alsoasked.APIError` matches
with `errors.Is` when the response has one of its API error types. Any `429 Too Many Requests` response matches
`ErrRateLimit` and no other sentinel error. A pointer to each other name is an error type.
`*alsoasked.APITimeoutError` also matches `*alsoasked.APIConnectionError` with `errors.As`.

<!-- contract: go/errors -->

| Error class | Parent | API error types | Retryable |
|---|---|---|---|
| `ConfigurationError` | None | None | No |
| `InvalidArgumentError` | None | None | No |
| `APIError` | None | Any other error response | Yes for a `5xx` status code other than `525` and `526` |
| `ErrAuthentication` | `APIError` | `missing_api_key`, `api_access_disabled`, `invalid_api_key` | No |
| `ErrInsufficientPlan` | `APIError` | `insufficient_plan` | No |
| `ErrInsufficientCredits` | `APIError` | `insufficient_credits` | No |
| `ErrBadRequest` | `APIError` | `invalid_body` | No |
| `ErrNotFound` | `APIError` | `not_found` | No |
| `ErrUnknownEndpoint` | `APIError` | `unknown_endpoint` | No |
| `ErrMethodNotAllowed` | `APIError` | `method_not_allowed` | No |
| `ErrValidation` | `APIError` | `validation` | No |
| `ErrIdempotencyKeyMismatch` | `APIError` | `idempotency_key_mismatch` | No |
| `ErrRateLimit` | `APIError` | `rate_limit_exceeded` or any `429` response, whatever its type | Yes |
| `ErrServer` | `APIError` | `internal_server` | Yes |
| `UnexpectedResponseError` | None | None | No |
| `APIConnectionError` | None | None | Yes |
| `APITimeoutError` | `APIConnectionError` | None | Yes |
| `SearchOutcomeUnknownError` | None | None | No |
| `SearchWaitTimeoutError` | None | None | No |
| `SearchDeletedError` | None | None | No |
| `WebhookVerificationError` | None | None | No |
| `WebhookMalformedBodyError` | None | None | No |
| `WebhookBodyTooLargeError` | None | None | No |

<!-- contract:end -->

Each error type has the `Retryable` field and the `RequestID` field. `*alsoasked.APIError`,
`*alsoasked.APIConnectionError`, `*alsoasked.UnexpectedResponseError`, and `*alsoasked.SearchOutcomeUnknownError` also
have `RequestIDs`, which lists the request ID of each response. Send the request ID to support with a question about a
request. An error response without an error type, for example an HTML page from a proxy, returns an
`*alsoasked.APIError` that matches no sentinel error, with its status code in `StatusCode`, or one that matches
`ErrRateLimit` for a `429 Too Many Requests` response. A `3xx` response returns `*alsoasked.UnexpectedResponseError`. If
any attempt of a search got no response, a `409 Conflict` response with the error type `idempotency_key_in_progress`, or
a `5xx` response other than `525`, `526`, or the error type `internal_server`, the SDK returns
`*alsoasked.SearchOutcomeUnknownError` instead of the error of the last response, a `3xx` response included, unless that
response shows that AlsoAsked created no search: the error types `invalid_body`, `insufficient_credits`, `validation`,
and `idempotency_key_mismatch`. The error of the last response is then in the `Cause` field, and `errors.Is` and
`errors.As` don't reach it. For each error type, see [Errors](./errors.md). The [error handling
example](https://github.com/AlsoAsked/also-asked-go/blob/v1.0.1/examples/core/handle_errors/main.go) handles each error
type.

The errors without an API error type are returned in these cases:

- **`*alsoasked.ConfigurationError`:** the client's setup or a webhook signing key isn't valid, for example a missing
  API key, a base URL that the SDK can't use, or an API key for the other environment. The SDK sends nothing.
- **`*alsoasked.InvalidArgumentError`:** an argument of a call fails a check before any request, for example an empty
  list of terms. The `Argument` field names the argument. The SDK sends nothing.
- **`*alsoasked.APIConnectionError`:** no response arrived after the retries, or a `2xx` body was cut off.
  `*alsoasked.APITimeoutError` is its case for a time limit that ended with no response. `errors.Unwrap` of an
  `*alsoasked.APIConnectionError` returns the error of `net/http`.
- **`*alsoasked.UnexpectedResponseError`:** a `3xx` response, or a complete `2xx` body that the SDK can't decode.
- **`*alsoasked.SearchOutcomeUnknownError`, `*alsoasked.SearchWaitTimeoutError`, and
  `*alsoasked.SearchDeletedError`:** see the following list and [Wait for a search](#wait-for-a-search).
- **`*alsoasked.WebhookVerificationError`, `*alsoasked.WebhookMalformedBodyError`, and
  `*alsoasked.WebhookBodyTooLargeError`:** see [Webhooks in your framework](#webhooks-in-your-framework).

These errors need a decision in your code:

- **`*alsoasked.SearchOutcomeUnknownError`:** the SDK sent a search, but no response showed whether AlsoAsked created
  it, so the search can exist. Send the same search again, with the `IdempotencyKey` and the `SearchInputs` of the
  error, before the time in `RetryBefore`. AlsoAsked then returns the search without a second charge. See
  [Retry a search safely](./retry-a-search-safely.md).
- **`*alsoasked.SearchWaitTimeoutError`:** the search is still running. Call `WaitForSearch()` with the `SearchID` of
  the error.
- **An error from `PerformSearch()` with a `SearchID`:** AlsoAsked created and charged the search, and a check failed,
  for example with a `500 Internal Server Error` response or a lost connection. The error's `Retryable` field is
  `false`. Call `WaitForSearch()` with the `SearchID`, and don't perform the search again. Such an
  `*alsoasked.APIError` can still match `ErrServer`, so a retry loop must check `Retryable` or `SearchID`, not only
  `errors.Is` with `ErrServer`.
- **`ErrRateLimit`:** the SDK's retries ended, or the `Retry-After` time is later than `WithMaxRetryWait` allows. Wait
  for the `RetryAfter` of the `*alsoasked.APIError` if it isn't `nil`, then send the request again. An error from
  `IterateSearches()` has the `Page` to continue from. See [Rate limits](./rate-limits.md).

## Webhooks in your framework

`alsoasked.VerifyWebhookRequest()` takes the `*http.Request` and your webhook signing key, and reads the body itself.
`alsoasked.VerifyWebhook()` takes the raw body as a `[]byte`, the headers as an `http.Header`, and your webhook signing
key, for a body that you already read. An empty signing key, or one that starts or ends with a space or a character
outside printable ASCII, returns `*alsoasked.ConfigurationError`, so set the key before your server receives a webhook
event. Both functions verify the signature, refuse a webhook event that is more than 5 minutes older or newer than the
clock of your server, and return the event with its search. A refused webhook event returns
`*alsoasked.WebhookVerificationError`, with the cause in `Reason`: answer it with `401 Unauthorized`. A webhook event
with a valid signature but a body that the SDK can't read returns `*alsoasked.WebhookMalformedBodyError`: answer it with
a `2xx` status code, so AlsoAsked doesn't send it again. A webhook event in the v1 format, for a search that you
performed with API `v1`, also returns `*alsoasked.WebhookMalformedBodyError`, because the SDK reads only the v1.1
format. One signing key signs the events of both APIs, so compare `event.Environment` with the `Environment()` method of
your client, and answer an event of the other API, or an event whose `Environment` is `nil`, with a `2xx` status code
without using it. Answer each webhook event within 30 seconds, and do the work in a queued job. See [Verify webhook
signatures](./verify-webhook-signatures.md).

<!-- snippet: go/verify_webhook -->
```go
package main

import (
	"errors"
	"fmt"
	"net/http"
	"os"
	"time"

	alsoasked "github.com/AlsoAsked/also-asked-go"
	"github.com/AlsoAsked/also-asked-go/alsoaskedtest"
)

func main() {
	signingKey := os.Getenv("ALSOASKED_WEBHOOK_SIGNING_KEY")
	body := alsoaskedtest.SampleWebhookBody()
	signed := alsoaskedtest.SignWebhookForTesting(body, signingKey, time.Now())

	// A delivery without the signature headers is rejected.
	handle(body, http.Header{"Content-Type": {"application/json"}}, signingKey, alsoasked.EnvironmentLive)
	// A signed delivery from another environment is acknowledged and ignored.
	handle(body, signed, signingKey, alsoasked.EnvironmentSandbox)
	// A signed delivery from this app's environment is accepted.
	handle(body, signed, signingKey, alsoasked.EnvironmentLive)
}

// handle prints what to answer a delivery with.
//
//nolint:unparam // The example shows the status each delivery gets even though main prints only the messages.
func handle(rawBody []byte, headers http.Header, signingKey string, appEnvironment alsoasked.Environment) int {
	event, err := alsoasked.VerifyWebhook(rawBody, headers, signingKey)
	if err != nil {
		return refused(err)
	}
	// One signing key signs live and sandbox: ignore the other environment's events, and any with no environment.
	if event.Environment == nil || *event.Environment != appEnvironment {
		fmt.Println("Ignored an event that is not from", appEnvironment)
		return http.StatusOK
	}
	fmt.Printf("Event %s for search %s\n", event.EventID, event.Search.ID)
	return http.StatusOK
}

// refused returns the status for a delivery that VerifyWebhook refused.
func refused(err error) int {
	if verification, ok := errors.AsType[*alsoasked.WebhookVerificationError](err); ok {
		fmt.Println("Rejected:", verification.Reason)
		return http.StatusUnauthorized
	}
	if _, ok := errors.AsType[*alsoasked.WebhookMalformedBodyError](err); ok {
		fmt.Println("Malformed body; log it and answer 2xx so it is not redelivered")
		return http.StatusOK
	}
	fmt.Println("Unexpected error:", err)
	return http.StatusInternalServerError
}
```

`VerifyWebhookRequest()` checks the headers and the timestamp before it reads the body. Then it reads at most
33,554,432 bytes (32 MiB) of the body, and returns `*alsoasked.WebhookBodyTooLargeError` for a larger body, or for a
`Content-Length` header over the limit: answer it with `413 Content Too Large`. To change the limit, pass
`alsoasked.WithMaxBodyBytes()`, as each handler in the SDK repository does with `alsoasked.WithMaxBodyBytes(1 << 30)`
(1 GiB). `VerifyWebhook()` has no limit, because you already read the body. A negative limit returns
`*alsoasked.InvalidArgumentError` before the SDK reads the body. An error of another type from
`VerifyWebhookRequest()` is the error of reading the body, for example from a client that disconnected: answer it with
`500 Internal Server Error`, so AlsoAsked sends the webhook event again. Don't let middleware read or decode the body
before `VerifyWebhookRequest()`, because the signature is of the body as AlsoAsked sent it.

The webhook event of a large search is a large request: about 250 MB for 1,000 terms at a depth of 3. A body over the
limit of the SDK, of your own middleware, or of a proxy in front of your app, never reaches the signature check. If
your middleware limits the body with `http.MaxBytesReader`, a larger body returns an error that wraps
`*http.MaxBytesError`, not `*alsoasked.WebhookBodyTooLargeError`. Raise the limits, or perform large searches with
`NotifyWebhooks: new(false)` and get them with `GetSearch()`.

| Framework | Raw body | Body limit | Settings |
| --- | --- | --- | --- |
| `net/http` | `VerifyWebhookRequest(r, ...)` | None in `net/http`. The SDK reads at most 32 MiB. | `alsoasked.WithMaxBodyBytes(1 << 30)` on `VerifyWebhookRequest()`. |
| chi | `VerifyWebhookRequest(r, ...)` | None in chi: `middleware.RequestSize` is opt-in. The SDK reads at most 32 MiB. | `alsoasked.WithMaxBodyBytes(1 << 30)`. Don't add `middleware.RequestSize` before the route. |
| Gin | `VerifyWebhookRequest(c.Request, ...)` | None in Gin for `c.Request.Body`: `MaxMultipartMemory` is only for multipart forms. The SDK reads at most 32 MiB. | `alsoasked.WithMaxBodyBytes(1 << 30)`. Don't bind the body before `VerifyWebhookRequest()`. |

The SDK repository has a complete handler for
[`net/http`](https://github.com/AlsoAsked/also-asked-go/tree/v1.0.1/examples/webhooks/nethttp),
[chi](https://github.com/AlsoAsked/also-asked-go/tree/v1.0.1/examples/webhooks/chi), and
[Gin](https://github.com/AlsoAsked/also-asked-go/tree/v1.0.1/examples/webhooks/gin), each with a test that sends it
signed webhook events.

## Queue jobs and large searches

A job that performs a search can run more than once, for example when a worker stops. Create the idempotency key when
you create the job, and store it with the job. Each run then returns the same search, and AlsoAsked charges once, if
the run is within 24 hours of the first request and sends the same terms in the same order with the same options. See
[Retry a search safely](./retry-a-search-safely.md).

The following example runs jobs in a pool of goroutines, with a buffered channel in place of your job queue. Each job
carries its idempotency key, and the context of `signal.NotifyContext` stops the calls when the program gets a stop
signal.

<!-- snippet: go/queue_job -->
```go
package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"os/signal"
	"sync"
	"syscall"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

// searchJob is what your queue stores: the terms and the key, created when the job is enqueued.
type searchJob struct {
	Terms          []string
	IdempotencyKey string
}

func main() {
	client, err := alsoasked.NewClientFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	// Stop the workers on Ctrl-C or SIGTERM; a call in flight ends with its context.
	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	jobs := make(chan searchJob, 100)
	var workers sync.WaitGroup
	for range 4 {
		workers.Go(func() {
			for queued := range jobs {
				if err := run(ctx, client, queued); err != nil {
					log.Printf("search failed; run the job again with the same key %s: %v", queued.IdempotencyKey, err)
				}
			}
		})
	}

	// Create the key once, when the job is enqueued, and store it with the job.
	jobs <- searchJob{Terms: []string{"When to plant out broad beans?"}, IdempotencyKey: client.NewIdempotencyKey()}
	close(jobs)
	workers.Wait()
}

// run performs the job's search. A redelivered or retried job passes the same key, so the search is replayed, not
// repeated.
func run(ctx context.Context, client *alsoasked.Client, queued searchJob) error {
	search, err := client.PerformSearch(ctx, queued.Terms, &alsoasked.SearchOptions{IdempotencyKey: queued.IdempotencyKey})
	if err != nil {
		return err
	}
	status := "unknown"
	if search.Status != nil {
		status = string(*search.Status)
	}
	fmt.Printf("%s: %s\n", search.ID, status)
	return nil
}
```

A search with 1,000 terms at a depth of 3 has a body of about 250 MB. The SDK reads the whole body into memory, then
decodes it. The whole body must arrive within the request timeout, 130 seconds by default: to get a large search on a
slow network, raise it with `WithRequestTimeout`. The process needs enough memory for the body and the decoded search.

## HTTP client and network

The SDK sends its requests with `net/http`. To use a proxy, your own certificate authorities, or a mock in tests, pass
your own `*http.Client` with `alsoasked.WithHTTPClient()`. The SDK uses a copy of your client with the same
`Transport` and `Jar`. It still sets the URL, the headers, and the time limits of each request, so leave the client's
`Timeout` at zero: the SDK doesn't use it.

<!-- snippet: go/custom_http_client -->
```go
package main

import (
	"context"
	"fmt"
	"log"
	"net/http"
	"sync/atomic"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

// countingTransport counts the requests that pass through it. Any http.RoundTripper works, for example the
// transport of your own proxy setup.
type countingTransport struct {
	next     http.RoundTripper
	requests atomic.Int64
}

// RoundTrip counts the request, then sends it on.
func (t *countingTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	t.requests.Add(1)
	return t.next.RoundTrip(request)
}

func main() {
	transport := &countingTransport{next: http.DefaultTransport}
	// The SDK never follows a redirect, whatever this client's CheckRedirect says, and it sets the time limits
	// itself, so leave Timeout at zero.
	client, err := alsoasked.NewClientFromEnv(alsoasked.WithHTTPClient(&http.Client{Transport: transport}))
	if err != nil {
		log.Fatal(err)
	}
	account, err := client.GetAccount(context.Background())
	if err != nil {
		log.Fatal(err)
	}
	fmt.Printf("Credits: %d after %d request\n", account.Credits, transport.requests.Load())
}
```

- **Redirects:** the SDK never follows a redirect, whatever the `CheckRedirect` of your client says, so a redirect
  can't send your API key to another host. A `3xx` response returns `*alsoasked.UnexpectedResponseError`, with the
  `Location` header in its `Location` field.
- **Proxies and certificate authorities:** without `WithHTTPClient`, the SDK uses `http.DefaultTransport`, which reads
  the `HTTPS_PROXY`, `HTTP_PROXY`, and `NO_PROXY` environment variables once for each process, and uses the
  certificate authorities of the system.
- **Compression:** the SDK doesn't set the `Accept-Encoding` header. `http.DefaultTransport` sends
  `Accept-Encoding: gzip` and decompresses the response, so the SDK supports `gzip` only. A body with a
  `Content-Encoding` that your transport doesn't decompress returns `*alsoasked.UnexpectedResponseError`. See
  [Compression](./overview.md#compression).
- **Request size:** the API refuses a request body larger than 8 MB with `413 Content Too Large`, which returns an
  `*alsoasked.APIError`. See [Responses in other formats](./errors.md#responses-in-other-formats).
- **Logging:** the SDK doesn't log by default. With `alsoasked.WithLogger()`, it sends one message for each request
  attempt, retry, or response to your `*slog.Logger` at the debug level. The messages never contain the API key, the
  webhook signing key, the request and response bodies, or the headers. The SDK catches a panic in your log handler, so
  logging can't make a call fail. The errors of the SDK never contain the API key, and the `fmt` forms of the account
  leave out the name and the email address.

## Runtimes and deployment

The SDK runs wherever Go 1.26 or later runs, and has no dependencies outside the standard library. A client is safe
to use from many goroutines, so create one client when your program starts and pass it to your handlers and workers.

In a serverless function, such as AWS Lambda, don't wait for a search: start it, answer, and get the result from a
webhook event. Create the client once, outside the handler. Set `WithMaxRetryWait(0)`, so that the function doesn't
sleep through a rate limit wait, and give each call a context with a deadline:

<!-- snippet: go/serverless -->
```go
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"net/http"
	"strconv"
	"time"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

// request and response stand in for the event types of your platform, such as the API Gateway ones.
type request struct {
	Terms          []string
	IdempotencyKey string // The caller's own key for this request, so a retried invocation can't charge twice.
}

type response struct {
	StatusCode     int
	RetryAfter     string
	IdempotencyKey string
	SearchID       string
}

func main() {
	// Create the client once per execution environment, outside the handler.
	client, err := alsoasked.NewClientFromEnv(
		// Serverless: a handler must not sleep through a rate limit, so a usable Retry-After longer than 0 returns the
		// rate limit error at once and the handler answers 429. A 429 with no usable Retry-After still retries with
		// backoff, so pair this with WithMaxRetries(0) when the handler must never retry. Elsewhere, leave
		// WithMaxRetryWait at its default of 60 seconds.
		alsoasked.WithMaxRetryWait(0),
	)
	if err != nil {
		log.Fatal(err)
	}
	// On Lambda, lambda.Start(handler) calls the handler with each invocation's context.
	result := handler(context.Background(), client, request{
		Terms:          []string{"When to plant out broad beans?"},
		IdempotencyKey: "serverless-example-request-1",
	})
	fmt.Println(result.StatusCode, result.IdempotencyKey, result.SearchID)
}

// handler starts a search and returns at once. Use StartSearch and a webhook, not PerformSearch, which waits 15 to 30
// seconds or more.
func handler(ctx context.Context, client *alsoasked.Client, in request) response {
	// A deadline on each call, below the invocation's own: the context also carries the platform's deadline.
	ctx, cancel := context.WithTimeout(ctx, 10*time.Second)
	defer cancel()

	search, err := client.StartSearch(ctx, in.Terms, &alsoasked.SearchOptions{IdempotencyKey: in.IdempotencyKey})
	if err != nil {
		return failure(err, in.IdempotencyKey)
	}
	return response{StatusCode: http.StatusAccepted, IdempotencyKey: in.IdempotencyKey, SearchID: search.ID}
}

// failure answers a refused call.
func failure(err error, key string) response {
	if apiErr, ok := errors.AsType[*alsoasked.APIError](err); ok && errors.Is(err, alsoasked.ErrRateLimit) {
		result := response{StatusCode: http.StatusTooManyRequests, IdempotencyKey: key}
		if apiErr.RetryAfter != nil {
			result.RetryAfter = strconv.Itoa(int(apiErr.RetryAfter.Seconds()))
		}
		return result
	}
	// The outcome is unknown or the call failed: the caller sends the same request again with the same key.
	log.Printf("start search: %v", err)
	return response{StatusCode: http.StatusBadGateway, IdempotencyKey: key}
}
```

The example takes an idempotency key from the caller and passes it as `IdempotencyKey`, so a caller that sends the
request again after a timeout can't start a second search. If the caller sends no key, the SDK makes one that the
example can't return, so ask each caller for a key, or make one with `NewIdempotencyKey()`. When the call ends with an
error other than the rate limit error, the example answers with `502 Bad Gateway` and the key, so the caller sends the
same request again. A `429 Too Many Requests` response without a `Retry-After` header is still sent again after
`WithMaxRetryWait(0)`: add `WithMaxRetries(0)` if the function must never retry.

## Testing

Test with a sandbox API key and `alsoasked.WithEnvironment(alsoasked.EnvironmentSandbox)`. To test without a network,
pass an `*http.Client` with your own `http.RoundTripper` to `alsoasked.WithHTTPClient()`. To test your webhook
handler, the `github.com/AlsoAsked/also-asked-go/alsoaskedtest` package has `SampleWebhookBody()`, a sample webhook
body, and `SignWebhookForTesting()`, which signs a body as AlsoAsked does:

<!-- snippet: go/testing -->
```go
package main

import (
	"bytes"
	"context"
	"errors"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	alsoasked "github.com/AlsoAsked/also-asked-go"
	"github.com/AlsoAsked/also-asked-go/alsoaskedtest"
)

const signingKey = "a-test-signing-key"

// fakeTransport answers every request with an account, without a network.
type fakeTransport struct{}

// RoundTrip returns the account response.
func (fakeTransport) RoundTrip(request *http.Request) (*http.Response, error) {
	const account = `{"id":"6G8QgoK9ar0E1pB7Rl0LN5mxljdAvBWb","name":"Example","email":"example@example.com",` +
		`"plan_type":"pro","credits":110,"web_credits":100,"api_credits":10,` +
		`"credits_reset_at":"2023-02-01T00:00:00+00:00","registered_at":"2023-01-01T00:00:00+00:00"}`
	return &http.Response{
		StatusCode: http.StatusOK,
		Header:     http.Header{"Content-Type": {"application/json"}},
		Body:       io.NopCloser(strings.NewReader(account)),
		Request:    request,
	}, nil
}

func main() {
	client, err := alsoasked.NewClient(
		"aa-sandbox-0000000000000000",
		alsoasked.WithHTTPClient(&http.Client{Transport: fakeTransport{}}),
	)
	if err != nil {
		log.Fatal(err)
	}
	account, err := client.GetAccount(context.Background())
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Credits:", account.Credits)

	body := alsoaskedtest.SampleWebhookBody()
	now := time.Now()
	deliveries := []struct {
		label  string
		sent   []byte
		signed time.Time
	}{
		{"valid", body, now},
		{"tampered", append(bytes.Clone(body), ' '), now},
		{"stale", body, now.Add(-10 * time.Minute)},
	}
	for _, delivery := range deliveries {
		// Signs the original body at the time shown: the tampered delivery sends different bytes.
		headers := alsoaskedtest.SignWebhookForTesting(body, signingKey, delivery.signed)
		event, err := alsoasked.VerifyWebhook(delivery.sent, headers, signingKey)
		if verification, ok := errors.AsType[*alsoasked.WebhookVerificationError](err); ok {
			fmt.Printf("%s: %s\n", delivery.label, verification.Reason)
			continue
		}
		if err != nil {
			log.Fatal(err)
		}
		if event.Environment == nil {
			fmt.Printf("%s: %s with no environment\n", delivery.label, event.EventID)
			continue
		}
		// A handler set up for the sandbox ignores this live event: compare event.Environment.
		fmt.Printf("%s: %s from %s\n", delivery.label, event.EventID, *event.Environment)
	}
}
```

The [Sandbox API](./sandbox.md) has test terms that return a server error and a rate limit error. The `[rate_limit]`
test term returns a `Retry-After` time 10 seconds later, so the SDK retries 2 times before it returns an
`*alsoasked.APIError` that matches `ErrRateLimit`. To get the error at once, pass `WithMaxRetries(0)`.

## Versions and support

The SDK follows semantic versioning, from version 1.0.0, and version 1 calls version v1.1 of the AlsoAsked API. The SDK
supports the 2 newest Go releases. A minor version can raise the Go version in its `go.mod` file, after the older Go
release reaches its end of life. Only the current major version gets fixes. To verify a release, compare its tag with
the Go checksum database, which `go get` checks, or run `gh release verify` with the tag.

- [Source code](https://github.com/AlsoAsked/also-asked-go)
- [Examples](https://github.com/AlsoAsked/also-asked-go/tree/main/examples)
- [Changelog](https://github.com/AlsoAsked/also-asked-go/blob/main/CHANGELOG.md)
- [Security policy](https://github.com/AlsoAsked/also-asked-go/blob/main/SECURITY.md)

## Related

- [Official SDKs](./sdks.md)
- [Quickstart](./quickstart.md)
- [Errors](./errors.md)
- [Verify webhook signatures](./verify-webhook-signatures.md)
