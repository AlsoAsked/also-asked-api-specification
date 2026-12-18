---
title: Search many terms
description: Perform searches for hundreds or thousands of terms reliably with an AlsoAsked SDK or HTTP, and collect the result of every term.
type: task
---

# Search many terms

This page explains how to search a large list of terms with the AlsoAsked API, for example 5,000 terms, and how to
collect the result of every term without losing searches or paying twice. Read it before you build an integration
that runs without a person watching it.

## Before you start

- You need a live API key and a Pro plan. See [Authenticate requests](./authentication.md).
- You need enough credits for all the terms. See [Credits](./credits.md).
- You need a webhook endpoint that receives the `search_succeeded` and `search_failed` webhook events, or a plan to
  check each search with `GET /v1.1/search/{searchId}`. See [Webhooks](./webhooks.md).
- Test the whole flow on the sandbox API first. See [Test the flow on the sandbox
  API](#test-the-flow-on-the-sandbox-api).

## Steps

1. **Clean the list of terms.** Remove terms that are the same, and remove blank terms. Terms are case-sensitive, so
   `Coffee` and `coffee` are 2 terms that each cost credits. One term that isn't valid makes the API reject the whole
   search, so check each term before you send it: 1 to 4,127 characters, and some text other than whitespace, double
   quotes, and invisible characters, such as a zero-width space. Remove the whitespace and the invisible characters at
   the start and at the end of each term too: AlsoAsked does this, and the `term` field of each query has the term
   without them. See [Terms](./perform-a-search.md#terms).
2. **Split the list into searches of up to 1,000 terms.** One `POST /v1.1/search` request can have 1 to 1,000 terms.
   Don't send each term as its own search: at the rate limit of 200 requests in 5 minutes, 5,000 searches with 1 term
   each take more than 2 hours to send. See [Rate limits](./rate-limits.md).

   Choose the size of each search from the size of the results that your code can receive. The results of a search
   with 1,000 terms are about 70 MB at a depth of `2` and about 250 MB at a depth of `3`, both in the body of the
   webhook event and in the response body of the `GET /v1.1/search/{searchId}` endpoint. If your server can't accept a
   request body of that size, use fewer terms in each search, for example 100 terms, which is about 7 MB at a depth of
   `2` and about 25 MB at a depth of `3`.
3. **Check your credits.** Send a request to the `GET /v1.1/account` endpoint. AlsoAsked pays for each term with one
   kind of credit, plan credits first, so a few plan credits can be left that can't pay for a whole term. Make sure that
   the `credits` field is at least the cost of the search plus the cost of one term. Terms with stored results cost
   nothing and don't count. If your account doesn't have enough credits for the whole search, the API rejects the
   search with `402 Payment Required` and the error type `insufficient_credits`, and searches for none of its terms.
   See [Plan credits and pay-as-you-go credits](./credits.md#plan-credits-and-pay-as-you-go-credits).
4. **Perform each search as an asynchronous search.** Set the `async` field to `true` and the `notify_webhooks` field
   to `true`. Leave the `fresh` field as `false`, so that terms with stored results cost no credits. With an SDK, call
   its start method, which always performs an asynchronous search: `start_search` in Python and Rust, `startSearch` in
   TypeScript and PHP, `StartSearchAsync` in .NET, and `StartSearch` in Go.

   The response body is the search object, usually with a status that isn't complete and `null` in the `queries`
   field. For an example, see
   [What an asynchronous search returns](./searches.md#what-an-asynchronous-search-returns).

5. **Save the ID of each search immediately.** Store the `id` field of the response with the terms of the search, before
   you send the next request. Send a new `Idempotency-Key` header with each search, so you can send a request that
   gets no response again with the same idempotency key. See [Retry a search safely](./retry-a-search-safely.md).
   Without the `Idempotency-Key` header, don't send the request again until you check your search history. See
   [Find a search after a lost response](./search-history.md#find-a-search-after-a-lost-response).
6. **Wait for each search to complete.** A search is complete when its `status` field is `success`, `no_results`, or
   `error`. A search typically completes in seconds. In the worst case, a term that isn't complete 15 minutes after you
   perform the search fails with the status `error` 16 to 17 minutes after you perform the search. If many terms fail
   with the status `error`, perform smaller searches. See [How long a search can
   take](./how-a-search-runs.md#how-long-a-search-can-take).

   Use one of these ways to know when a search is complete:
   - **Webhook events (recommended):** your webhook endpoint receives the `search_succeeded` or the `search_failed`
     webhook event. The `queries` field of the body has the status of each term, and the results of the terms that
     succeeded. Then you don't need to send requests to check the search.
   - **Repeated requests:** send a request to the `GET /v1.1/search/{searchId}` endpoint for each search that isn't
     complete, for example every 60 seconds. Stop when the search is complete. The AlsoAsked SDKs wait 5, 10, 20,
     and 40 seconds between the first checks, then check every 60 seconds. If you check yourself, every 60 seconds is
     a safe default. Every check counts toward your [rate limit](./rate-limits.md).
7. **Read the result of each term.** When the search is complete, the `queries` field has one query for each unique
   term. Read the `status` field of each query:
   - `success`: the `results` field has the results.
   - `no_results`: the term has no results on Google. AlsoAsked refunded the credits of the term.
   - `error`: the term failed. AlsoAsked refunded the credits of the term. To try the term again, put it in a later
     search. Some terms fail every time, so try each term again only a few times, for example 2 times.

### Search many terms with the Python SDK

The `alsoasked` package's `start_search` method starts each search, and its `wait_for_search` method checks the search
until it's complete. This example sends 1,000 terms in searches of 100 terms, and waits for each with checks instead of
webhook events. If the SDK can't tell whether AlsoAsked created a batch, the example starts the same batch once more
with the `idempotency_key` of the error. It keeps the ID of a batch that is still running when the wait ends, so that
you can get it later, and it stops at a rate limit that's longer than the SDK waits. See [Python
SDK](./sdk-python.md#queue-jobs-and-large-searches).

<!-- snippet: python/bulk_search -->
```python
"""Perform about 1,000 terms in batches, and stop at a rate limit longer than the SDK waits out."""

import alsoasked
from alsoasked import AlsoAskedClient, Search


def start_batch(client: AlsoAskedClient, batch: list[str]) -> Search:
    """Start one batch; after an unknown outcome, send it once more with the same key, so it can't start twice."""
    try:
        return client.start_search(batch, notify_webhooks=False)
    except alsoasked.SearchOutcomeUnknownError as error:
        return client.start_search(
            batch, notify_webhooks=False, idempotency_key=error.idempotency_key
        )


terms = [f"how to grow broad beans {number}" for number in range(1000)]
batch_size = 100
still_running: list[str] = []
with AlsoAskedClient.from_env() as client:
    for start in range(0, len(terms), batch_size):
        number = start // batch_size
        try:
            started = start_batch(client, terms[start : start + batch_size])
        except alsoasked.RateLimitError as error:
            print(
                f"Rate limited at batch {number}; start again from it after {error.retry_after} seconds"
            )
            break
        try:
            search = client.wait_for_search(started.id)
        except alsoasked.SearchWaitTimeoutError:
            # The batch is still running: keep its ID, and get it later with get_search().
            still_running.append(started.id)
            continue
        print(f"Batch {number}: {search.id} {search.status}")
        if search.meta is not None and search.meta.rate_limit is not None:
            print(f"  {search.meta.rate_limit.remaining} requests left")
if still_running:
    print(f"Still running: {', '.join(still_running)}")
```

### Search many terms with the TypeScript SDK

The `alsoasked` package's `startSearch` method starts each search, and its `waitForSearch` method checks the search
until it's complete. This example sends 1,000 terms in searches of 100 terms, and waits for each with checks instead of
webhook events. If the SDK can't tell whether AlsoAsked created a batch, the example starts the same batch once more
with the `idempotencyKey` of the error. It keeps the ID of a batch that is still running when the wait ends, so that you
can get it later, and it stops at a rate limit that's longer than the SDK waits. See [TypeScript
SDK](./sdk-typescript.md#queue-jobs-and-large-searches).

<!-- snippet: typescript/bulk_search -->
```ts
import {
  AlsoAskedClient,
  RateLimitError,
  type Search,
  SearchOutcomeUnknownError,
  SearchWaitTimeoutError,
} from 'alsoasked';

const client = AlsoAskedClient.fromEnv();

/** Starts one batch; after an unknown outcome, sends it once more with the same key, so it can't start twice. */
async function startBatch(batch: string[]): Promise<Search> {
  try {
    // `notifyWebhooks: false` keeps webhook bodies of this size off your endpoint; poll instead.
    return await client.startSearch(batch, { notifyWebhooks: false });
  } catch (error) {
    if (error instanceof SearchOutcomeUnknownError) {
      return await client.startSearch(batch, {
        notifyWebhooks: false,
        idempotencyKey: error.idempotencyKey,
      });
    }
    throw error;
  }
}

const terms = Array.from({ length: 1000 }, (_, number) => `how to grow broad beans ${number}`);
const batchSize = 100;
const stillRunning: string[] = [];

for (let start = 0; start < terms.length; start += batchSize) {
  const number = start / batchSize;
  let started: Search;
  try {
    started = await startBatch(terms.slice(start, start + batchSize));
  } catch (error) {
    if (error instanceof RateLimitError) {
      const seconds = (error.retryAfter ?? 0) / 1000;
      console.log(`Rate limited at batch ${number}; start again from it after ${seconds} seconds`);
      break;
    }
    throw error;
  }
  try {
    const search = await client.waitForSearch(started.id);
    console.log(`Batch ${number}: ${search.id} ${search.status}`);
    if (search.meta?.rateLimit !== undefined) {
      console.log(`  ${search.meta.rateLimit.remaining} requests left`);
    }
  } catch (error) {
    if (error instanceof SearchWaitTimeoutError) {
      // The batch is still running: keep its ID, and get it later with getSearch().
      stillRunning.push(started.id);
      continue;
    }
    throw error;
  }
}
if (stillRunning.length > 0) {
  console.log(`Still running: ${stillRunning.join(', ')}`);
}
```

### Search many terms with the PHP SDK

The `alsoasked/also-asked-php` package's `startSearch` method starts each search, and its `waitForSearch` method checks
the search until it's complete. This example sends 1,000 terms in searches of 100 terms, and waits for each with checks
instead of webhook events. If the SDK can't tell whether AlsoAsked created a batch, the example starts the same batch
once more with the `idempotencyKey` of the error. It keeps the ID of a batch that is still running when the wait ends,
so that you can get it later, and it stops at a rate limit that's longer than the SDK waits. See [PHP
SDK](./sdk-php.md#queue-jobs-and-large-searches).

<!-- snippet: php/bulk_search -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\AlsoAskedException;
use AlsoAsked\Api\Exception\RateLimitException;
use AlsoAsked\Api\Exception\SearchOutcomeUnknownException;
use AlsoAsked\Api\Exception\SearchWaitTimeoutException;
use AlsoAsked\Api\Model\Search;
use AlsoAsked\Api\SearchOptions;

/**
 * Starts one batch; after an unknown outcome, sends it once more with the same key, so it can't start twice.
 *
 * @param list<string> $batch
 *
 * @throws AlsoAskedException
 */
function startBatch(AlsoAskedClient $client, array $batch): Search
{
    try {
        return $client->startSearch($batch, new SearchOptions(notifyWebhooks: false));
    } catch (SearchOutcomeUnknownException $e) {
        return $client->startSearch($batch, new SearchOptions(notifyWebhooks: false, idempotencyKey: $e->idempotencyKey));
    }
}

$terms = array_map(static fn (int $number): string => "how to grow broad beans {$number}", range(0, 999));

// About 1,000 terms in batches of 100; stop at a rate limit longer than the SDK waits out.
$client = AlsoAskedClient::fromEnv();
$stillRunning = [];

foreach (array_chunk($terms, 100) as $index => $batch) {
    try {
        $started = startBatch($client, $batch);
    } catch (RateLimitException $e) {
        echo "Rate limited at batch {$index}; start again from it after {$e->retryAfter} seconds\n";

        break;
    }

    try {
        $completed = $client->waitForSearch($started->id);
    } catch (SearchWaitTimeoutException) {
        // The batch is still running: keep its ID, and get it later with getSearch().
        $stillRunning[] = $started->id;

        continue;
    }
    echo "Batch {$index}: {$completed->id} {$completed->status?->value}\n";
    if ($completed->meta?->rateLimit !== null) {
        echo "  {$completed->meta->rateLimit->remaining} requests left\n";
    }
}
if ($stillRunning !== []) {
    echo 'Still running: '.implode(', ', $stillRunning)."\n";
}
```

### Search many terms with the .NET SDK

The `AlsoAsked` package's `StartSearchAsync` method starts each search, and its `WaitForSearchAsync` method checks the
search until it's complete. This example sends 1,000 terms in searches of 100 terms, waits for each with checks instead
of webhook events, waits for the reset of the rate limit when no requests are left, and stops at a rate limit that's
longer than the SDK waits. See [.NET SDK](./sdk-dotnet.md#queue-jobs-and-large-searches). The example stops at the
first other error. A search of 100 terms can take longer than the 20 minutes that `WaitForSearchAsync()` waits by
default: the example then keeps the ID of the search, so you can get the search later with `GetSearchAsync()`. If the
SDK throws `SearchOutcomeUnknownException`, the example starts the same batch again with the `IdempotencyKey` and the
`SearchInputs` of the exception.

<!-- snippet: dotnet/bulk_search -->
```csharp
using AlsoAsked;

var terms = Enumerable
    .Range(0, 1000)
    .Select(number => $"how to grow broad beans {number}")
    .ToList();
const int batchSize = 100;
var client = AlsoAskedClient.FromEnvironmentVariables();
var stillRunning = new List<string>();

for (var start = 0; start < terms.Count; start += batchSize)
{
    var number = start / batchSize;
    Search started;
    try
    {
        started = await StartBatchAsync(client, terms.GetRange(start, batchSize));
    }
    catch (RateLimitException e)
    {
        Console.WriteLine(
            $"Rate limited at batch {number}; start again from it after {e.RetryAfter?.TotalSeconds} seconds"
        );
        break;
    }

    Search search;
    try
    {
        search = await client.WaitForSearchAsync(started.Id);
    }
    catch (SearchWaitTimeoutException)
    {
        // The batch is still running: keep its ID, and get it later with GetSearchAsync.
        stillRunning.Add(started.Id);
        continue;
    }
    Console.WriteLine($"Batch {number}: {search.Id} {search.Status}");
    if (search.Meta?.RateLimit is { } rateLimit)
    {
        Console.WriteLine($"  {rateLimit.Remaining} requests left");
        if (rateLimit.Remaining == 0)
        {
            // Pace the next batch to the window's reset, which may already have passed.
            var untilReset = rateLimit.ResetAt - DateTimeOffset.UtcNow;
            await Task.Delay(untilReset > TimeSpan.Zero ? untilReset : TimeSpan.Zero);
        }
    }
}
if (stillRunning.Count > 0)
{
    Console.WriteLine($"Still running: {string.Join(", ", stillRunning)}");
}

// Start one batch; after an unknown outcome, send it once more with the same key, so it can't start twice.
static async Task<Search> StartBatchAsync(AlsoAskedClient client, List<string> batch)
{
    try
    {
        // NotifyWebhooks = false keeps webhook bodies of this size off your endpoint; poll instead.
        return await client.StartSearchAsync(batch, new SearchOptions { NotifyWebhooks = false });
    }
    catch (SearchOutcomeUnknownException e)
    {
        // The options the error carries are a copy without the key, so set it on that copy.
        var options = e.SearchInputs.Options;
        options.IdempotencyKey = e.IdempotencyKey;
        return await client.StartSearchAsync(e.SearchInputs.Terms, options);
    }
}
```

### Search many terms with the Rust SDK

The `alsoasked` crate's `start_search` method starts each search, and its `wait_for_search` method checks the search
until it's complete. This example sends 1,000 terms in searches of 100 terms, waits for each with checks instead of
webhook events, and stops at a rate limit that's longer than the SDK waits. See [Rust
SDK](./sdk-rust.md#queue-jobs-and-large-searches). If the SDK returns `ErrorKind::SearchOutcomeUnknown`, the example
starts the same batch once more with the `idempotency_key()` of the error. A search that is still running after the
default wait of 20 minutes returns `ErrorKind::SearchWaitTimeout`: the example keeps its ID and goes on to the next
batch, so in your code, call `wait_for_search()` for each kept ID again later. The example stops at any other error.

<!-- snippet: rust/bulk_search -->
```rust
use alsoasked::{Client, ErrorKind, Search};

/// Starts one batch; after an unknown outcome, sends it once more with the same key.
async fn start_batch(client: &Client, batch: &[String]) -> Result<Search, alsoasked::Error> {
    match client
        .start_search(batch.iter().cloned())
        .notify_webhooks(false)
        .await
    {
        Ok(search) => Ok(search),
        Err(error) if error.kind() == ErrorKind::SearchOutcomeUnknown => {
            let key = error.idempotency_key().cloned();
            let Some(key) = key else {
                return Err(error);
            };
            client
                .start_search(batch.iter().cloned())
                .notify_webhooks(false)
                .idempotency_key(key)
                .await
        }
        Err(error) => Err(error),
    }
}

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let terms: Vec<String> = (0..1_000)
        .map(|n| format!("how to grow broad beans {n}"))
        .collect();
    let mut still_running = Vec::new();

    for (index, batch) in terms.chunks(100).enumerate() {
        let started = match start_batch(&client, batch).await {
            Ok(search) => search,
            Err(error) if error.kind() == ErrorKind::RateLimit => {
                println!(
                    "Rate limited at batch {index}; start again from it after {} seconds",
                    error.retry_after().unwrap_or_default().as_secs()
                );
                break;
            }
            Err(error) => return Err(error),
        };
        match client.wait_for_search(&started.id).await {
            Ok(search) => {
                let status = search.status.as_ref().map_or("unknown", |s| s.as_str());
                println!("Batch {index}: {} {status}", search.id);
                if let Some(rate_limit) = search.meta.as_ref().and_then(|m| m.rate_limit.as_ref()) {
                    println!("  {} requests left", rate_limit.remaining);
                }
            }
            Err(error) if error.kind() == ErrorKind::SearchWaitTimeout => {
                still_running.push(started.id);
            }
            Err(error) => return Err(error),
        }
    }
    if !still_running.is_empty() {
        println!("Still running: {}", still_running.join(", "));
    }
    Ok(())
}
```

### Search many terms with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `StartSearch` method starts each search, and its `WaitForSearch`
method checks the search until it's complete. This example sends 1,000 terms in searches of 100 terms, waits for each
with checks instead of webhook events, waits for the end of the rate limit window when no requests are left, and stops
at a rate limit that's longer than the SDK waits. See [Go SDK](./sdk-go.md#queue-jobs-and-large-searches). The example
stops at the first other error. A search of 100 terms can take longer than the 20 minutes that `WaitForSearch` waits by
default: the example then keeps the `SearchID` of the `*alsoasked.SearchWaitTimeoutError`, so you can get the search
later with `GetSearch`. If the SDK returns `*alsoasked.SearchOutcomeUnknownError`, the example starts the same batch
again with the `IdempotencyKey` of the error.

<!-- snippet: go/bulk_search -->
```go
package main

import (
	"context"
	"errors"
	"fmt"
	"log"
	"strings"
	"time"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

const batchSize = 100

func main() {
	client, err := alsoasked.NewClientFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	ctx := context.Background()

	terms := make([]string, 1000)
	for number := range terms {
		terms[number] = fmt.Sprintf("how to grow broad beans %d", number)
	}

	var stillRunning []string
	for start := 0; start < len(terms); start += batchSize {
		number := start / batchSize
		started, err := startBatch(ctx, client, terms[start:min(start+batchSize, len(terms))])
		if apiErr, ok := errors.AsType[*alsoasked.APIError](err); ok && errors.Is(err, alsoasked.ErrRateLimit) {
			// Longer than WithMaxRetryWait: stop here and start again from this batch later.
			var wait time.Duration
			if apiErr.RetryAfter != nil {
				wait = *apiErr.RetryAfter
			}
			fmt.Printf("Rate limited at batch %d; start again from it after %s\n", number, wait)
			break
		}
		if err != nil {
			log.Fatal(err)
		}

		search, err := client.WaitForSearch(ctx, started.ID)
		if timeout, ok := errors.AsType[*alsoasked.SearchWaitTimeoutError](err); ok {
			// The batch is still running: keep its ID, and get it later with GetSearch.
			stillRunning = append(stillRunning, timeout.SearchID)
			continue
		}
		if err != nil {
			log.Fatal(err)
		}
		status := "unknown"
		if search.Status != nil {
			status = string(*search.Status)
		}
		fmt.Printf("Batch %d: %s %s\n", number, search.ID, status)
		if meta := search.Meta; meta != nil && meta.RateLimit != nil {
			fmt.Printf("  %d requests left\n", meta.RateLimit.Remaining)
			if meta.RateLimit.Remaining == 0 {
				time.Sleep(time.Until(meta.RateLimit.ResetAt))
			}
		}
	}
	if len(stillRunning) > 0 {
		fmt.Println("Still running:", strings.Join(stillRunning, ", "))
	}
}

// startBatch starts one batch. After an unknown outcome it sends the batch once more with the same key, so it can't
// start twice.
func startBatch(ctx context.Context, client *alsoasked.Client, batch []string) (*alsoasked.Search, error) {
	// NotifyWebhooks false keeps webhook bodies of this size off your endpoint: poll with WaitForSearch instead.
	options := &alsoasked.SearchOptions{NotifyWebhooks: new(false)}
	search, err := client.StartSearch(ctx, batch, options)
	if unknown, ok := errors.AsType[*alsoasked.SearchOutcomeUnknownError](err); ok {
		options.IdempotencyKey = unknown.IdempotencyKey
		return client.StartSearch(ctx, batch, options)
	}
	return search, err
}
```

### Search many terms with HTTP

Send each search to `POST /v1.1/search` as an asynchronous search. Replace `YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request POST 'https://alsoaskedapi.com/v1.1/search' \
  --header 'Content-Type: application/json' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY' \
  --header 'Idempotency-Key: 8e03978e-40d5-43e8-bc93-6894a57f9324' \
  --data '{
    "terms": ["how to brew coffee", "how to brew tea", "how to grind coffee beans"],
    "language": "en",
    "region": "us",
    "depth": 2,
    "fresh": false,
    "async": true,
    "notify_webhooks": true
  }'
```

## Handle the webhook events of a large search

A search with many terms sends the same few webhook events as a search with 1 term: one `search_created`, one
`search_started`, and one `search_succeeded` or `search_failed` for the whole search, not one for each term. So 5,000
terms in 5 searches send about 15 webhook events to each webhook endpoint. The webhook events aren't many, but the body
of the last one is large. Make your webhook endpoint handle them safely:

- Verify the signature of each webhook event. See [Verify webhook signatures](./verify-webhook-signatures.md).
- Accept large request bodies. The body of the `search_succeeded` webhook event has the results of every term: about
  70 KB for each term at a depth of `2` and about 250 KB at a depth of `3`, so about 70 MB or 250 MB for a search with
  1,000 terms. A
  webhook endpoint that rejects a large body never receives that webhook event. Check the limit of your web server,
  your framework, and any proxy in front of them. See [Webhook request](./webhooks.md#webhook-request).
- Return a `2xx` status code quickly, and process the body after you respond. AlsoAsked waits a maximum of 30 seconds.
- Ignore a webhook event whose `event_id` field you already processed.
- Use the `status` field of the body, not the order of arrival. Webhook events can arrive out of order.
- Keep repeated requests as a backup. If every attempt to send a webhook event fails, AlsoAsked doesn't send it again.
  Check any search that isn't complete after its deadline with the `GET /v1.1/search/{searchId}` endpoint.

## Test the flow on the sandbox API

The sandbox API has test terms that make a term or a request behave in a known way. Use them to test each case of your
integration before you use credits. Send the same requests to `https://sandbox.alsoaskedapi.com/v1.1` with a sandbox API
key:

| Case to test | Test term |
| --- | --- |
| A term that fails | `[error]` |
| A term with no results | `[no_results]` |
| A search that isn't complete when a synchronous search returns | `[timeout]` |
| A `429 Too Many Requests` response | `[rate_limit]` |
| A `500 Internal Server Error` response | `[server_error]` |
| A `500 Internal Server Error` response without the `status` field | `[unexpected_error]` |

For details, see [Sandbox API](./sandbox.md).

## If there is a problem

With an SDK, the SDK raises an error class for each error type in this table, and sends the request again itself
for the rows that are safe to retry. See [Error classes in the SDKs](./errors.md#error-classes-in-the-sdks).

| Problem | Cause | What to do |
| --- | --- | --- |
| Status code `402 Payment Required`, error type `insufficient_credits` | Your account doesn't have enough credits for the whole search. | Wait for your plan credits to renew, buy pay-as-you-go credits, or perform a smaller search. AlsoAsked searched for none of the terms. |
| Status code `422 Unprocessable Content`, error type `validation` | A term or a field isn't valid. The `errors` field names it, for example `terms.37`. | Correct or remove the term, then send the whole search again. AlsoAsked searched for none of the terms. |
| Status code `429 Too Many Requests` | You sent more requests than the rate limit allows. | Wait until the time in the `Retry-After` header, then send the request again. |
| Status code `500 Internal Server Error`, error type `internal_server` | An error happened in AlsoAsked. | Send the request again. AlsoAsked refunded the credits of every term that wasn't complete. See [Internal server errors](./errors.md#internal-server-errors). |
| Status code `500 Internal Server Error` without an error type, or no response | An unexpected error in AlsoAsked or the network. | If you sent the `Idempotency-Key` header, send the same request with the same idempotency key again. See [Retry a search safely](./retry-a-search-safely.md). Otherwise, check your search history before you send the request again. See [Find a search after a lost response](./search-history.md#find-a-search-after-a-lost-response). |
| A search isn't complete after its deadline | A webhook event failed, or your code missed it. | Send a request to `GET /v1.1/search/{searchId}`. Every term is complete by its deadline, or fails with the status `error`. |

## Related

- [Synchronous and asynchronous searches](./searches.md)
- [Webhooks](./webhooks.md)
- [Manage your search history](./search-history.md)
- [Credits](./credits.md)
- [Rate limits](./rate-limits.md)
- [OpenAPI specification](../openapi/openapi.yaml)
