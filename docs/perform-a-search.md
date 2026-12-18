---
title: Perform a search
description: Perform a search with an AlsoAsked SDK or the POST /v1.1/search endpoint, and choose the terms, location, depth, and mode of the search.
type: task
---

# Perform a search

To get results from the AlsoAsked API, you perform a search with the `POST /v1.1/search` endpoint. This page explains
how to send the request, what each field in the request body does, and what the response contains.

## Before you start

- You need an API key. See [Authenticate requests](./authentication.md).
- To use the live API, your account needs a Pro plan. If your account doesn't have a Pro plan, use the sandbox API. See
  [Sandbox API](./sandbox.md).
- On the live API, a search costs credits. Your account needs enough credits for the search. See
  [Credits](./credits.md).

## Steps

To perform a search on the live API, do the following steps:

1. Choose the terms that you want results for. A search has 1 to 1,000 terms.
2. Send the terms to `POST https://alsoaskedapi.com/v1.1/search` with your API key. With an SDK, call its
   `perform_search` method in Python and Rust, its `performSearch` method in TypeScript and PHP, its
   `PerformSearchAsync` method in .NET, or its `PerformSearch` method in Go. With HTTP, put your API key
   in the `X-Api-Key` header and the terms in the `terms` field of the JSON request body.
3. Read the search. A complete search has one query for each unique term. Each query has the status of its term and the
   results. An SDK returns the search when it's complete. With HTTP, a synchronous search that isn't complete after 90
   seconds has `null` in the `queries` field: get the search later with its ID.

The following sections perform a search for 3 terms at a depth of 3, in English, for a location in the United Kingdom.
A search with more than 1 term is an asynchronous search in the SDKs: the SDK sends it, then checks it until it's
complete. The HTTP example sends a synchronous search.

### Perform a search with the Python SDK

