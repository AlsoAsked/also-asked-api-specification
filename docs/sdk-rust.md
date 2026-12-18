---
title: Rust SDK
description: Install the AlsoAsked Rust SDK with cargo add alsoasked, create a client, and find its methods, options, errors, webhook settings, and network behavior.
type: reference
---

# Rust SDK

The Rust SDK is the `alsoasked` crate on crates.io. It calls the AlsoAsked API for you from Rust: it waits for each
search, creates each search once, retries what's safe to retry, and verifies webhook events. Its source code is in the
[AlsoAsked/also-asked-rust](https://github.com/AlsoAsked/also-asked-rust) repository. For the other languages, see
[Official SDKs](./sdks.md).

## Install the SDK

<!-- contract: rust/install -->

```sh
cargo add alsoasked tokio --features tokio/macros,tokio/rt-multi-thread
```

The SDK needs Rust 1.88 or later, with a Tokio runtime.

<!-- contract:end -->

The SDK is asynchronous. Each call needs a Tokio runtime with the time driver, which `#[tokio::main]` starts, so the
command adds the `tokio` crate too. The SDK sends its requests with reqwest, which Cargo installs with it. To perform a
first search, set the `ALSOASKED_API_KEY` environment variable to a sandbox API key, put this code in `src/main.rs`,
then run `cargo run`. See the [Quickstart](./quickstart.md).

<!-- snippet: rust/quickstart -->
```rust
use alsoasked::Client;

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let search = client
        .perform_search(["how to brew coffee"])
        .language("en")
        .region("gb")
        .await?;

    for query in &search.queries {
        println!("{}", query.term);
        if !query.is_success() {
            println!("  status: {}", query.status);
        }
        for result in query.results_depth_first() {
            println!("  {}", result.question);
        }
    }
    println!("Credits left: {:?}", search.meta.and_then(|m| m.credits));
    Ok(())
}
```

The crate has these Cargo features:

- `client`, on by default: the HTTP client that the SDK creates. Without it, pass your own client with
  `http_client()`, or `build()` returns an error of the kind `ErrorKind::Configuration`.
- `rustls`, on by default, for TLS through rustls.
- `native-tls`, for TLS through the TLS library of your operating system. To use it instead of rustls, and so build
  without the `aws-lc-sys` crate, install the SDK with
  `cargo add alsoasked --no-default-features --features client,native-tls,webhooks`.
- `webhooks`, on by default: `verify_webhook()` and the `alsoasked::testing` module.
- `tracing`: debug events for each request. See [HTTP client and network](#http-client-and-network).
- `futures-03`: makes the iterator of `iterate_searches()` a `futures_core::Stream` too.

The `client` feature needs `rustls` or `native-tls`: with neither, the crate doesn't compile.

## Create a client

`Client::from_env()` creates a client from these environment variables:

- `ALSOASKED_API_KEY`: your API key. A missing or empty value returns an error of the kind `ErrorKind::Configuration`.
- `ALSOASKED_BASE_URL`: optional. Another server for the requests, for example a mock server. The SDK ignores an empty
  value.

To pass the API key yourself, use `Client::new(api_key)`. `from_env()` and `new()` use the default options. To set the
client options in [Retries, timeouts, and deadlines](#retries-timeouts-and-deadlines), use
`Client::builder(api_key)`, call a method for each option, then call `build()`. Times are `std::time::Duration` values.

The SDK picks the API from the prefix of the API key: `aa-live-` for the live API, and `aa-sandbox-` for the sandbox
API. With another prefix, the client needs `base_url`, with the API version in its path, such as
`https://example.test/v1.1`, over HTTPS or over HTTP to a loopback address. A `base_url` whose path ends in `/v1`
returns `ErrorKind::Configuration`, because the SDK calls API v1.1. The client's `environment()` method returns the API
that it calls: `Some(Environment::LIVE)`, `Some(Environment::SANDBOX)`, or `None` for another base URL with a key of
another prefix, unless you set `environment` on the builder. In tests, call `.environment(Environment::SANDBOX)` on the
builder: a live API key then makes `build()` return `ErrorKind::Configuration` before the client sends any request, so a
test can't spend live credits. See [Sandbox API](./sandbox.md). The [configuration
example](https://github.com/AlsoAsked/also-asked-rust/blob/v1.0.1/examples/configuration.rs) creates a client with
options.

A client can't change after you create it. `Client` is cheap to clone, and you can share it between tasks and
threads: each clone uses the same connections. Create one client, and clone it where you need it. The client has no
`close()` method: dropping the last clone closes its connections.

To change an option for some calls, `with_request_timeout()`, `with_max_retries()`, and `with_max_retry_wait()` return
a new client with that option changed, which uses the same connections. The original client doesn't change.

## Methods

<!-- contract: rust/methods -->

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

Each method has a doc comment with an example, and each field of each struct is documented, so your editor and
[docs.rs](https://docs.rs/alsoasked) show how to call a method. `verify_webhook()` is a function of the `alsoasked`
crate, not a method of the client.

`perform_search()`, `start_search()`, and `wait_for_search()` return a request builder. On the builders of
`perform_search()` and `start_search()`, set the search inputs with methods such as `.language()` and `.depth()`. Then
`.await` the builder: the SDK sends nothing until you await it. For the search inputs, see [Perform a
search](./perform-a-search.md). `list_searches()` and `iterate_searches()` take the page and the count as `Option<i64>`.
`iterate_searches()` returns a `SearchPager`: call `try_next().await` until it returns `None`.

A search, a page of searches, and an account have the response metadata in their `meta` field, and `delete_search()`
returns it: `request_id`, `ray_id`, `credits`, `rate_limit` (with `limit`, `remaining`, and `reset_at`),
`idempotency_key` for a search, and `replayed`, which is `true` when the API returned the search that an earlier request
with the same idempotency key created. The `meta` field of a search is an `Option`, which is `None` for a search from a
webhook event. The searches in a page have no metadata.

## Wait for a search

`perform_search()` returns when the search is complete:

- With one term, it sends a synchronous request, and the API waits for up to 90 seconds before it responds. With 2 or
  more terms, or when `request_timeout`, `wait_timeout`, or `deadline` leaves less than 100 seconds, it sends an
  asynchronous request. See [Synchronous and asynchronous searches](./searches.md).
- If the search isn't complete, the SDK checks it with `GET /v1.1/search/{searchId}`. It waits 5, 10, 20, and 40
  seconds between the first checks, then checks every 60 seconds. `wait_for_search()` checks once at the start, then
  on the same schedule. A `429 Too Many Requests` response to a check makes the SDK wait until the time in the
  `Retry-After` header, within `wait_timeout`: `max_retry_wait` and `max_retries` don't apply to the
  `429 Too Many Requests` responses of checks.
- It stops after `wait_timeout`, 1,200 seconds (20 minutes) by default, and returns `ErrorKind::SearchWaitTimeout`. The
  search keeps running: to wait again, call `wait_for_search()` with the `search_id()` of the error. If `wait_timeout`
  ends before AlsoAsked returns the search, the error is `ErrorKind::SearchOutcomeUnknown` if no response showed
  whether AlsoAsked created the search, or `ErrorKind::ApiTimeout` otherwise.
- If the search is deleted while the SDK waits, it returns `ErrorKind::SearchDeleted`, or `ErrorKind::NotFound` if a
  check gets a `404 Not Found` response.

`perform_search()` doesn't return an error for a search with the status `error` or `no_results`, or for terms that
failed. Check the `status` field of the search and the `is_success()` method of each query. See
[Search results](./search-results.md).

When `perform_search()` returns an error after AlsoAsked created the search, the error's `is_retryable()` is `false`,
and its message says to call `wait_for_search()` with the `search_id()` of the error. Don't call `perform_search()`
again for that search: a new call creates a second search, with a new idempotency key.

In a web request, don't wait for a search. Call `start_search()`, which returns as soon as AlsoAsked creates the
search, and get the result from a [webhook event](./webhooks.md) or with `wait_for_search()` later:

<!-- snippet: rust/start_and_wait -->
```rust
use std::time::Duration;

use alsoasked::Client;

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let pending = client
        .start_search(["When to plant out broad beans?"])
        .await?;
    println!("Started {}", pending.id);

    let search = client
        .wait_for_search(&pending.id)
        .wait_timeout(Duration::from_secs(120))
        .await?;
    if let Some(status) = &search.status {
        println!("{}: {status}", search.id);
    }
    Ok(())
}
```

With a `wait_timeout` of zero, `wait_for_search()` gets the search once, and returns it if it's complete:

<!-- snippet: rust/wait_timeout -->
```rust
use std::time::Duration;

use alsoasked::{Client, ErrorKind};

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let started = client
        .start_search(["When to plant out broad beans?"])
        .await?;

    let search = match client
        .wait_for_search(&started.id)
        .wait_timeout(Duration::from_secs(0))
        .await
    {
        Ok(search) => search,
        Err(error) if error.kind() == ErrorKind::SearchWaitTimeout => {
            let search_id = error.search_id().map(str::to_owned).ok_or(error)?;
            println!("Still running: {search_id}");
            client.wait_for_search(&search_id).await?
        }
        Err(error) => return Err(error),
    };
    let status = search.status.as_ref().map_or("unknown", |s| s.as_str());
    println!("Search {}: {}", search.id, status);
    Ok(())
}
```

## Retries, timeouts, and deadlines

The SDK sends a request again after no response, a `5xx` status code other than `525` and `526`, or a `429 Too Many
Requests` response whose `Retry-After` time is within `max_retry_wait` or that has no `Retry-After` header. After a `429
Too Many Requests` response, it waits until the time in the `Retry-After` header. Otherwise, it waits up to 1 second
before the first retry and up to 2 seconds before the second. The SDK sends each search with an `Idempotency-Key`
header, so a retry of a search can't create a second search. If an earlier request with the same idempotency key is
still creating the search, the SDK waits and sends the search again until the earlier request finishes. If that takes
too long, it returns `ErrorKind::SearchOutcomeUnknown`. These waits don't count toward `max_retries`, so
`max_retries(0)` doesn't turn them off. See [Retry a search safely](./retry-a-search-safely.md).

You set the client options on the builder when you create the client. You set `wait_timeout` and `deadline` on the
request builders of `perform_search()`, `start_search()`, and `wait_for_search()`; `start_search()` has no
`wait_timeout`. `deadline` takes a `std::time::Instant`. It limits the whole call, including each retry and wait. When
`deadline` ends a call, the error depends on how far the call got: `ErrorKind::SearchWaitTimeout` if the search exists,
`ErrorKind::SearchOutcomeUnknown` if the SDK sent a search and no response showed whether AlsoAsked created it, or
`ErrorKind::ApiTimeout` otherwise. When the call is `perform_search()` or `start_search()`, each of these errors has
the idempotency key of the search.

The other methods have no `deadline`. To limit one of them, wrap the call in `tokio::time::timeout()`. Dropping the
future of a call stops it: `tokio::time::timeout()` does that when its time ends. Stopping a call doesn't stop or
refund a search that AlsoAsked has created, and loses the idempotency key that the SDK created for it. When you might
stop a call, create the key yourself with `new_idempotency_key()`, or store the key of the request builder, which its
`key()` method returns, before you await it.

<!-- contract: rust/options -->

| Option | Set on | Default (times in seconds) | What it does |
|---|---|---|---|
| `environment` | The client | Taken from the API key | The API that the API key must be for: sandbox or live. A key for the other API fails with a configuration error before any request. Use it in tests. |
| `base_url` | The client | Taken from the API key | Another server for the requests, for example a mock server. |
| `request_timeout` | The client, or a copy of the client from `with_request_timeout()` | 130 | How long each request attempt may take, including the response headers and body. |
| `max_retries` | The client, or a copy of the client from `with_max_retries()` | 2 | How many times to send a request again after no response, a `5xx` status code, or a `429 Too Many Requests` response. `0` turns retries off. |
| `max_retry_wait` | The client, or a copy of the client from `with_max_retry_wait()` | 60 | The longest wait in the `Retry-After` header of a `429 Too Many Requests` response that the SDK waits out before it sends the request again. A longer wait ends the call with the rate limit error. |
| `http_client` | The client | Created by the SDK | Your own HTTP client, for a proxy, your own certificate authorities, or a mock in tests. |
| `user_agent_suffix` | The client | None | Text that the SDK adds to the `User-Agent` header. |
| `wait_timeout` | `perform_search()` and `wait_for_search()` | 1,200 | How long `perform_search()` and `wait_for_search()` wait for the search to complete. |
| `deadline` | Each call | None | The longest time that one call can take, retries included. |

<!-- contract:end -->

<!-- snippet: rust/timeouts_and_cancellation -->
```rust
use std::time::Duration;

use alsoasked::{Client, ErrorKind};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let api_key = std::env::var("ALSOASKED_API_KEY")?;
    let base_url = std::env::var("ALSOASKED_BASE_URL")
        .ok()
        .filter(|value| !value.is_empty());
    let mut builder = Client::builder(&api_key);
    if let Some(base_url) = &base_url {
        builder = builder.base_url(base_url);
    }
    let client = builder.build()?;
    // Created before the call, so it survives a timeout or a cancel.
    let idempotency_key = client.new_idempotency_key();

    // Production: leave request_timeout at its default; 10 ms exercises the timeout path here.
    let mut impatient = Client::builder(&api_key).request_timeout(Duration::from_millis(10));
    if let Some(base_url) = &base_url {
        impatient = impatient.base_url(base_url);
    }
    // Production: leave max_retries at its default; 0 shows both the timeout and the key here.
    let impatient = impatient.max_retries(0).build()?;
    if let Err(error) = impatient.get_account().await
        && error.kind() == ErrorKind::ApiTimeout
    {
        println!("Timed out after {} attempt", error.attempts().unwrap_or(1));
    }
    let terms = ["When to plant out broad beans?"];
    match impatient
        .perform_search(terms)
        .idempotency_key(idempotency_key.clone())
        .await
    {
        Ok(_) => {}
        Err(error) if error.kind() == ErrorKind::SearchOutcomeUnknown => {
            println!(
                "Outcome unknown; the error carries the key: {}",
                error.idempotency_key() == Some(&idempotency_key)
            );
        }
        Err(error) => return Err(error.into()),
    }

    // A deadline cancels a call; it doesn't stop or refund a search, and the key still identifies it.
    let search = client
        .perform_search(terms)
        .idempotency_key(idempotency_key)
        .deadline(std::time::Instant::now() + Duration::from_secs(120))
        .await?;
    let status = search.status.as_ref().map_or("unknown", |s| s.as_str());
    println!("Search {}: {}", search.id, status);
    Ok(())
}
```

To retry in your own loop instead, with `max_retries(0)` and one idempotency key for every attempt, see the
[retry loop example](https://github.com/AlsoAsked/also-asked-rust/blob/v1.0.1/examples/retry_loop.rs).

With the default options, a call usually ends within these times. They count the time to the headers of the last
response, so reading a large body adds time, and so does a `429 Too Many Requests` response that is slow to arrive.
Only `deadline` limits a whole call, or `tokio::time::timeout()` around it.

<!-- contract: rust/blocking -->

| Call | Longest time with the default options |
|---|---|
| `get_account()`, `list_searches()`, `get_search()`, and `delete_search()` | 406 seconds (about 6.8 minutes) |
| `start_search()` | 421 seconds (about 7 minutes) |
| `perform_search()` with one term, to the response | 406 seconds (about 6.8 minutes) |
| `perform_search()` and `wait_for_search()`, the whole call | 1,200 seconds (about 20 minutes) |

<!-- contract:end -->

A large response body can take longer to read. `request_timeout` limits each attempt, the body included, and the SDK
ends a read that gets no bytes for 30 seconds. `wait_timeout` limits the whole of `perform_search()` and
`wait_for_search()`, the last read included, except the first check of `wait_for_search()`, and `deadline` limits the
whole of a call. These limits also hold for
the client that you pass with `http_client()`.

## Errors

Each error that the SDK returns is an `alsoasked::Error`. Its `kind()` method returns an `ErrorKind`. Match on the
kinds that you handle differently, then end with a wildcard arm: `ErrorKind` is `#[non_exhaustive]`, so a minor version
can add a kind. The kinds have no hierarchy: an arm for `ErrorKind::ApiConnection` doesn't match
`ErrorKind::ApiTimeout`, and an arm for `ErrorKind::Api` doesn't match `ErrorKind::RateLimit`. `Error` implements
`std::error::Error`, `Send`, and `Sync`, so the `?` operator can turn it into a `Box<dyn std::error::Error>`.

<!-- snippet: rust/catch_errors -->
```rust
use alsoasked::{Client, ErrorKind};

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;

    match client.perform_search(["how to make cold brew"]).await {
        Ok(search) => println!("Search {} is complete", search.id),
        Err(error) => match error.kind() {
            ErrorKind::InsufficientCredits => println!("Out of credits"),
            ErrorKind::RateLimit => {
                let wait = error.retry_after().unwrap_or_default();
                println!("Rate limited; retry after {} seconds", wait.as_secs());
            }
            ErrorKind::Validation => {
                for field_error in error.field_errors() {
                    let field = field_error.field.as_deref().unwrap_or("body");
                    println!("{field}: {}", field_error.message);
                }
            }
            _ => println!(
                "{error} (request ID {})",
                error.request_id().unwrap_or("none")
            ),
        },
    }
    Ok(())
}
```

<!-- contract: rust/errors -->

| Error kind | API error types | Retryable |
|---|---|---|
| `Error` | None | Depends on the kind |
| `ErrorKind::Configuration` | None | No |
| `ErrorKind::InvalidArgument` | None | No |
| `ErrorKind::Api` | Any other error response | Yes for a `5xx` status code other than `525` and `526` |
| `ErrorKind::Authentication` | `missing_api_key`, `api_access_disabled`, `invalid_api_key` | No |
| `ErrorKind::InsufficientPlan` | `insufficient_plan` | No |
| `ErrorKind::InsufficientCredits` | `insufficient_credits` | No |
| `ErrorKind::BadRequest` | `invalid_body` | No |
| `ErrorKind::NotFound` | `not_found` | No |
| `ErrorKind::UnknownEndpoint` | `unknown_endpoint` | No |
| `ErrorKind::MethodNotAllowed` | `method_not_allowed` | No |
| `ErrorKind::Validation` | `validation` | No |
| `ErrorKind::IdempotencyKeyMismatch` | `idempotency_key_mismatch` | No |
| `ErrorKind::RateLimit` | `rate_limit_exceeded` or any `429` response, whatever its type | Yes |
| `ErrorKind::Server` | `internal_server` | Yes |
| `ErrorKind::UnexpectedResponse` | None | No |
| `ErrorKind::ApiConnection` | None | Yes |
| `ErrorKind::ApiTimeout` | None | Yes |
| `ErrorKind::SearchOutcomeUnknown` | None | No |
| `ErrorKind::SearchWaitTimeout` | None | No |
| `ErrorKind::SearchDeleted` | None | No |
| `ErrorKind::WebhookVerification` | None | No |
| `ErrorKind::WebhookMalformedBody` | None | No |
| `ErrorKind::WebhookBodyTooLarge` | None | No |

<!-- contract:end -->

Each error has the `is_retryable()` method. An error from a response has `request_id()` if the response had an
`X-Request-Id` header, and `request_ids()` lists the request ID of each response. Send the request ID to support with a
question about a request. An error response without an error type, for example an HTML page from a proxy, returns
`ErrorKind::Api` with its status code in `status_code()`, or `ErrorKind::RateLimit` for a `429 Too Many Requests`
response. A `3xx` response returns `ErrorKind::UnexpectedResponse`. For a search whose earlier attempt got no response,
a `409 Conflict` response with the error type `idempotency_key_in_progress`, or a `5xx` response other than `525`,
`526`, or the error type `internal_server`, the SDK returns `ErrorKind::SearchOutcomeUnknown` instead of the error of
the last response, unless that response shows that AlsoAsked created no search: the error types `invalid_body`,
`insufficient_credits`, `validation`, and `idempotency_key_mismatch`. For each error type, see [Errors](./errors.md).
The [error handling example](https://github.com/AlsoAsked/also-asked-rust/blob/v1.0.1/examples/handle_errors.rs) has an
arm for each error kind.

The error kinds without an API error type are returned in these cases:

- **`ErrorKind::Configuration`:** the client's setup or a webhook signing key isn't valid, for example a missing API
  key, a base URL that the SDK can't use, or an API key for the other environment. The SDK sends nothing.
- **`ErrorKind::InvalidArgument`:** an argument of a call fails a check before any request, for example an empty list
  of terms. `argument()` names the argument. The SDK sends nothing.
- **`ErrorKind::ApiConnection`:** no response arrived after the retries, or a `2xx` body was cut off.
- **`ErrorKind::ApiTimeout`:** a time limit ended with no response.
- **`ErrorKind::UnexpectedResponse`:** a `3xx` response, or a complete `2xx` body that the SDK can't decode.
- **`ErrorKind::SearchOutcomeUnknown`, `ErrorKind::SearchWaitTimeout`, and `ErrorKind::SearchDeleted`:** see the
  following list and [Wait for a search](#wait-for-a-search).
- **`ErrorKind::WebhookVerification` and `ErrorKind::WebhookMalformedBody`:** see
  [Webhooks in your framework](#webhooks-in-your-framework).
- **`ErrorKind::WebhookBodyTooLarge`:** the Rust SDK never returns it. `verify_webhook()` takes a body that your
  framework already read, so the body limit is the limit of your framework.

These errors need a decision in your code:

- **`ErrorKind::SearchOutcomeUnknown`:** the SDK sent a search, but no response showed whether AlsoAsked created it, so
  the search can exist. Send the same search again before the time in `retry_before()`: pass the `search_inputs()` and
  the `idempotency_key()` of the error to `client.resend()` after `perform_search()`, or to `client.resend_start()`
  after `start_search()`. AlsoAsked then returns the search without a second charge. See
  [Retry a search safely](./retry-a-search-safely.md).
- **`ErrorKind::SearchWaitTimeout`:** the search is still running. Call `wait_for_search()` with the `search_id()` of
  the error. `last_search()` returns the search as the last check got it.
- **`ErrorKind::RateLimit`:** the SDK's retries ended, or the `Retry-After` time is later than `max_retry_wait` allows.
  Wait for the `Duration` that `retry_after()` returns, which is `None` if the response had no `Retry-After` header,
  then send the request again. An error from `iterate_searches()` has the `page()` to continue from. See
  [Rate limits](./rate-limits.md).

## Webhooks in your framework

`alsoasked::verify_webhook()` takes the raw body as `&[u8]`, the headers as an `http::HeaderMap`, and your webhook
signing key. An empty signing key, or one that starts or ends with a space, returns `ErrorKind::Configuration`, so set
the key before your server receives a webhook event. It verifies the signature, refuses a webhook event that is more
than 5 minutes older or newer than the clock of your server, and returns the event with its search. A refused webhook
event returns `ErrorKind::WebhookVerification`, with the cause in `reason()`: answer it with `401 Unauthorized`. A
webhook event with a valid signature but a body that the SDK can't read returns `ErrorKind::WebhookMalformedBody`:
answer it with a `2xx` status code, so AlsoAsked doesn't send it again. A webhook event in the v1 format, for a search
that you performed with API `v1`, returns `ErrorKind::WebhookMalformedBody` too. One signing key signs the events of
both APIs, so compare `event.environment` with the `environment()` of your client, and answer an event of the other API
with a `2xx` status code without using it. Answer each webhook event within 30 seconds, and do the work in a queued job.
See [Verify webhook signatures](./verify-webhook-signatures.md). The example also uses the `http` and `jiff` crates, so
add them with `cargo add http jiff`.

<!-- snippet: rust/verify_webhook -->
```rust
use alsoasked::testing::{SAMPLE_WEBHOOK_BODY, sign_webhook_for_testing};
use alsoasked::{Environment, ErrorKind, verify_webhook};
use jiff::Timestamp;

fn main() -> Result<(), alsoasked::Error> {
    let signing_key = std::env::var("ALSOASKED_WEBHOOK_SIGNING_KEY")
        .expect("set ALSOASKED_WEBHOOK_SIGNING_KEY to your webhook signing key");
    let body = SAMPLE_WEBHOOK_BODY.as_bytes();

    let missing = http::HeaderMap::new();
    match verify_webhook(body, &missing, &signing_key) {
        Ok(_) => {}
        Err(error) if error.kind() == ErrorKind::WebhookVerification => {
            println!(
                "Rejected: {}",
                error.reason().map_or("unknown", |r| r.as_str())
            );
        }
        Err(error) => return Err(error),
    }

    let headers = sign_webhook_for_testing(body, &signing_key, Timestamp::now());
    let event = verify_webhook(body, &headers, &signing_key)?;
    if event.environment != Some(Environment::SANDBOX) {
        println!(
            "Ignored an event from {}",
            event
                .environment
                .as_ref()
                .map_or("another environment", |e| e.as_str())
        );
    }
    println!("Event {} for search {}", event.event_id, event.search.id);
    Ok(())
}
```

The webhook event of a large search is a large request: about 250 MB for 1,000 terms at a depth of 3. A body over the
limit of your framework, or of a proxy in front of your app, never reaches `verify_webhook()`. Raise the limit, or
perform large searches with `.notify_webhooks(false)` and get them with `get_search()`.

| Framework | Raw body | Body limit | Settings |
| --- | --- | --- | --- |
| axum | The `Bytes` extractor, with the `HeaderMap` extractor for the headers | 2,097,152 bytes (2 MB, the default of `DefaultBodyLimit`). A larger body gets `413 Content Too Large`. | `.layer(DefaultBodyLimit::max(1 << 30))` on the router. |
| actix-web | The `web::Bytes` extractor. The example copies the headers of the `HttpRequest` into an `http::HeaderMap`, because actix-web has its own header map. | 262,144 bytes (256 KiB, the default of `web::PayloadConfig`). A larger body gets `413 Content Too Large`. | `.app_data(web::PayloadConfig::new(1 << 30))` on the `App`. |

The SDK repository has a complete handler for
[axum](https://github.com/AlsoAsked/also-asked-rust/tree/v1.0.1/examples/webhooks/axum) 0.8 and
[actix-web](https://github.com/AlsoAsked/also-asked-rust/tree/v1.0.1/examples/webhooks/actix) 4.

## Queue jobs and large searches

A job that performs a search can run more than once, for example when a worker stops. Create the idempotency key when
you create the job, and store it with the job. Each run then returns the same search, and AlsoAsked charges once, if
the run is within 24 hours of the first request and sends the same terms in the same order with the same options. See
[Retry a search safely](./retry-a-search-safely.md). This example runs the jobs on Tokio tasks that read a channel:

<!-- snippet: rust/queue_job -->
```rust
use alsoasked::{Client, IdempotencyKey};
use tokio::sync::mpsc;
use tokio::task::JoinSet;

#[derive(Debug)]
struct SearchJob {
    terms: Vec<String>,
    idempotency_key: IdempotencyKey,
}

async fn run_search(client: Client, job: SearchJob) -> Result<(), alsoasked::Error> {
    let search = client
        .perform_search(job.terms)
        .idempotency_key(job.idempotency_key)
        .await?;
    let status = search.status.as_ref().map_or("unknown", |s| s.as_str());
    println!("Search {}: {}", search.id, status);
    Ok(())
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let client = Client::from_env()?;
    let (sender, receiver) = mpsc::channel::<SearchJob>(8);
    let receiver = std::sync::Arc::new(tokio::sync::Mutex::new(receiver));
    let mut workers = JoinSet::new();
    for _ in 0..2 {
        let client = client.clone();
        let receiver = receiver.clone();
        workers.spawn(async move {
            loop {
                let job = {
                    let mut guard = receiver.lock().await;
                    guard.recv().await
                };
                let Some(job) = job else { break };
                if let Err(error) = run_search(client.clone(), job).await {
                    eprintln!("job failed: {error}");
                }
            }
        });
    }

    // Once, when you create the job. Store the key with the job.
    let term = "When to plant out broad beans?".to_owned();
    let job = SearchJob {
        terms: vec![term],
        idempotency_key: client.new_idempotency_key(),
    };
    sender.send(job).await?;
    drop(sender);
    while workers.join_next().await.is_some() {}
    Ok(())
}
```

In your app, store each job and its key in your queue or your database, so that the key survives a restart of your
program. `key.as_str()` returns the key as text, and `.parse::<IdempotencyKey>()` reads a stored key.

A search with 1,000 terms at a depth of 3 has a body of about 250 MB. The SDK reads the whole response body into memory
before it decodes the body into structs, so the process needs memory for the body and for the decoded search. The
whole body must arrive within `request_timeout`, 130 seconds by default: on a slow network, raise `request_timeout` to
get a large search.

## HTTP client and network

The SDK sends its requests with reqwest. To use a proxy, your own certificate authorities, or other connection
settings, pass your own `reqwest::ClientBuilder` to the `http_client()` method of the client builder. The SDK builds
the client from it, and still sets the URL, the headers, and the timeouts of each request. `alsoasked::reqwest` is the
version of reqwest that the SDK uses, so import it from there, as the examples do, and you don't need to add reqwest to
your own `Cargo.toml`.

<!-- snippet: rust/custom_http_client -->
```rust
use alsoasked::{Client, reqwest};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let api_key = std::env::var("ALSOASKED_API_KEY")?;
    let mut builder = Client::builder(&api_key).http_client(reqwest::Client::builder());
    if let Ok(base_url) = std::env::var("ALSOASKED_BASE_URL")
        && !base_url.is_empty()
    {
        builder = builder.base_url(&base_url);
    }
    let client = builder.build()?;
    let account = client.get_account().await?;
    println!("Credits: {}", account.credits);
    Ok(())
}
```

- **Redirects:** the SDK never follows a redirect, also with your own `reqwest::ClientBuilder`, so a redirect can't send
  your API key to another host. A `3xx` response returns `ErrorKind::UnexpectedResponse`, with the `Location` header in
  `location()`.
- **Proxies:** reqwest reads the `HTTPS_PROXY`, `HTTP_PROXY`, `ALL_PROXY`, and `NO_PROXY` environment variables, and
  the proxy settings of the system on macOS and Windows. A proxy that you add with the `proxy()` method of your
  `reqwest::ClientBuilder` replaces them.
- **Certificate authorities:** with the `rustls` feature, reqwest checks certificates with the certificate store of
  your operating system. With the `native-tls` feature, the TLS library of your operating system checks them. To
  trust another certificate authority, pass a `reqwest::ClientBuilder` with `tls_certs_merge()`.
- **Compression:** reqwest sends the `Accept-Encoding: gzip` header and decompresses the response. A response in another
  encoding returns `ErrorKind::UnexpectedResponse`. See [Compression](./overview.md#compression).
- **Request size:** the API refuses a request body larger than 8 MB with `413 Content Too Large`, which returns
  `ErrorKind::Api`. See [Responses in other formats](./errors.md#responses-in-other-formats).
- **Logging:** the SDK doesn't log. With the `tracing` feature, it sends a `DEBUG` event with the target `alsoasked`
  for each request attempt, retry, and response, with the method, the path, the attempt, the timeout, and the status
  code. The events never contain the API key, the webhook signing key, the bodies, or the headers. The SDK ignores a
  subscriber that panics. The errors of the SDK never contain the API key or the webhook signing key, and the `Debug`
  form of the account leaves out the name and the email address.

## Runtimes and deployment

Each call of the client needs a Tokio runtime with the time driver. `#[tokio::main]` starts one. A call panics outside a
Tokio runtime, or in a runtime built without the time driver, so another async runtime can't run the calls. The SDK has
no blocking client: in synchronous code, run each call with the `block_on()` method of a Tokio runtime.
`verify_webhook()` and `new_idempotency_key()` aren't `async`, and don't need a runtime.

In a serverless function, such as AWS Lambda, don't wait for a search: start it, answer, and get the result from a
webhook event. Set `max_retry_wait(Duration::ZERO)`, so that the function doesn't sleep through a rate limit wait, and
set `deadline` on each call:

<!-- snippet: rust/serverless -->
```rust
use std::time::Duration;

use alsoasked::{Client, IdempotencyKey};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let api_key = std::env::var("ALSOASKED_API_KEY")?;
    let mut builder = Client::builder(&api_key);
    if let Ok(base_url) = std::env::var("ALSOASKED_BASE_URL")
        && !base_url.is_empty()
    {
        builder = builder.base_url(&base_url);
    }
    // A serverless handler has a short budget: never wait out a long Retry-After.
    let client = builder.max_retry_wait(Duration::ZERO).build()?;
    let key = "serverless-example-request-1".parse::<IdempotencyKey>()?;
    let started = client
        .start_search(["When to plant out broad beans?"])
        .idempotency_key(key.clone())
        .deadline(std::time::Instant::now() + Duration::from_secs(20))
        .await?;
    // The handler queues started.id with the key; the webhook then delivers the result.
    println!("202 {} {}", key.as_str(), started.id);
    Ok(())
}
```

The example parses a fixed idempotency key with `.parse::<IdempotencyKey>()`. In your function, take an idempotency key
from the caller, so that a caller that sends the request again after a timeout doesn't start a second search. When
the call ends with `ErrorKind::SearchOutcomeUnknown`, answer with a status code that asks the caller to send the same
request again, such as `503 Service Unavailable`.

## Testing

Test with a sandbox API key and `.environment(Environment::SANDBOX)`. To test without a network, serve the responses
from a local HTTP server, for example with the `wiremock` crate, and pass its address as `base_url`, over HTTP to a
loopback address. Your own `reqwest::ClientBuilder` changes the connection settings, not the responses. To test your
webhook handler, the `alsoasked::testing` module has `SAMPLE_WEBHOOK_BODY`, a sample webhook body, and
`sign_webhook_for_testing()`, which signs a body as AlsoAsked does. It takes the time of the signature as a
`jiff::Timestamp`, so a test that calls it needs the `jiff` crate, and a test that builds headers needs the `http`
crate. A time more than 300 seconds in the past makes a stale webhook event:

<!-- snippet: rust/testing -->
```rust
use std::io::{Read, Write};
use std::net::TcpListener;

use alsoasked::testing::{SAMPLE_WEBHOOK_BODY, sign_webhook_for_testing};
use alsoasked::{Client, ErrorKind, reqwest, verify_webhook};
use jiff::Timestamp;

const ACCOUNT_BODY: &str = r#"{"id":"6G8QgoK9ar0E1pB7Rl0LN5mxljdAvBWb","name":"Example","email":"example@example.com","plan_type":"pro","credits":110,"web_credits":100,"api_credits":10,"credits_reset_at":"2023-02-01T00:00:00+00:00","registered_at":"2023-01-01T00:00:00+00:00"}"#;

fn serve_account() -> std::io::Result<String> {
    let listener = TcpListener::bind("127.0.0.1:0")?;
    let address = listener.local_addr()?;
    std::thread::spawn(move || {
        if let Ok((mut stream, _)) = listener.accept() {
            let mut request = [0_u8; 4096];
            drop(stream.read(&mut request));
            let headers = format!(
                "HTTP/1.1 200 OK\r\nContent-Type: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                ACCOUNT_BODY.len()
            );
            drop(stream.write_all(headers.as_bytes()));
            drop(stream.write_all(ACCOUNT_BODY.as_bytes()));
            drop(stream.flush());
        }
    });
    Ok(format!("http://{address}/v1.1"))
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let base_url = serve_account()?;
    let client = Client::builder("aa-sandbox-0000000000000000")
        .base_url(&base_url)
        .http_client(reqwest::Client::builder())
        .build()?;
    println!("Credits: {}", client.get_account().await?.credits);

    let signing_key = "0".repeat(96);
    let body = SAMPLE_WEBHOOK_BODY.as_bytes();
    let tampered = [body, b" "].concat();
    let now = Timestamp::now();
    let stale = Timestamp::now() - jiff::Span::new().seconds(301);

    for (label, sent, at) in [
        ("valid", body.to_vec(), now),
        ("tampered", tampered, now),
        ("stale", body.to_vec(), stale),
    ] {
        let headers = sign_webhook_for_testing(body, &signing_key, at);
        match verify_webhook(&sent, &headers, &signing_key) {
            Ok(event) => println!(
                "{label}: {} from {}",
                event.event_id,
                event.environment.as_ref().map_or("unknown", |e| e.as_str())
            ),
            Err(error) if error.kind() == ErrorKind::WebhookVerification => {
                println!("{label}: WebhookVerificationError");
            }
            Err(error) => return Err(error.into()),
        }
    }
    // The other environment's event is authentic but not for this handler.
    let other = sign_webhook_for_testing(body, &signing_key, now);
    if let Ok(event) = verify_webhook(body, &other, &signing_key)
        && event.environment != Some(alsoasked::Environment::SANDBOX)
    {
        println!("other environment: ignored");
    }
    Ok(())
}
```

The [Sandbox API](./sandbox.md) has test terms that return a server error and a rate limit error. The `[rate_limit]`
test term returns a `Retry-After` time 10 seconds later, so the SDK retries 2 times before it returns
`ErrorKind::RateLimit`. To get the error at once, call `max_retries(0)` on the builder.

## Versions and support

The SDK follows semantic versioning, from version 1.0.0, and version 1 calls version v1.1 of the AlsoAsked API. The SDK
needs Rust 1.88 or later. Only a minor version raises the minimum Rust version, and never to a Rust version that is less
than 6 months old. A minor version can add a field to a struct and a kind to `ErrorKind`, because they're
`#[non_exhaustive]`. The status and environment types, such as `SearchStatus`, keep a value that the SDK doesn't know,
so match them with a wildcard arm too. Only the current major version gets fixes. To check a release, compare the
SHA-256 checksum of the `.crate` file with the checksum that crates.io lists.

- [Source code](https://github.com/AlsoAsked/also-asked-rust)
- [Examples](https://github.com/AlsoAsked/also-asked-rust/tree/main/examples)
- [Changelog](https://github.com/AlsoAsked/also-asked-rust/blob/main/CHANGELOG.md)
- [Security policy](https://github.com/AlsoAsked/also-asked-rust/blob/main/SECURITY.md)

## Related

- [Official SDKs](./sdks.md)
- [Quickstart](./quickstart.md)
- [Errors](./errors.md)
- [Verify webhook signatures](./verify-webhook-signatures.md)
