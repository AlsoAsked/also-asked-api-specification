---
title: Manage your search history
description: List the searches in your search history, get one search with its results, and delete a search, with an AlsoAsked SDK or the AlsoAsked API.
type: task
---

# Manage your search history

Your search history is the list of searches that you can see with the AlsoAsked API. This page explains how to list
your searches, get one search, and delete a search. Use these tasks when you want to find an earlier search or get its
results again.

## Before you start

- You need an API key: a live API key for the live API, or a sandbox API key for the sandbox API. The SDKs read it from
  the `ALSOASKED_API_KEY` environment variable. With HTTP, put it in the `X-Api-Key` header of each request. For
  details, see [Authenticate requests](./authentication.md).
- To get the ID of a search, perform a search or list your searches. For details, see
  [Perform a search](./perform-a-search.md).

## List your searches

The `GET /v1.1/search` endpoint lists the searches in your search history, newest first. To list your searches, do the
following steps:

1. Choose the number of searches on each page with the `count` query parameter of the `GET /v1.1/search` endpoint. The
   value is `1` to `100`. The default value is `10`.
2. Choose the page with the `page` query parameter of the `GET /v1.1/search` endpoint. The minimum value is `1`. The
   default value is `1`.
3. Send the request.

The following sections get the first page of your searches from the live API, with 4 searches on the page.

### List your searches with the Python SDK

The `alsoasked` package's `list_searches` method returns one page of your search history. It takes `page`, the page number, 1 by default, and `count`, the number of searches on each page. The `count` is 1 to 100, and 10 by default. See [Python SDK](./sdk-python.md#methods).

<!-- snippet: python/list_searches -->
```python
"""List one page of search history and read the rate limit from its response."""

from alsoasked import AlsoAskedClient

with AlsoAskedClient.from_env() as client:
    page = client.list_searches(page=1, count=4)
    for summary in page.results:
        if summary.deleted:
            print(f"{summary.id}: deleted")
        else:
            print(f"{summary.id}: {summary.status} {summary.terms}")
    print(f"Page {page.page} of {page.total} searches")
    if page.meta.rate_limit is not None:
        print(f"Rate limit remaining: {page.meta.rate_limit.remaining}")
```

### List your searches with the TypeScript SDK

The `alsoasked` package's `listSearches` method returns one page of your search history. It takes `page`, the page number, 1 by default, and `count`, the number of searches on each page. The `count` is 1 to 100, and 10 by default. See [TypeScript SDK](./sdk-typescript.md#methods).

<!-- snippet: typescript/list_searches -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const page = await client.listSearches({ page: 1, count: 4 });

for (const summary of page.results) {
  if (summary.deleted) {
    console.log(`${summary.id}: deleted`);
  } else {
    console.log(`${summary.id}: ${summary.status} ${summary.terms.join(', ')}`);
  }
}
console.log(`Page ${page.page} of ${page.total} searches`);
if (page.meta.rateLimit !== undefined) {
  console.log(`Rate limit remaining: ${page.meta.rateLimit.remaining}`);
}
```

### List your searches with the PHP SDK

The `alsoasked/also-asked-php` package's `listSearches` method returns one page of your search history. It takes `page`, the page number, 1 by default, and `count`, the number of searches on each page. The `count` is 1 to 100, and 10 by default. See [PHP SDK](./sdk-php.md#methods).

<!-- snippet: php/list_searches -->
```php
use AlsoAsked\Api\AlsoAskedClient;

$client = AlsoAskedClient::fromEnv();
$page = $client->listSearches(page: 1, count: 4);

