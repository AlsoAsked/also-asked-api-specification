---
title: Rate limits
description: Find how the AlsoAsked API counts your requests, which rate limit headers it returns, and what the AlsoAsked SDKs and your code do with a 429 response.
type: reference
---

# Rate limits

The AlsoAsked API limits the number of requests that you can send in a period of time: each API key and each IP
address can send a maximum of 200 requests in 5 minutes. This page lists how the API counts your requests, the rate
limit headers in each response, and the response that the API returns when you reach the rate limit.

## How the API counts requests

Each API key and each IP address can send a maximum of 200 requests in 5 minutes. The rate limit applies to the live
API and the sandbox API. AlsoAsked checks the rate limit before AlsoAsked processes the request.

The rate limit counts your requests by API key and by IP address, separately. Each API key has its own count, and each
IP address has its own count. AlsoAsked refuses a request with the status code `429 Too Many Requests` if the count for
the API key or the count for the IP address has reached the limit. AlsoAsked counts an IPv6 address by its /64 network,
so all IPv6 addresses in one /64 network share one count.

- Each IP address has one count for the live API and the sandbox API together. A request to the sandbox API takes one
  of the requests that you could send to the live API from the same IP address.
- Every request counts, except a request that the rate limit refuses with `429 Too Many Requests`. A request that gets
  another error also counts, for example `401 Unauthorized` for a missing API key or `403 Forbidden` for an API key
  that isn't valid. The `429 Too Many Requests` response of the `[rate_limit]` test term of the sandbox API also
  counts, because the sandbox API sends it after the rate limit has counted the request.
- Each request to check a search counts, for example a `GET /v1.1/search/{searchId}` request that you send until the
  search is complete. To check fewer times, wait for [webhook events](./webhooks.md) instead.
- AlsoAsked counts by the value of the `X-Api-Key` header, even if the value isn't a valid API key. A request without
  the `X-Api-Key` header, or with an empty `X-Api-Key` header, counts only for its IP address.

The rate limit uses a sliding window of 5 minutes. AlsoAsked counts the requests that you sent in the last 5 minutes,
measured back from now. When a request is older than 5 minutes, the request stops counting. The `X-RateLimit-Limit`
header in each response from the AlsoAsked API also shows the limit.

## Rate limit headers

Every response from the live API and the sandbox API has these rate limit headers, with the 2 exceptions after the
table:

| Name | Type | Description |
| --- | --- | --- |
| `X-RateLimit-Limit` | integer | The maximum number of requests that you can send in the window of the rate limit. |
| `X-RateLimit-Remaining` | integer | The number of requests that you can still send now. It's the lower of the remaining requests for your API key and for your IP address. |
| `X-RateLimit-Reset` | integer | The current time plus the 5 minutes of the window, in Unix time (seconds since 1970-01-01T00:00:00+00:00). A request that you send now stops counting at this time. |

These responses don't have the rate limit headers:

- A `500 Internal Server Error` response when the check of the rate limit itself fails.
- A `413 Content Too Large` response for a request body larger than 8 MB.

## Response when you reach the rate limit

When you reach the rate limit, the AlsoAsked API returns the status code `429 Too Many Requests` with the `Retry-After`
header and this body:

```json
{
  "status": "rate_limit_exceeded",
  "message": "The rate limit has been exceeded. Wait until the time in the Retry-After header, then send the request again."
}
```

In your code, use the `status` field of the response body, not the `message` field. The `message` field is text for
people, and AlsoAsked can change the `message` field. To find your rate limit, read the `X-RateLimit-Limit` header.

## `Retry-After` header

The `Retry-After` header in a `429 Too Many Requests` response from the AlsoAsked API gives the time when you can
send requests again. This is the time when the oldest request in the count that reached the limit stops counting. If
both the count of your API key and the count of your IP address reached the limit, the later of the 2 times applies.
The value of the `Retry-After` header is an HTTP date in the RFC 1123 format, in Greenwich Mean Time (GMT), for example
`Thu, 26 Nov 2026 12:00:30 GMT`.

## What to do when you get a 429 response

When the AlsoAsked API returns the status code `429 Too Many Requests`:

1. Read the time in the `Retry-After` header of the response.
2. Wait until that time before you send the next request.

Don't send the request again immediately.