The `alsoasked` package's `perform_search` method sends the search and waits until it's complete. The SDK reads your
API key from the `ALSOASKED_API_KEY` environment variable. See [Python SDK](./sdk-python.md#wait-for-a-search).

<!-- snippet: python/perform_search -->
```python
"""Perform a search with every search input set."""

from alsoasked import AlsoAskedClient, Coordinates, Language, Region

with AlsoAskedClient.from_env() as client:
    search = client.perform_search(
        [
            "When to plant out broad beans?",
            "How to grow broad beans?",
            "When to harvest broad beans?",
        ],
        language=Language.EN,
        region=Region.GB,
        depth=3,
        fresh=False,
        notify_webhooks=True,
        coordinates=Coordinates(latitude=51.5072, longitude=-0.1276),
    )
for query in search.queries:
    print(f"{query.term}: {query.status}")
    if query.is_success:
        for result in query.results_depth_first():
            print(f"  {result.question}")
```

### Perform a search with the TypeScript SDK

The `alsoasked` package's `performSearch` method sends the search and waits until it's complete. The SDK reads your API
key from the `ALSOASKED_API_KEY` environment variable. See [TypeScript SDK](./sdk-typescript.md#wait-for-a-search).

<!-- snippet: typescript/perform_search -->
```ts
import { AlsoAskedClient, Language, Region } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const search = await client.performSearch(
  ['When to plant out broad beans?', 'How to grow broad beans?', 'When to harvest broad beans?'],
  {
    language: Language.EN,
    region: Region.GB,
    depth: 3,
    fresh: false,
    notifyWebhooks: true,
    coordinates: { latitude: 51.5072, longitude: -0.1276 },
  },
);

for (const query of search.queries) {
  console.log(`${query.term}: ${query.status}`);
  if (query.isSuccess) {
    for (const result of query.resultsDepthFirst()) {
      console.log(`  ${result.question}`);
    }
  }
}
```

### Perform a search with the PHP SDK

The `alsoasked/also-asked-php` package's `performSearch` method sends the search and waits until it's complete. The SDK
reads your API key from the `ALSOASKED_API_KEY` environment variable. See [PHP SDK](./sdk-php.md#wait-for-a-search).

<!-- snippet: php/perform_search -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Enum\Language;
use AlsoAsked\Api\Enum\Region;
use AlsoAsked\Api\Model\Coordinates;
use AlsoAsked\Api\SearchOptions;

$client = AlsoAskedClient::fromEnv();
$search = $client->performSearch(
    [
        'When to plant out broad beans?',
        'How to grow broad beans?',
        'When to harvest broad beans?',
    ],
    new SearchOptions(
        language: Language::En,
        region: Region::Gb,
        depth: 3,
        fresh: false,
        notifyWebhooks: true,
        coordinates: new Coordinates(latitude: 51.5072, longitude: -0.1276),
    ),
);

foreach ($search->queries as $query) {
    echo "{$query->term}: {$query->status->value}\n";
    if ($query->isSuccess()) {
        foreach ($query->resultsDepthFirst() as $result) {
            echo "  {$result->question}\n";
        }
    }
}
```

### Perform a search with the .NET SDK

The `AlsoAsked` package's `PerformSearchAsync` method sends the search and waits until it's complete. The SDK reads
your API key from the `ALSOASKED_API_KEY` environment variable. See [.NET SDK](./sdk-dotnet.md#wait-for-a-search).

<!-- snippet: dotnet/perform_search -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var search = await client.PerformSearchAsync(
    ["When to plant out broad beans?", "How to grow broad beans?", "When to harvest broad beans?"],
    new SearchOptions
    {
        Language = Language.En,
        Region = Region.Gb,
        Depth = 3,
        Fresh = false,
        NotifyWebhooks = true,
        Coordinates = new Coordinates(51.5072, -0.1276),
        IdempotencyKey = client.NewIdempotencyKey(),
    }
);

foreach (var query in search.Queries)
{
    Console.WriteLine($"{query.Term}: {query.Status}");
    if (query.IsSuccess)
    {
        foreach (var result in query.ResultsDepthFirst())
        {
            Console.WriteLine($"  {result.Question}");
        }
    }
}
```

### Perform a search with the Rust SDK

The `alsoasked` crate's `perform_search` method sends the search and waits until it's complete. The SDK reads your
API key from the `ALSOASKED_API_KEY` environment variable. See [Rust SDK](./sdk-rust.md#wait-for-a-search).

<!-- snippet: rust/perform_search -->
```rust
use alsoasked::{Client, Coordinates, Language, Region};

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let search = client
        .perform_search([
            "When to plant out broad beans?",
            "How to grow broad beans?",
            "When to harvest broad beans?",
        ])
        .language(Language::EN)
        .region(Region::GB)
        .depth(3)
        .fresh(false)
        .notify_webhooks(true)
        .coordinates(Coordinates::new(51.5072, -0.1276))
        .await?;

    for query in &search.queries {
        println!("{}: {}", query.term, query.status.as_str());
        if query.is_success() {
            for result in query.results_depth_first() {
                println!("  {}", result.question);
            }
        }
    }
    Ok(())
}
```

### Perform a search with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `PerformSearch` method sends the search and waits until it's
complete. The SDK reads your API key from the `ALSOASKED_API_KEY` environment variable. See
[Go SDK](./sdk-go.md#wait-for-a-search).

<!-- snippet: go/perform_search -->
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
		[]string{"When to plant out broad beans?", "How to grow broad beans?", "When to harvest broad beans?"},
		&alsoasked.SearchOptions{
			Language:       alsoasked.LanguageEn,
			Region:         alsoasked.RegionGB,
			Depth:          new(3),
			Fresh:          new(false),
			NotifyWebhooks: new(true),
			Coordinates:    &alsoasked.Coordinates{Latitude: 51.5072, Longitude: -0.1276},
		},
	)
	if err != nil {
		log.Fatal(err)
	}
	for _, query := range search.Queries {
		fmt.Printf("%s: %s\n", query.Term, query.Status)
		if query.IsSuccess() {
			for result := range query.ResultsDepthFirst() {
				fmt.Println("  " + result.Question)
			}
		}
	}
}
```

### Perform a search with HTTP

Send a request to `POST https://alsoaskedapi.com/v1.1/search`. Replace `YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request POST 'https://alsoaskedapi.com/v1.1/search' \
  --header 'Content-Type: application/json' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY' \
  --data '{
    "terms": [
      "When to plant out broad beans?",
      "How to grow broad beans?",
      "When to harvest broad beans?"
    ],
    "language": "en",
    "region": "gb",
    "latitude": 51.5072,
    "longitude": -0.1276,
    "depth": 3,
    "fresh": false,
    "async": false,
    "notify_webhooks": true
  }'
```

If the search is complete, the `queries` field of the response body has the queries. If it isn't, use the `id` field
with the `GET /v1.1/search/{searchId}` endpoint.

## Request body fields

The request body of the `POST /v1.1/search` endpoint is a JSON object. You must include the `terms` field. The other
fields are optional.

| Field | Type | Default | Description |
| --- | --- | --- | --- |
| `terms` | array of strings | None (required) | The terms to search for. 1 to 1,000 terms. Each term has 1 to 4,127 characters. See [Terms](#terms). |
| `language` | string | `en` | The language code of the search. The values are in the `Language` enum in the [OpenAPI specification](../openapi/openapi.yaml#/paths/~1search/post). |
| `region` | string | `us` | The two-letter International Organization for Standardization (ISO) 3166-1 region code of the search. The values are in the `Region` enum in the [OpenAPI specification](../openapi/openapi.yaml#/paths/~1search/post). |
| `latitude` | number | None | The latitude of a more exact location, from -90 to 90. Send the `latitude` field together with the `longitude` field. See [Location](#location). |
| `longitude` | number | None | The longitude of a more exact location, from -180 to 180. Send the `longitude` field together with the `latitude` field. See [Location](#location). |
| `depth` | integer | `2` | The number of levels of results: `1`, `2`, or `3`. The cost of the search depends on the depth. See [Depth and cost](#depth-and-cost). |
| `fresh` | boolean | `false` | If `true`, AlsoAsked gets new results from Google instead of stored results. See [Fresh results](#fresh-results). |
| `async` | boolean | `false` | If `false`, the search is a synchronous search. If `true`, the search is an asynchronous search. See [Synchronous and asynchronous searches](#synchronous-and-asynchronous-searches). |
| `notify_webhooks` | boolean | `true` | If `true`, AlsoAsked sends webhook events for the search. See [Webhook events](#webhook-events). |

The AlsoAsked API checks the request body against the OpenAPI specification. If a field has a value that isn't allowed,
for example a language code that isn't in the `Language` enum, the API returns `422 Unprocessable Content` with the
error type `validation`. The `errors` field of the error body names the field. See
[Validation errors](./errors.md#validation-errors).

In the SDKs, the `terms` field is an argument of the method that performs a search, and the other fields are options:
named arguments in Python, the second argument in TypeScript, a `SearchOptions` object in PHP and .NET, methods of the
request that `perform_search()` returns in Rust, and a `*SearchOptions` struct after the terms in Go. The `latitude` and
`longitude` fields are one coordinates option. The `async` field has no option: to start an asynchronous search, call
the start method instead.

| Field | Python SDK | TypeScript SDK | PHP SDK | .NET SDK | Rust SDK | Go SDK |
| --- | --- | --- | --- | --- | --- | --- |
| `terms` | `terms` | `terms` | `terms` | `terms` | The argument of `perform_search()` | The `terms` argument |
| `language` | `language` | `language` | `language` | `Language` | `language()` | `Language` |
| `region` | `region` | `region` | `region` | `Region` | `region()` | `Region` |
| `latitude` and `longitude` | `coordinates` | `coordinates` | `coordinates` | `Coordinates` | `coordinates()` | `Coordinates` |
| `depth` | `depth` | `depth` | `depth` | `Depth` | `depth()` | `Depth` |
| `fresh` | `fresh` | `fresh` | `fresh` | `Fresh` | `fresh()` | `Fresh` |
| `async` | None: call `start_search` | None: call `startSearch` | None: call `startSearch` | None: call `StartSearchAsync` | None: call `start_search` | None: call `StartSearch` |
| `notify_webhooks` | `notify_webhooks` | `notifyWebhooks` | `notifyWebhooks` | `NotifyWebhooks` | `notify_webhooks()` | `NotifyWebhooks` |
| `Idempotency-Key` header | `idempotency_key` | `idempotencyKey` | `idempotencyKey` | `IdempotencyKey` | `idempotency_key()` | `IdempotencyKey` |

These rules also apply to the request body:

- To use the default value of a field, leave the field out. A field with the value `null` gets a `validation` error.
- The API ignores fields that it doesn't know, so a misspelled optional field, such as `asynch`, has no effect and no
  error. Check the spelling of the field names.
- Send the request body with the `Content-Type: application/json` header.

## Terms

The `terms` field in the `POST /v1.1/search` request body is an array of strings. The array has 1 to 1,000 terms, and
each term has 1 to 4,127 characters.

The API counts the length of a term in characters (Unicode code points), not in bytes.

Each term in the `terms` field must be different. If 2 terms are exactly the same, the API returns the status code
`422 Unprocessable Content` with the error type `validation`, and the `errors` field names the `terms` field. Terms are
case-sensitive: `How to brew coffee` and `how to brew coffee` are different terms, and AlsoAsked searches and charges
for both.

AlsoAsked removes whitespace (spaces, tabs, and line breaks) and invisible characters, such as a zero-width space, at
the start and at the end of each term. These are the characters that AlsoAsked removes: U+0000, U+0009 to U+000D,
U+0020, U+0085, U+00A0, U+00AD, U+034F, U+061C, U+115F, U+1160, U+1680, U+17B4, U+17B5, U+180E, U+2000 to U+200F,
U+2028, U+2029, U+202F, U+205F to U+2065, U+206A to U+206F, U+2800, U+3000, U+3164, U+FEFF, U+FFA0, U+1D159,
U+1D173 to U+1D17A, and U+E0020. If 2 terms are the same only after that, AlsoAsked searches the term once and
charges for the term once. For example, `how to brew coffee` and the same text with a space before it or after
it count as one term. The search then has one query for both terms, so it has fewer queries than the `terms` field of
your request. The API checks the length of a term, and whether 2 terms are exactly the same, before AlsoAsked removes
these characters.

A term must contain text other than whitespace and double quotes (`"`). If a term contains only whitespace, double
quotes, or invisible characters, the API returns `422 Unprocessable Content` with the error type `validation`, and
AlsoAsked searches for none of the terms and charges no credits. In the `errors` field of the error body, the `field`
field gives the index of the term, from 0. For example, the `field` field for the first term is `terms.0`. Single quotes
and curly quotes count as text.

The `queries` field of the search has one query for each unique term, in the order of the `terms` field. The `term`
field of each query has the term without the whitespace and the invisible characters at the start and at the end. To
match a query to a term of your request, remove those characters from your term first, or send terms that don't have
them.

## Location

The `language` field and the `region` field in the `POST /v1.1/search` request body set the language and the country of
the search. The default language code is `en`, and the default region code is `us`.

For a more exact location, add the `latitude` field and the `longitude` field to the request body:

- The `latitude` field is a number from -90 to 90.
- The `longitude` field is a number from -180 to 180.
- Send both fields or neither field. If the request body has only one of the 2 fields, the API returns
  `422 Unprocessable Content` with the error type `validation` and the message
  `latitude and longitude must be provided together.`
- The value `0` is a real coordinate. A value of `0` doesn't mean that the search has no location.
- AlsoAsked rounds the `latitude` field and the `longitude` field to 7 decimal places.

## Depth and cost

The `depth` field in the `POST /v1.1/search` request body sets the number of levels of results: `1`, `2`, or `3`. The
default depth is `2`.

The cost of a search is the number of unique terms without stored results, multiplied by the cost for the depth. A term
with stored results costs nothing, unless the `fresh` field is `true`. See [Fresh results](#fresh-results). On the live
API, the cost for each term is as follows:

| Depth | Cost for each term |
| --- | --- |
| `1` | 1 credit |
| `2` | 1 credit |
| `3` | 4 credits |

For example, a search with 3 unique terms, none with stored results, and a depth of `3` costs 12 credits. Depth `1` is
available on the API, but not on the AlsoAsked website. For details, see [Credits](./credits.md).

## Fresh results

The `fresh` field in the `POST /v1.1/search` request body controls stored results. The default value of the `fresh`
field is `false`, so AlsoAsked can use results that an earlier search by any account stored for the same term, language
code, region code, depth, and location. To get new results from Google instead, set the `fresh` field to `true`. For
the full rules, see [Searches with stored results](./how-a-search-runs.md#searches-with-stored-results).

On the live API, a term with stored results costs nothing when the `fresh` field is `false`. When the `fresh` field is
`true`, every term costs credits. For details, see [Credits](./credits.md).

## Synchronous and asynchronous searches

The `async` field in the `POST /v1.1/search` request body sets the mode of the search. The default value is `false`.

- If the `async` field is `false`, the search is a synchronous search. The API waits until the search is complete, or
  until the timeout, before it returns the response. The timeout is 90 seconds.
- If the `async` field is `true`, the search is an asynchronous search. The API returns the response immediately,
  without waiting for the search to finish.

For details, see [Synchronous and asynchronous searches](./searches.md).

## Webhook events

The `notify_webhooks` field in the `POST /v1.1/search` request body controls webhook events for the search. The default
value is `true`. AlsoAsked sends webhook events for synchronous searches and asynchronous searches, if the
`notify_webhooks` field is `true`. If you don't want webhook events for a search, set the `notify_webhooks` field to
`false`. On the live API, AlsoAsked sends webhook events only if your account has a Pro plan. For details, see
[Webhooks](./webhooks.md).

## Idempotency key

The `Idempotency-Key` header of a `POST /v1.1/search` request lets you send the search again safely after a lost
response. Send a new random value, such as a version 4 universally unique identifier (UUID), for each search. If you
send the same request with the same idempotency key within 24 hours, the API returns the search that the first request
created, and AlsoAsked doesn't charge credits again. The `Idempotency-Key` header is optional. For details, see
[Retry a search safely](./retry-a-search-safely.md).

## Result

If the AlsoAsked API accepts the search, the API returns the status code `200 OK`. The response body contains the
search, with the same fields as the `GET /v1.1/search/{searchId}` response. The `id` field contains the ID of the
search, and the `status` field contains the status of the search.

The `queries` field is `null` until the search is complete. A search is complete when its status is `success`,
`no_results`, or `error`. Then the `queries` field contains one query for each unique term. Each query has the status
of its term and the results. A search with the status `success` can have terms with the status `no_results` or `error`,
and AlsoAsked refunds the credits of those terms. For all fields in the response body, and an example response body for
this request, see [Search results](./search-results.md#example).

To get the search later, send a request to the `GET /v1.1/search/{searchId}` endpoint with the `id` field from the
response. See
[Manage your search history](./search-history.md).

## If there is a problem

If the AlsoAsked API can't perform the search, the API returns an error response. The `status` field of the error body
contains the error type.

With an SDK, the SDK raises an error class for each error type in this table, and sends the request again itself
for the rows that are safe to retry. See [Error classes in the SDKs](./errors.md#error-classes-in-the-sdks).

| Problem | Cause | What to do |
| --- | --- | --- |
| Status code `400 Bad Request`, error type `invalid_body` | The request body isn't valid JSON. | Send a request body that's valid JSON. A body that's valid JSON but has the wrong fields or types gets the error type `validation` instead. |
| Status code `401 Unauthorized`, error type `missing_api_key` | The request doesn't have the `X-Api-Key` header. | Put your API key in the `X-Api-Key` header. See [Authenticate requests](./authentication.md). |
| Status code `401 Unauthorized`, error type `api_access_disabled` | AlsoAsked turned off API access for your account. | Contact AlsoAsked support at `support@alsoasked.com`. |
| Status code `402 Payment Required`, error type `insufficient_plan` | You sent the request to the live API, and your account doesn't have a Pro plan. | Change your plan to Pro, or use the sandbox API. See [Sandbox API](./sandbox.md). |
| Status code `402 Payment Required`, error type `insufficient_credits` | Your account doesn't have enough credits for the search. | Check the credits in your account, or perform the search with fewer terms or a lower depth. See [Credits](./credits.md). |
| Status code `403 Forbidden`, error type `invalid_api_key` | The `X-Api-Key` header is empty, its value isn't a valid API key, or the API key is for the other API. | Check the API key. See [Authenticate requests](./authentication.md). |
| Status code `409 Conflict`, error type `idempotency_key_in_progress` | An earlier request with the same `Idempotency-Key` header is still creating the search. | Wait until the time in the `Retry-After` header, then send the same request with the same idempotency key again. See [Retry a search safely](./retry-a-search-safely.md). |
| Status code `422 Unprocessable Content`, error type `validation`, `field` is `terms` | The `terms` field is missing, has no terms or more than 1,000 terms, or has 2 terms that are exactly the same. The `message` field says which. | Correct the `terms` field. AlsoAsked charges no credits for the request. |
| Status code `422 Unprocessable Content`, error type `validation`, `field` is `terms.N` | The term at index `N` (from 0) isn't valid, for example because it contains only whitespace, double quotes, or invisible characters, or has more than 4,127 characters. | Remove or correct the term. AlsoAsked charges no credits for the request. |
| Status code `422 Unprocessable Content`, error type `validation`, `field` is `latitude` or `longitude` | The request body has the `latitude` field or the `longitude` field, but not both. The `field` field names the missing one. | Send both fields, or remove both fields. |
| Status code `422 Unprocessable Content`, error type `validation`, `field` is `Content-Type` | The request doesn't have the `Content-Type: application/json` header. | Add the header. |
| Status code `422 Unprocessable Content`, error type `validation`, `field` is `Idempotency-Key` | The value of the `Idempotency-Key` header isn't valid. | Send 1 to 255 visible American Standard Code for Information Interchange (ASCII) characters, other than `"`, `,`, and `\`. See [Idempotency key format](./retry-a-search-safely.md#idempotency-key-format). |
| Status code `422 Unprocessable Content`, error type `idempotency_key_mismatch` | An earlier request used the same `Idempotency-Key` header for a different search. | Use a new idempotency key for each search. AlsoAsked charges no credits for the request. |
| Status code `422 Unprocessable Content`, error type `validation`, other `field` | A field has a value that the OpenAPI specification doesn't allow, for example a language code that isn't in the `Language` enum. | Correct the field that the `field` field names. |
| Status code `429 Too Many Requests` | You sent more requests than the rate limit allows. | Wait until the time in the `Retry-After` header, then send the request again. See [Rate limits](./rate-limits.md). |
| Status code `500 Internal Server Error`, error type `internal_server` | An error happened in AlsoAsked. | Send the request again. AlsoAsked refunded the credits of every term that wasn't complete. See [Internal server errors](./errors.md#internal-server-errors). |
| Status code `500 Internal Server Error` without an error type, or no response | An unexpected error in AlsoAsked or the network. | If you sent the `Idempotency-Key` header, send the same request with the same idempotency key again. See [Retry a search safely](./retry-a-search-safely.md). Otherwise, check your search history before you send the request again, because AlsoAsked may have recorded the search. See [Find a search after a lost response](./search-history.md#find-a-search-after-a-lost-response). |

For all error types, see [Errors](./errors.md).

## Related

- [Synchronous and asynchronous searches](./searches.md)
- [Retry a search safely](./retry-a-search-safely.md)
- [Search results](./search-results.md)
- [Manage your search history](./search-history.md)
- [Credits](./credits.md)
- [Webhooks](./webhooks.md)
- [Errors](./errors.md)
- [OpenAPI specification](../openapi/openapi.yaml)