foreach ($page->results as $summary) {
    if ($summary->deleted) {
        echo "{$summary->id}: deleted\n";
    } else {
        echo "{$summary->id}: {$summary->status?->value} ", implode(' | ', $summary->terms), "\n";
    }
}
echo "Page {$page->page} of {$page->total} searches\n";
if ($page->meta->rateLimit !== null) {
    echo "Rate limit remaining: {$page->meta->rateLimit->remaining}\n";
}
```

### List your searches with the .NET SDK

The `AlsoAsked` package's `ListSearchesAsync` method returns one page of your search history. It takes `page`, the
page number, 1 by default, and `count`, the number of searches on each page. The `count` is 1 to 100, and 10 by
default. See [.NET SDK](./sdk-dotnet.md#methods).

<!-- snippet: dotnet/list_searches -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var page = await client.ListSearchesAsync(page: 1, count: 4);

foreach (var summary in page.Results)
{
    if (summary.Deleted)
    {
        Console.WriteLine($"{summary.Id}: deleted");
    }
    else
    {
        Console.WriteLine($"{summary.Id}: {summary.Status} {string.Join(", ", summary.Terms)}");
    }
}
Console.WriteLine($"Page {page.Page} of {page.Total} searches");
if (page.Meta.RateLimit is { } rateLimit)
{
    Console.WriteLine($"Rate limit remaining: {rateLimit.Remaining}");
}
```

### List your searches with the Rust SDK