The SDKs do this for you. When the wait in the `Retry-After` header is 60 seconds or less, the SDK waits until that
time and sends the request again, up to its retry limit. When the wait is longer, the SDK raises its rate limit error,
which has the wait in its retry after field: `RateLimitError` in Python and TypeScript, `RateLimitException` in PHP
and .NET, an error of the kind `ErrorKind::RateLimit` in Rust, and in Go an `*APIError` that matches `ErrRateLimit`.
If a wait timeout or a deadline ends during the wait, the SDK raises its timeout error instead. A TypeScript `signal`
or a .NET `CancellationToken` that stops the wait ends the call with its own reason or `OperationCanceledException`.
The longest wait and the retry limit are client options, and you can also set them for one call. Each check of a
search that an SDK waits for is a request too, and counts toward your rate limit.

### Handle the rate limit with the Python SDK

The `alsoasked` package's `max_retry_wait` option sets the longest wait. See
[Python SDK](./sdk-python.md#retries-timeouts-and-deadlines).

<!-- snippet: python/rate_limits -->
```python
"""Let the client wait out a short 429, then read the budget from the response headers."""

import alsoasked
from alsoasked import AlsoAskedClient

with AlsoAskedClient.from_env(max_retry_wait=60) as client:
    try:
        account = client.get_account()
    except alsoasked.RateLimitError as error:
        print(f"Rate limited; retry after {error.retry_after} seconds")
        raise
    if account.meta.rate_limit is not None:
        rate = account.meta.rate_limit
        print(f"{rate.remaining} of {rate.limit} requests left")
    print(f"Credits: {account.credits}")
```

### Handle the rate limit with the TypeScript SDK

The `alsoasked` package's `maxRetryWait` option sets the longest wait. See
[TypeScript SDK](./sdk-typescript.md#retries-timeouts-and-deadlines).

<!-- snippet: typescript/rate_limits -->
```ts
import { AlsoAskedClient, RateLimitError } from 'alsoasked';

// `maxRetryWait` is the longest 429 `Retry-After` the client sleeps for; 0 turns the wait off.
const client = AlsoAskedClient.fromEnv({ maxRetryWait: 60_000 });

try {
  const account = await client.getAccount();
  const { rateLimit } = account.meta;
  if (rateLimit !== undefined) {
    console.log(`${rateLimit.remaining} of ${rateLimit.limit} requests left`);
  }
  console.log(`Credits: ${account.credits}`);
} catch (error) {
  if (error instanceof RateLimitError) {
    console.log(`Rate limited; retry after ${(error.retryAfter ?? 0) / 1000} seconds`);
  }
  throw error;
}
```

### Handle the rate limit with the PHP SDK

The `alsoasked/also-asked-php` package's `maxRetryWait` option sets the longest wait. See
[PHP SDK](./sdk-php.md#retries-timeouts-and-deadlines).

<!-- snippet: php/rate_limits -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\RateLimitException;

// The client waits out a 429 that asks for 60 seconds or less, then reads the budget from the response headers.
$client = AlsoAskedClient::fromEnv(maxRetryWait: 60);

try {
    $account = $client->getAccount();
} catch (RateLimitException $e) {
    echo "Rate limited; retry after {$e->retryAfter} seconds\n";

    throw $e;
}

if ($account->meta->rateLimit !== null) {
    $rate = $account->meta->rateLimit;
    echo "{$rate->remaining} of {$rate->limit} requests left\n";
}
echo "Credits: {$account->credits}\n";
```

### Handle the rate limit with the .NET SDK

The `AlsoAsked` package's `MaxRetryWait` option sets the longest wait. See
[.NET SDK](./sdk-dotnet.md#retries-timeouts-and-deadlines).

<!-- snippet: dotnet/rate_limits -->
```csharp
using AlsoAsked;

// MaxRetryWait is the longest 429 Retry-After the client sleeps through; zero turns the wait off.
var client = AlsoAskedClient.FromEnvironmentVariables(
    new AlsoAskedClientOptions { MaxRetryWait = TimeSpan.FromSeconds(60) }
);

try
{
    var account = await client.GetAccountAsync();
    if (account.Meta.RateLimit is { } rateLimit)
    {
        Console.WriteLine($"{rateLimit.Remaining} of {rateLimit.Limit} requests left");
    }
    Console.WriteLine($"Credits: {account.Credits}");
}
catch (RateLimitException e)
{
    // Longer than MaxRetryWait: wait it out yourself, or pace the next call from Meta.RateLimit.
    Console.WriteLine($"Rate limited; retry after {e.RetryAfter?.TotalSeconds} seconds");
    throw;
}
```

### Handle the rate limit with the Rust SDK

The `alsoasked` crate's `max_retry_wait` method of the client builder sets the longest wait. See
[Rust SDK](./sdk-rust.md#retries-timeouts-and-deadlines).

<!-- snippet: rust/rate_limits -->
```rust
use std::time::Duration;

use alsoasked::{Client, ErrorKind};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let api_key = std::env::var("ALSOASKED_API_KEY")?;
    let mut builder = Client::builder(&api_key);
    if let Ok(base_url) = std::env::var("ALSOASKED_BASE_URL")
        && !base_url.is_empty()
    {
        builder = builder.base_url(&base_url);
    }
    // max_retry_wait is the longest Retry-After the client sleeps for; 0 turns the wait off.
    let client = builder.max_retry_wait(Duration::from_secs(60)).build()?;

    match client.get_account().await {
        Ok(account) => {
            if let Some(rate_limit) = &account.meta.rate_limit {
                println!(
                    "{} of {} requests left",
                    rate_limit.remaining, rate_limit.limit
                );
            }
            println!("Credits: {}", account.credits);
        }
        Err(error) if error.kind() == ErrorKind::RateLimit => {
            println!(
                "Rate limited; retry after {} seconds",
                error.retry_after().unwrap_or_default().as_secs()
            );
            return Err(error.into());
        }
        Err(error) => return Err(error.into()),
    }
    Ok(())
}
```

### Handle the rate limit with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `WithMaxRetryWait` option sets the longest wait. See
[Go SDK](./sdk-go.md#retries-timeouts-and-deadlines).

<!-- snippet: go/rate_limits -->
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
	// WithMaxRetryWait is the longest Retry-After the client sleeps through (60 seconds by default); a longer usable
	// one, or any usable one with 0, returns the rate limit error at once. A 429 with no usable Retry-After still
	// retries with backoff.
	client, err := alsoasked.NewClientFromEnv(alsoasked.WithMaxRetryWait(60 * time.Second))
	if err != nil {
		log.Fatal(err)
	}
	account, err := client.GetAccount(context.Background())
	if err != nil {
		if apiErr, ok := errors.AsType[*alsoasked.APIError](err); ok && errors.Is(err, alsoasked.ErrRateLimit) && apiErr.RetryAfter != nil {
			fmt.Println("Rate limited; retry after", *apiErr.RetryAfter)
		}
		log.Fatal(err)
	}
	if meta := account.Meta; meta != nil && meta.RateLimit != nil {
		fmt.Printf("%d of %d requests left\n", meta.RateLimit.Remaining, meta.RateLimit.Limit)
		if meta.RateLimit.Remaining == 0 {
			// ResetAt is the end of the window: pace a long run by waiting for it.
			time.Sleep(time.Until(meta.RateLimit.ResetAt))
		}
	}
	fmt.Println("Credits:", account.Credits)
}
```

### Handle the rate limit with HTTP

The following request gets your account from the live API:

```bash
curl --include --request GET 'https://alsoaskedapi.com/v1.1/account' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

If you reached the rate limit, the response has the status code `429 Too Many Requests`, a `Retry-After` header, the
rate limit headers, and the error body:

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
Retry-After: Thu, 26 Nov 2026 12:00:30 GMT
X-RateLimit-Limit: 200
X-RateLimit-Remaining: 0
X-RateLimit-Reset: 1795694700

{
  "status": "rate_limit_exceeded",
  "message": "The rate limit has been exceeded. Wait until the time in the Retry-After header, then send the request again."
}
```

To test how your code handles a `429 Too Many Requests` response, use the `[rate_limit]` test term of the sandbox API.
See [Sandbox API](./sandbox.md#test-terms).

## Related

- [Errors](./errors.md)
- [Authenticate requests](./authentication.md)
- [Sandbox API](./sandbox.md)
- [Search many terms](./bulk-searches.md)
- [OpenAPI specification](../openapi/openapi.yaml)