The `alsoasked` crate's `list_searches` method returns one page of your search history. It takes `page`, the page
number, 1 by default, and `count`, the number of searches on each page, each as an `Option`. The `count` is 1 to 100,
and 10 by default. See [Rust SDK](./sdk-rust.md#methods).

<!-- snippet: rust/list_searches -->
```rust
use alsoasked::Client;

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let page = client.list_searches(Some(1), Some(4)).await?;

    for summary in &page.results {
        if summary.deleted {
            println!("{}: deleted", summary.id);
        } else {
            let status = summary.status.as_ref().map_or("unknown", |s| s.as_str());
            println!("{}: {} {}", summary.id, status, summary.terms.join(" | "));
        }
    }
    println!("Page {} of {} searches", page.page, page.total);
    if let Some(rate_limit) = &page.meta.rate_limit {
        println!("Rate limit remaining: {}", rate_limit.remaining);
    }
    Ok(())
}
```

### List your searches with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `ListSearches` method returns one page of your search history. It
takes `page`, the page number, and `count`, the number of searches on each page, 1 to 100. A `0` leaves the value out,
so the API uses page 1 and 10 searches. See [Go SDK](./sdk-go.md#methods).

<!-- snippet: go/list_searches -->
```go
package main

import (
	"context"
	"fmt"
	"log"
	"strings"

	alsoasked "github.com/AlsoAsked/also-asked-go"
)

func main() {
	client, err := alsoasked.NewClientFromEnv()
	if err != nil {
		log.Fatal(err)
	}
	page, err := client.ListSearches(context.Background(), 1, 4)
	if err != nil {
		log.Fatal(err)
	}
	for _, summary := range page.Results {
		if summary.Deleted {
			fmt.Printf("%s: deleted\n", summary.ID)
			continue
		}
		status := "unknown"
		if summary.Status != nil {
			status = string(*summary.Status)
		}
		fmt.Printf("%s: %s %s\n", summary.ID, status, strings.Join(summary.Terms, ", "))
	}
	fmt.Printf("Page %d of %d searches\n", page.Page, page.Total)
	if meta := page.Meta; meta != nil && meta.RateLimit != nil {
		fmt.Println("Rate limit remaining:", meta.RateLimit.Remaining)
	}
}
```

### List your searches with HTTP

Send a request to the `GET /v1.1/search` endpoint. Replace `YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request GET 'https://alsoaskedapi.com/v1.1/search?page=1&count=4' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

The response body of the `GET /v1.1/search` endpoint has these fields:

| Name | Type | Description |
| --- | --- | --- |
| `results` | array | The searches on the page, newest first. |
| `total` | integer | The number of searches in your search history, including deleted searches. |
| `page` | integer | The page in the response. |

Each search in the `results` field has the fields of the search object, except the `queries` field. Each search in the
`results` field also has the `terms` field: an array of strings with the terms of the search. For a deleted search,
the `terms` field is `null`. The `results` field doesn't contain the results of the searches. To get the results of a
search, see [Get one search](#get-one-search).

The live API lists both the searches that you performed with the API and the searches that you performed on the
AlsoAsked website.

If the `page` query parameter is past the last page, the response has an empty `results` field and the real `total`
field. To get every page, increase the `page` query parameter until the `results` field is empty. New searches go to the
start of the list, so a search can move to the next page while you read the pages. To find one search, use its ID with
the `GET /v1.1/search/{searchId}` endpoint instead.

The following JSON is an example response body from the `GET /v1.1/search` endpoint. The first search in the
`results` field is a deleted search:

```json
{
  "results": [
    {
      "id": "5S8YdxC3vq9M5zF1Vb4Xh3zylpfZgIba",
      "language": null,
      "region": null,
      "latitude": null,
      "longitude": null,
      "status": null,
      "deleted": true,
      "depth": null,
      "cached": null,
      "created_at": "2023-01-10T15:00:00+00:00",
      "updated_at": "2023-01-10T15:05:00+00:00",
      "cached_at": null,
      "terms": null
    },
    {
      "id": "7T1aKjx9Vb8YX2tksUeQwTPn6N0ku2E6",
      "language": "en",
      "region": "gb",
      "latitude": null,
      "longitude": null,
      "status": "success",
      "deleted": false,
      "depth": 2,
      "cached": true,
      "created_at": "2023-01-05T10:30:00+00:00",
      "updated_at": "2023-01-05T10:32:00+00:00",
      "cached_at": "2023-01-04T03:48:00+00:00",
      "terms": ["What are the best pasta recipes?"]
    },
    {
      "id": "8A6Wp1vHt3E4q0F7c9Xs5n8oZu2Bm1dL",
      "language": "de",
      "region": "de",
      "latitude": 52.52,
      "longitude": 13.405,
      "status": "success",
      "deleted": false,
      "depth": 3,
      "cached": false,
      "created_at": "2023-01-03T18:45:00+00:00",
      "updated_at": "2023-01-03T18:50:00+00:00",
      "cached_at": null,
      "terms": [
        "Wie kann man Energie sparen?",
        "Was sind die besten Tipps zum Energiesparen?",
        "Wie senke ich meinen Energieverbrauch?"
      ]
    },
    {
      "id": "9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba",
      "language": "en",
      "region": "gb",
      "latitude": 51.5072,
      "longitude": -0.1276,
      "status": "success",
      "deleted": false,
      "depth": 3,
      "cached": true,
      "created_at": "2023-01-01T00:00:00+00:00",
      "updated_at": "2023-01-01T00:00:10+00:00",
      "cached_at": "2022-12-31T00:00:00+00:00",
      "terms": [
        "When to plant out broad beans?",
        "How to grow broad beans?",
        "When to harvest broad beans?"
      ]
    }
  ],
  "total": 32,
  "page": 1
}
```

## List every search

To list every search in your search history, get the pages one after another, from page `1`, until a page has no
searches. Every page is a request, and each request counts toward your rate limit. See [Rate limits](./rate-limits.md).

### List every search with the Python SDK

The `alsoasked` package's `iterate_searches` method gets the pages one after another and returns each search. It takes `page`, the page to start from, 1 by default, and `count`, the number of searches it gets with each request. The `count` is 1 to 100, and 100 by default. When the rate limit stops it, the error says the page to start again from. See [Python SDK](./sdk-python.md#methods).

<!-- snippet: python/iterate_searches -->
```python
"""Iterate the whole history, sleeping for Retry-After and resuming after a rate-limit error."""

import time

import alsoasked
from alsoasked import AlsoAskedClient

# Production: leave max_retry_wait at its default; 0 raises at the first rate limit to show
# the resume below.
with AlsoAskedClient.from_env(max_retry_wait=0) as client:
    page = 1
    seen: set[str] = set()
    while True:
        try:
            for summary in client.iterate_searches(page=page, count=2):
                if summary.id not in seen:
                    seen.add(summary.id)
                    print(f"{summary.id}: {'deleted' if summary.deleted else summary.status}")
            break
        except alsoasked.RateLimitError as error:
            print(f"Rate limited; retry after {error.retry_after} seconds")
            if error.page is None:
                raise
            time.sleep(error.retry_after or 1)
            page = error.page
```

### List every search with the TypeScript SDK

The `alsoasked` package's `iterateSearches` method gets the pages one after another and returns each search. It takes `page`, the page to start from, 1 by default, and `count`, the number of searches it gets with each request. The `count` is 1 to 100, and 100 by default. When the rate limit stops it, the error says the page to start again from. See [TypeScript SDK](./sdk-typescript.md#methods).

<!-- snippet: typescript/iterate_searches -->
```ts
import { setTimeout as sleep } from 'node:timers/promises';
import { AlsoAskedClient, RateLimitError } from 'alsoasked';

// Production: leave `maxRetryWait` at its default; 0 throws at the first rate limit to show
// the resume below.
const client = AlsoAskedClient.fromEnv({ maxRetryWait: 0 });
const seen = new Set<string>();
let page = 1;
let finished = false;

while (!finished) {
  try {
    for await (const summary of client.iterateSearches({ page, count: 2 })) {
      if (!seen.has(summary.id)) {
        seen.add(summary.id);
        console.log(`${summary.id}: ${summary.deleted ? 'deleted' : summary.status}`);
      }
    }
    finished = true;
  } catch (error) {
    if (!(error instanceof RateLimitError) || error.page === undefined) {
      throw error;
    }
    console.log(`Rate limited; retry after ${(error.retryAfter ?? 1000) / 1000} seconds`);
    await sleep(error.retryAfter ?? 1000);
    ({ page } = error);
  }
}
```

### List every search with the PHP SDK

The `alsoasked/also-asked-php` package's `iterateSearches` method gets the pages one after another and returns each search. It takes `page`, the page to start from, 1 by default, and `count`, the number of searches it gets with each request. The `count` is 1 to 100, and 100 by default. When the rate limit stops it, the error says the page to start again from. See [PHP SDK](./sdk-php.md#methods).

<!-- snippet: php/iterate_searches -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\RateLimitException;

// Production: leave maxRetryWait at its default; 0 throws at the first rate limit to show
// the resume below.
$client = AlsoAskedClient::fromEnv(maxRetryWait: 0);
$page = 1;
$seen = [];

while (true) {
    try {
        foreach ($client->iterateSearches(page: $page, count: 2) as $summary) {
            if (isset($seen[$summary->id])) {
                continue;
            }
            $seen[$summary->id] = true;
            echo "{$summary->id}: ", $summary->deleted ? 'deleted' : $summary->status?->value, "\n";
        }

        break;
    } catch (RateLimitException $e) {
        echo "Rate limited; retry after {$e->retryAfter} seconds\n";
        if ($e->page === null) {
            throw $e;
        }
        usleep((int) (($e->retryAfter ?? 1) * 1_000_000));
        $page = $e->page;
    }
}
```

### List every search with the .NET SDK

The `AlsoAsked` package's `IterateSearchesAsync` method gets the pages one after another and returns each search, for
`await foreach`. It takes `page`, the page to start from, 1 by default, and `count`, the number of searches it gets
with each request. The `count` is 1 to 100, and 100 by default. When the rate limit stops it, the exception says the
page to start again from. See [.NET SDK](./sdk-dotnet.md#methods).

<!-- snippet: dotnet/iterate_searches -->
```csharp
using AlsoAsked;

// Production: leave MaxRetryWait at its default; zero throws at the first rate limit to show the resume below.
var clientOptions = new AlsoAskedClientOptions { MaxRetryWait = TimeSpan.Zero };
var client = AlsoAskedClient.FromEnvironmentVariables(clientOptions);
var seen = new HashSet<string>(StringComparer.Ordinal);
var page = 1;
var finished = false;

while (!finished)
{
    try
    {
        await foreach (var summary in client.IterateSearchesAsync(page: page, count: 2))
        {
            if (seen.Add(summary.Id))
            {
                Console.WriteLine(
                    $"{summary.Id}: {(summary.Deleted ? "deleted" : summary.Status)}"
                );
            }
        }
        finished = true;
    }
    catch (RateLimitException e) when (e.Page is not null)
    {
        var wait = e.RetryAfter ?? TimeSpan.FromSeconds(1);
        Console.WriteLine($"Rate limited; retry after {wait.TotalSeconds} seconds");
        await Task.Delay(wait);
        page = e.Page.Value;
    }
}
```

### List every search with the Rust SDK

The `alsoasked` crate's `iterate_searches` method gets the pages one after another, and its `try_next` method returns
each search. It takes `page`, the page to start from, 1 by default, and `count`, the number of searches it gets with
each request, each as an `Option`. The `count` is 1 to 100, and 100 by default. When the rate limit stops it, the error
says the page to start again from, and the example waits for the time in the error before it starts again. See
[Rust SDK](./sdk-rust.md#methods).

<!-- snippet: rust/iterate_searches -->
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
    // Production: leave max_retry_wait at its default; zero raises at the first rate limit to
    // show how iteration resumes from error.page().
    let client = builder.max_retry_wait(Duration::ZERO).build()?;

    let mut pager = client.iterate_searches(Some(1), Some(2));
    loop {
        match pager.try_next().await {
            Ok(Some(summary)) => {
                if summary.deleted {
                    println!("{}: deleted", summary.id);
                } else {
                    let status = summary.status.as_ref().map_or("unknown", |s| s.as_str());
                    println!("{}: {}", summary.id, status);
                }
            }
            Ok(None) => break,
            Err(error) if error.kind() == ErrorKind::RateLimit => {
                // Wait out the limit before resuming, or the next page is rate limited too.
                let wait = error.retry_after().unwrap_or(Duration::from_secs(60));
                println!("Rate limited; retry after {} seconds", wait.as_secs());
                tokio::time::sleep(wait).await;
                let page = error.page().unwrap_or(1);
                pager = client.iterate_searches(Some(page), Some(2));
            }
            Err(error) => return Err(error.into()),
        }
    }
    Ok(())
}
```

### List every search with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `IterateSearches` method gets the pages one after another, and
returns an iterator for a `for` loop with `range` that yields each search and an error. It takes `page`, the page to
start from, and `count`, the number of searches it gets with each request, 1 to 100. A `0` starts from page 1 and gets
100 searches with each request. When the rate limit stops it, the error says the page to start again from, in its
`Page` field. See [Go SDK](./sdk-go.md#methods).

<!-- snippet: go/iterate_searches -->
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
	client, err := alsoasked.NewClientFromEnv(
		// Production: leave WithMaxRetryWait at its default; 0 returns the first rate limit at once, to show the resume below.
		alsoasked.WithMaxRetryWait(0),
	)
	if err != nil {
		log.Fatal(err)
	}
	ctx := context.Background()
	seen := map[string]bool{}
	page := 1
	for page != 0 {
		resumeAt := 0
		for summary, err := range client.IterateSearches(ctx, page, 2) {
			if err != nil {
				apiErr, ok := errors.AsType[*alsoasked.APIError](err)
				if !ok || !errors.Is(err, alsoasked.ErrRateLimit) || apiErr.RetryAfter == nil {
					log.Fatal(err)
				}
				fmt.Println("Rate limited; retry after", *apiErr.RetryAfter)
				time.Sleep(*apiErr.RetryAfter)
				// The error's Page is the page to resume from.
				resumeAt = apiErr.Page
				break
			}
			if seen[summary.ID] {
				continue
			}
			seen[summary.ID] = true
			if summary.Deleted {
				fmt.Printf("%s: deleted\n", summary.ID)
			} else {
				status := "unknown"
				if summary.Status != nil {
					status = string(*summary.Status)
				}
				fmt.Printf("%s: %s\n", summary.ID, status)
			}
		}
		page = resumeAt
	}
}
```

### List every search with HTTP

Send requests to the `GET /v1.1/search` endpoint with the `page` query parameter `1`, then `2`, and so on, until the
`results` field of the response is empty.

## Get one search

The `GET /v1.1/search/{searchId}` endpoint gets one search from your search history, with its results. To get one
search, do the following steps:

1. Find the ID of the search. The ID is in the `id` field of the search, in the response of `POST /v1.1/search` or
   `GET /v1.1/search`.
2. Send a request to the `GET /v1.1/search/{searchId}` endpoint with the ID of the search.

The following sections get the search with the ID `9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba` from the live API.

### Get one search with the Python SDK

The `alsoasked` package's `get_search` method returns the search with its results. See [Python SDK](./sdk-python.md#methods).

<!-- snippet: python/get_search -->
```python
"""Get one search and print every question depth-first."""

from alsoasked import AlsoAskedClient

SEARCH_ID = "9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba"

with AlsoAskedClient.from_env() as client:
    search = client.get_search(SEARCH_ID)
for query in search.queries:
    for result in query.results_depth_first():
        print(result.question)
```

### Get one search with the TypeScript SDK

The `alsoasked` package's `getSearch` method returns the search with its results. See [TypeScript SDK](./sdk-typescript.md#methods).

<!-- snippet: typescript/get_search -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const search = await client.getSearch('9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba');

if (search.deleted) {
  console.log('The search was deleted');
}
for (const result of search.resultsDepthFirst()) {
  console.log(result.question);
  // `result.resultsDepthFirst()` yields only that question's descendants.
}
```

### Get one search with the PHP SDK

The `alsoasked/also-asked-php` package's `getSearch` method returns the search with its results. See [PHP SDK](./sdk-php.md#methods).

<!-- snippet: php/get_search -->
```php
use AlsoAsked\Api\AlsoAskedClient;

$searchId = '9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba';

$client = AlsoAskedClient::fromEnv();
$search = $client->getSearch($searchId);

if ($search->deleted) {
    echo "Search {$search->id} was deleted\n";

    return;
}
if (!$search->isComplete()) {
    echo "Search {$search->id} is still running\n";

    return;
}

foreach ($search->queries as $query) {
    foreach ($query->resultsDepthFirst() as $result) {
        echo "{$result->question}\n";
    }
}
```

### Get one search with the .NET SDK

The `AlsoAsked` package's `GetSearchAsync` method returns the search with its results. See
[.NET SDK](./sdk-dotnet.md#methods).

<!-- snippet: dotnet/get_search -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var search = await client.GetSearchAsync("9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba");

if (search.Deleted)
{
    Console.WriteLine("The search was deleted");
}
if (!search.IsComplete)
{
    Console.WriteLine($"Still {search.Status}; wait for it with WaitForSearchAsync");
}
foreach (var result in search.ResultsDepthFirst())
{
    // result.ResultsDepthFirst() yields only that question's descendants.
    Console.WriteLine(result.Question);
}
```

### Get one search with the Rust SDK

The `alsoasked` crate's `get_search` method returns the search with its results. See [Rust SDK](./sdk-rust.md#methods).

<!-- snippet: rust/get_search -->
```rust
use alsoasked::Client;

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let search = client
        .get_search("9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba")
        .await?;

    if search.deleted {
        println!("Search {} was deleted", search.id);
        return Ok(());
    }
    if !search.is_complete() {
        println!("Search {} is still running", search.id);
        return Ok(());
    }
    for result in search.results_depth_first() {
        println!("{}", result.question);
    }
    Ok(())
}
```

### Get one search with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `GetSearch` method returns the search with its results. See
[Go SDK](./sdk-go.md#methods).

<!-- snippet: go/get_search -->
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
	search, err := client.GetSearch(context.Background(), "9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba")
	if err != nil {
		log.Fatal(err)
	}
	if search.Deleted {
		fmt.Println("The search was deleted")
	}
	for result := range search.ResultsDepthFirst() {
		fmt.Println(result.Question)
		// result.ResultsDepthFirst() walks only that question's descendants, and a query has one too:
		// query.ResultsDepthFirst().
	}
}
```

### Get one search with HTTP

Send a request to the `GET /v1.1/search/{searchId}` endpoint. Put the ID of the search in the `searchId` path
parameter. Replace `YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request GET 'https://alsoaskedapi.com/v1.1/search/9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

The response body of the `GET /v1.1/search/{searchId}` endpoint is the search object. The search object has the
`queries` field with the results, and it doesn't have the `terms` field. Each term is in the `term` field of a query in
the `queries` field. For all the fields of the search object, see [Search results](./search-results.md).

## Delete a search

The `DELETE /v1.1/search/{searchId}` endpoint deletes a search. Deleting a search removes its terms, its options, and
its results from the API. The search itself stays in your search history as a deleted search, with the `deleted` field
set to `true`. You can still list and get a deleted search, but you can't delete it again. To delete a search, do the
following steps:

1. Find the ID of the search. The ID is in the `id` field of the search, in the response of `POST /v1.1/search` or
   `GET /v1.1/search`.
2. Send a request to the `DELETE /v1.1/search/{searchId}` endpoint with the ID of the search.

The following sections delete a search from the live API.

### Delete a search with the Python SDK

The `alsoasked` package's `delete_search` method deletes the search. See [Python SDK](./sdk-python.md#methods).

<!-- snippet: python/delete_search -->
```python
"""Delete a search from the history."""

from alsoasked import AlsoAskedClient

SEARCH_ID = "9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba"

with AlsoAskedClient.from_env() as client:
    meta = client.delete_search(SEARCH_ID)
print(f"Deleted; request ID {meta.request_id}")
```

### Delete a search with the TypeScript SDK

The `alsoasked` package's `deleteSearch` method deletes the search. See [TypeScript SDK](./sdk-typescript.md#methods).

<!-- snippet: typescript/delete_search -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const meta = await client.deleteSearch('9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba');
console.log(`Deleted; request ID ${meta.requestId ?? 'none'}`);
```

### Delete a search with the PHP SDK

The `alsoasked/also-asked-php` package's `deleteSearch` method deletes the search. See [PHP SDK](./sdk-php.md#methods).

<!-- snippet: php/delete_search -->
```php
use AlsoAsked\Api\AlsoAskedClient;

$searchId = '9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba';

$client = AlsoAskedClient::fromEnv();
$meta = $client->deleteSearch($searchId);

echo "Deleted; request ID {$meta->requestId}\n";
```

### Delete a search with the .NET SDK

The `AlsoAsked` package's `DeleteSearchAsync` method deletes the search. See [.NET SDK](./sdk-dotnet.md#methods).

<!-- snippet: dotnet/delete_search -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var meta = await client.DeleteSearchAsync("9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba");
Console.WriteLine($"Deleted; request ID {meta.RequestId ?? "none"}");
```

### Delete a search with the Rust SDK

The `alsoasked` crate's `delete_search` method deletes the search. See [Rust SDK](./sdk-rust.md#methods).

<!-- snippet: rust/delete_search -->
```rust
use alsoasked::Client;

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let meta = client
        .delete_search("9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba")
        .await?;
    println!(
        "Deleted; request ID {}",
        meta.request_id.as_deref().unwrap_or("none")
    );
    Ok(())
}
```

### Delete a search with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `DeleteSearch` method deletes the search. See
[Go SDK](./sdk-go.md#methods).

<!-- snippet: go/delete_search -->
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
	meta, err := client.DeleteSearch(context.Background(), "9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba")
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Deleted; request ID", meta.RequestID)
}
```

### Delete a search with HTTP

Send a request to the `DELETE /v1.1/search/{searchId}` endpoint. Put the ID of the search in the `searchId` path
parameter. Replace `YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request DELETE 'https://alsoaskedapi.com/v1.1/search/5S8YdxC3vq9M5zF1Vb4Xh3zylpfZgIba' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

If the API deletes the search, the API returns the status code `204 No Content` with no response body.

Deleting a search doesn't stop it. If the search is still running, its terms keep running. AlsoAsked refunds the
credits of the terms that fail or have no results, the same as for a search that you don't delete, and doesn't refund a
term that succeeds after you delete the search. The stored results of the terms that succeed stay, and AlsoAsked can
use them for later searches.

AlsoAsked creates no new webhook events for a deleted search, but a webhook event that AlsoAsked created before can
still arrive. See [Webhook event types](./webhooks.md#webhook-event-types).

A deleted search stays in the response of the `GET /v1.1/search` endpoint and of the `GET /v1.1/search/{searchId}`
endpoint. In a deleted search, the `deleted` field is `true`. These fields of a deleted search are `null`: `language`,
`region`, `latitude`, `longitude`, `status`, `depth`, `cached`, `cached_at`, and `queries`. The `id` and `created_at`
fields keep their values, and the `updated_at` field has the time when you deleted the search.

The following JSON is an example response body from `GET /v1.1/search/{searchId}` for a deleted search:

```json
{
  "id": "5S8YdxC3vq9M5zF1Vb4Xh3zylpfZgIba",
  "language": null,
  "region": null,
  "latitude": null,
  "longitude": null,
  "status": null,
  "deleted": true,
  "depth": null,
  "cached": null,
  "created_at": "2023-01-10T15:00:00+00:00",
  "updated_at": "2023-01-10T15:05:00+00:00",
  "cached_at": null,
  "queries": null
}
```

## Searches in your search history

The `GET /v1.1/search`, `GET /v1.1/search/{searchId}`, and `DELETE /v1.1/search/{searchId}` endpoints work only with
searches in your search history. Which searches are in your search history depends on the API and on your role:

- On the live API, the history limit of your plan sets how old a search in your search history can be. For a Pro plan,
  the history limit is 1 year: a search is in your search history if AlsoAsked created it on or after the same
  calendar date 1 year earlier, in Coordinated Universal Time (UTC). For example, on December 6, 2026, at any time of
  day, your search history has the searches created from December 6, 2025, at 00:00 UTC.
- On the live API, in a team, the history limit of the team owner's plan applies. The team owner sees all the searches
  of the team. A team administrator, which is a team member with the administrator role, sees the searches of the team
  members, but not the searches of the team owner. Any other team member sees only the searches
  that the member performed.
- On the sandbox API, you see only your own searches on the sandbox API. The sandbox API has no time limit for the
  search history.

If a search isn't in your search history, the `GET /v1.1/search/{searchId}` and `DELETE /v1.1/search/{searchId}`
endpoints return the status code `404 Not Found` with the error type `not_found`. This happens for a search of another
account, a search older than the history limit of your plan, and a search that doesn't exist. A deleted search is still
in your search history, so the `GET /v1.1/search/{searchId}` endpoint returns it, but the
`DELETE /v1.1/search/{searchId}` endpoint returns `404 Not Found` for a search that's already deleted.

## Find a search after a lost response

If your request to `POST /v1.1/search` gets no response, for example because your client stopped waiting or the
connection closed, AlsoAsked may still have recorded the search, charged the credits, and started it.

If the request had the `Idempotency-Key` header, send the same request with the same idempotency key again. The API
returns the search if AlsoAsked created it, and doesn't charge credits again. See
[Retry a search safely](./retry-a-search-safely.md).

If the request didn't have the `Idempotency-Key` header, check your search history before you perform the search
again:

1. Send a request to `GET /v1.1/search?page=1&count=100`.
2. Look for a search with the same terms in the `terms` field, created at about the time of your request. The `terms`
   field has each unique term once, without the whitespace and the invisible characters at the start and at the end.
   See [Terms](./perform-a-search.md#terms).
3. If you find the search, use its `id` field with the `GET /v1.1/search/{searchId}` endpoint to get the results.

If you perform the search again instead, the result depends on the first search:

- A term that already ended with the status `success` in the first search uses its stored results, even if the first
  search is still running, so the term costs no credits, unless the `fresh` field is `true`.
- Every other term runs again and costs credits again: a term that's still running, and a term that ended with the
  status `no_results` or `error`.

## If there is a problem

If the AlsoAsked API can't complete a request for your search history, the API returns an error response. The `status`
field in the error response body has the error type.

With an SDK, the SDK raises an error class for each error type in this table, and sends the request again itself
for the rows that are safe to retry. See [Error classes in the SDKs](./errors.md#error-classes-in-the-sdks).

| Problem | Cause | What to do |
| --- | --- | --- |
| Status code `422 Unprocessable Content`, error type `validation`, from `GET /v1.1/search` | The `page` query parameter is less than `1`, or the `count` query parameter isn't `1` to `100`. The `errors` field names the query parameter, for example `count`. | Set the `page` query parameter to `1` or more, and the `count` query parameter to `1` to `100`. |
| Status code `422 Unprocessable Content`, error type `validation`, from `GET /v1.1/search/{searchId}` or `DELETE /v1.1/search/{searchId}` | The `searchId` path parameter isn't 32 letters and digits. The `errors` field names `searchId`. | Check the ID of the search. |
| Status code `404 Not Found`, error type `not_found`, from `GET /v1.1/search/{searchId}` or `DELETE /v1.1/search/{searchId}` | The search isn't in your search history: it belongs to another account, is older than the history limit of your plan, or doesn't exist. Or you sent a `DELETE` request for a search that's already deleted. | Check the `searchId` path parameter. Use an API key of the account that performed the search. |

For all error types, see [Errors](./errors.md).

## Related

- [Perform a search](./perform-a-search.md)
- [Search results](./search-results.md)
- [Sandbox API](./sandbox.md)
- [Errors](./errors.md)
- [OpenAPI specification](../openapi/openapi.yaml)
