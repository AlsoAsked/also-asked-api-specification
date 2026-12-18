---
title: Retry a search safely
description: Send a search again after a lost response without paying twice, with the AlsoAsked SDKs or the Idempotency-Key header of POST /v1.1/search.
type: task
---

# Retry a search safely

If a request to `POST /v1.1/search` gets no response, you can't tell if AlsoAsked created and charged the search. To
send the request again without the risk of paying twice, send an idempotency key in the `Idempotency-Key` header. If
AlsoAsked already created the search, a repeated request with the same key returns that search and doesn't charge
credits again.

## Before you start

- You need an API key. See [Authenticate requests](./authentication.md).
- Your code needs a way to make a random value for each search, for example a version 4 universally unique identifier
  (UUID). Most programming languages have one, and each SDK has a method that makes one.

## Steps

To perform a search that you can send again safely, do the following steps:

1. Make a new idempotency key for the search, for example `8e03978e-40d5-43e8-bc93-6894a57f9324`. Store the
   idempotency key with the terms of the search, so you can use the same idempotency key again.
2. Send the search to `POST https://alsoaskedapi.com/v1.1/search` with the idempotency key in the `Idempotency-Key`
   header.
3. If you get no response, or a `409 Conflict`, `500 Internal Server Error`, `502 Bad Gateway`,
   `503 Service Unavailable`, or `504 Gateway Timeout` response, send the same request again with the same idempotency
   key. Send the same request body. You can change the `async` field.
4. For the next search, make a new idempotency key. Don't use an idempotency key for more than one search.

The SDKs do steps 1 and 3 for you. Each SDK sends every search with an idempotency key, and when a search gets one of
these responses or no response, the SDK sends it again with the same idempotency key. After no response or a `5xx`
response other than `525` or `526`, it sends the search again up to its retry limit, 2 times by default. After a
`409 Conflict` response, it waits for the time in the `Retry-After` header, at least 1 second, and twice as long after
each further `409 Conflict` response, up to 30 seconds. Then it sends the search again without counting a retry, until
the wait for the search ends, or for 15 seconds when it starts a search without waiting for it. Make the idempotency key
yourself only when the search must survive a restart of your program, for example in a queue job: make it once, store it
with the job, and pass it each time the job runs.

### Store an idempotency key with the Python SDK

The `alsoasked` package's `new_idempotency_key` method makes an idempotency key, and the `idempotency_key` option sends
it. See [Python SDK](./sdk-python.md#queue-jobs-and-large-searches).

<!-- snippet: python/idempotency_key -->
```python
from alsoasked import AlsoAskedClient

terms = ["When to plant out broad beans?"]
with AlsoAskedClient.from_env() as client:
    # Once, when you create the job. Store it with the job.
    key = client.new_idempotency_key()

    # Each time the job runs. A repeat returns the search the key created and doesn't charge again.
    search = client.perform_search(terms, idempotency_key=key)
print(f"Search {search.id}: {search.status}")
```

### Store an idempotency key with the TypeScript SDK

The `alsoasked` package's `newIdempotencyKey` method makes an idempotency key, and the `idempotencyKey` option sends
it. See [TypeScript SDK](./sdk-typescript.md#queue-jobs-and-large-searches).

<!-- snippet: typescript/idempotency_key -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const terms = ['When to plant out broad beans?'];

// Once, when you create the job. Store it with the job.
const key = client.newIdempotencyKey();

// Each time the job runs. A repeat returns the search the key created and doesn't charge again.
const search = await client.performSearch(terms, { idempotencyKey: key });
console.log(`Search ${search.id}: ${search.status}`);
```

### Store an idempotency key with the PHP SDK

The `alsoasked/also-asked-php` package's `newIdempotencyKey` method makes an idempotency key, and the `idempotencyKey`
option sends it. See [PHP SDK](./sdk-php.md#queue-jobs-and-large-searches).

<!-- snippet: php/idempotency_key -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\SearchOptions;

$client = AlsoAskedClient::fromEnv();
$terms = ['When to plant out broad beans?'];

// Once, when you create the job. Store it with the job.
$key = $client->newIdempotencyKey();

// Each time the job runs. A repeat returns the search the key created and doesn't charge again.
$search = $client->performSearch($terms, new SearchOptions(idempotencyKey: $key));
echo "Search {$search->id}: {$search->status?->value}\n";
```

### Store an idempotency key with the .NET SDK

The `AlsoAsked` package's `NewIdempotencyKey` method makes an idempotency key, and the `IdempotencyKey` option sends
it. See [.NET SDK](./sdk-dotnet.md#queue-jobs-and-large-searches).

<!-- snippet: dotnet/idempotency_key -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
string[] terms = ["When to plant out broad beans?"];

// Once, when you create the job. Store it with the job.
var key = client.NewIdempotencyKey();

// Each time the job runs. A repeat returns the search the key created and doesn't charge again.
var search = await client.PerformSearchAsync(terms, new SearchOptions { IdempotencyKey = key });
Console.WriteLine($"Search {search.Id}: {search.Status}");
```

### Store an idempotency key with the Rust SDK

The `alsoasked` crate's `new_idempotency_key` method makes an idempotency key, and the `idempotency_key` method of the
request that `perform_search` returns sends it. See [Rust SDK](./sdk-rust.md#queue-jobs-and-large-searches).

<!-- snippet: rust/idempotency_key -->
```rust
use alsoasked::Client;

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let terms = ["When to plant out broad beans?"];

    // Once, when you create the job. Store it with the job.
    let key = client.new_idempotency_key();

    // Each time the job runs. A repeat returns the search the key created and doesn't charge again.
    let search = client
        .perform_search(terms)
        .idempotency_key(key.clone())
        .await?;
    if let Some(status) = &search.status {
        println!("Search {}: {status}", search.id);
    }
    Ok(())
}
```

### Store an idempotency key with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `NewIdempotencyKey` method makes an idempotency key, and the
`IdempotencyKey` field of `alsoasked.SearchOptions` sends it. See
[Go SDK](./sdk-go.md#queue-jobs-and-large-searches).

<!-- snippet: go/idempotency_key -->
```go
terms := []string{"When to plant out broad beans?"}

// Once, when you create the job. Store it with the job.
key := client.NewIdempotencyKey()

// Each time the job runs. A repeat returns the search the key created and doesn't charge again.
search, err := client.PerformSearch(context.Background(), terms, &alsoasked.SearchOptions{IdempotencyKey: key})
if err != nil {
	log.Fatal(err)
}
status := "unknown"
if search.Status != nil {
	status = string(*search.Status)
}
fmt.Printf("Search %s: %s\n", search.ID, status)
```

### Store an idempotency key with HTTP

Send the idempotency key in the `Idempotency-Key` header. Replace `YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request POST 'https://alsoaskedapi.com/v1.1/search' \
  --header 'Content-Type: application/json' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY' \
  --header 'Idempotency-Key: 8e03978e-40d5-43e8-bc93-6894a57f9324' \
  --data '{
    "terms": ["how to brew coffee", "how to brew tea"],
    "language": "en",
    "region": "us",
    "depth": 2,
    "async": true
  }'
```

To send the search again, send the same command.

## Send a search again after an unknown outcome

When an SDK uses up its retries and no response showed whether AlsoAsked created the search, it raises an outcome
unknown error: `SearchOutcomeUnknownError` in Python, TypeScript, and Go, `SearchOutcomeUnknownException` in PHP and
.NET, and an error of the kind `ErrorKind::SearchOutcomeUnknown` in Rust. The error has the idempotency key and the
inputs of the search. To get the search without paying twice, send the search again with them within 24 hours of the
first request. If AlsoAsked created the search, you get that search, and if it didn't, AlsoAsked performs it now.

### Send a search again with the Python SDK

In the `alsoasked` package, the error's `idempotency_key` and `search_inputs` fields hold what to send again. See
[Python SDK](./sdk-python.md#errors).

<!-- snippet: python/safe_resend -->
```python
"""Resend an ambiguous POST with the same key and inputs after SearchOutcomeUnknownError."""

import alsoasked
from alsoasked import AlsoAskedClient

terms = ["When to plant out broad beans?"]
# Production: leave max_retries at its default; 0 shows the unknown outcome at once.
with AlsoAskedClient.from_env(max_retries=0) as client:
    try:
        search = client.perform_search(terms)
    except alsoasked.SearchOutcomeUnknownError as error:
        print("Outcome unknown; resending with the same key")
        search = client.perform_search(
            error.search_inputs.terms,
            language=error.search_inputs.language,
            region=error.search_inputs.region,
            depth=error.search_inputs.depth,
            fresh=error.search_inputs.fresh,
            notify_webhooks=error.search_inputs.notify_webhooks,
            coordinates=error.search_inputs.coordinates,
            idempotency_key=error.idempotency_key,
        )
    print(f"Search {search.id}: {search.status}")
```

### Send a search again with the TypeScript SDK

In the `alsoasked` package, the error's `idempotencyKey` and `searchInputs` fields hold what to send again. See
[TypeScript SDK](./sdk-typescript.md#errors).

<!-- snippet: typescript/safe_resend -->
```ts
import { AlsoAskedClient, SearchOutcomeUnknownError } from 'alsoasked';

const terms = ['When to plant out broad beans?'];
// Production: leave `maxRetries` at its default; 0 shows the unknown outcome at once.
const client = AlsoAskedClient.fromEnv({ maxRetries: 0 });

let search;
try {
  search = await client.performSearch(terms);
} catch (error) {
  if (!(error instanceof SearchOutcomeUnknownError)) {
    throw error;
  }
  console.log('Outcome unknown; resending with the same key');
  // The same terms in the same order, the same options and the key, before `error.retryBefore`.
  search = await client.performSearch(error.searchInputs.terms, {
    ...error.searchInputs.options,
    idempotencyKey: error.idempotencyKey,
  });
}
console.log(`Search ${search.id}: ${search.status}`);
```

### Send a search again with the PHP SDK

In the `alsoasked/also-asked-php` package, the exception's `idempotencyKey` and `searchInputs` fields hold what to send
again. See [PHP SDK](./sdk-php.md#errors).

<!-- snippet: php/safe_resend -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Exception\SearchOutcomeUnknownException;
use AlsoAsked\Api\SearchOptions;

// Production: leave maxRetries at its default; 0 shows the unknown outcome at once.
$client = AlsoAskedClient::fromEnv(maxRetries: 0);

try {
    $search = $client->performSearch(['When to plant out broad beans?']);
} catch (SearchOutcomeUnknownException $e) {
    // The key replays the search for 24 hours; after that a resend would start, and charge, a new one.
    if (new DateTimeImmutable() >= $e->retryBefore) {
        throw $e;
    }
    echo "Outcome unknown; resending with the same key\n";
    $sent = $e->searchInputs->options;
    $search = $client->performSearch(
        $e->searchInputs->terms,
        new SearchOptions(
            language: $sent?->language,
            region: $sent?->region,
            depth: $sent?->depth,
            fresh: $sent?->fresh,
            notifyWebhooks: $sent?->notifyWebhooks,
            coordinates: $sent?->coordinates,
            idempotencyKey: $e->idempotencyKey,
        ),
    );
}
echo "Search {$search->id}: {$search->status?->value}\n";
```

### Send a search again with the .NET SDK

In the `AlsoAsked` package, the `IdempotencyKey` and `SearchInputs` of the exception hold what to send again.
`SearchInputs.Options` is a copy of the options without the idempotency key, so set `IdempotencyKey` on that copy. See
[.NET SDK](./sdk-dotnet.md#errors).

<!-- snippet: dotnet/safe_resend -->
```csharp
using AlsoAsked;

string[] terms = ["When to plant out broad beans?"];

// Production: leave MaxRetries at its default; 0 shows the unknown outcome at once.
var clientOptions = new AlsoAskedClientOptions { MaxRetries = 0 };
var client = AlsoAskedClient.FromEnvironmentVariables(clientOptions);

Search search;
try
{
    search = await client.PerformSearchAsync(terms);
}
catch (SearchOutcomeUnknownException e)
{
    Console.WriteLine("Outcome unknown; resending with the same key");
    // Same terms in the same order, the same options and the error's key, before e.RetryBefore. The options the
    // error carries are a copy without the key, so set it on that copy.
    var options = e.SearchInputs.Options;
    options.IdempotencyKey = e.IdempotencyKey;
    search = await client.PerformSearchAsync(e.SearchInputs.Terms, options);
}
Console.WriteLine($"Search {search.Id}: {search.Status}");
```

### Send a search again with the Rust SDK

In the `alsoasked` crate, the error's `idempotency_key()` and `search_inputs()` methods return what to send again, and
`Client::resend` sends it. After `start_search`, use `Client::resend_start` instead. The example also uses the `jiff`
crate. See [Rust SDK](./sdk-rust.md#errors).

<!-- snippet: rust/safe_resend -->
```rust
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
    // Production: leave max_retries at its default; 0 shows the unknown outcome at once.
    let client = builder.max_retries(0).build()?;
    let terms = ["When to plant out broad beans?"];

    let search = match client.perform_search(terms).await {
        Ok(search) => search,
        Err(error) if error.kind() == ErrorKind::SearchOutcomeUnknown => {
            println!("Outcome unknown; resending with the same key");
            // For an unknown outcome from start_search, call
            // client.resend_start(inputs, key.clone()) instead.
            let inputs = error
                .search_inputs()
                .ok_or_else(|| std::io::Error::other("the error didn't carry the search inputs"))?;
            let key = error
                .idempotency_key()
                .ok_or_else(|| std::io::Error::other("the error didn't carry the key"))?;
            if error
                .retry_before()
                .is_some_and(|when| when < jiff::Timestamp::now())
            {
                return Err(error.into());
            }
            client.resend(inputs, key.clone()).await?
        }
        Err(error) => return Err(error.into()),
    };
    let status = search.status.as_ref().map_or("unknown", |s| s.as_str());
    println!("Search {}: {}", search.id, status);
    Ok(())
}
```

### Send a search again with the Go SDK

In the `github.com/AlsoAsked/also-asked-go` module, the error's `IdempotencyKey` and `SearchInputs` fields hold what to
send again. Match the error with `errors.AsType[*alsoasked.SearchOutcomeUnknownError]`. See
[Go SDK](./sdk-go.md#errors).

<!-- snippet: go/safe_resend -->
```go
// Production: leave WithMaxRetries at its default of 2; 0 shows the unknown outcome at once.
client, err := alsoasked.NewClientFromEnv(alsoasked.WithMaxRetries(0))
if err != nil {
	log.Fatal(err)
}
ctx := context.Background()

search, err := client.PerformSearch(ctx, []string{"When to plant out broad beans?"}, nil)
if unknown, ok := errors.AsType[*alsoasked.SearchOutcomeUnknownError](err); ok {
	fmt.Println("Outcome unknown; resending with the same key")
	// The same terms in the same order, the same options and the key, before unknown.RetryBefore.
	options := unknown.SearchInputs.Options
	options.IdempotencyKey = unknown.IdempotencyKey
	search, err = client.PerformSearch(ctx, unknown.SearchInputs.Terms, &options)
}
if err != nil {
	log.Fatal(err)
}
status := "unknown"
if search.Status != nil {
	status = string(*search.Status)
}
fmt.Printf("Search %s: %s\n", search.ID, status)
```

### Send a search again with HTTP

Send the same request to `POST /v1.1/search` again, with the same `Idempotency-Key` header and the same request body.

## Result

The first request with an idempotency key creates the search and returns the status code `200 OK`, as a request
without the `Idempotency-Key` header does.

A repeated request with the same idempotency key returns the status code `200 OK` and the search that the first request
created, with the `Idempotent-Replayed: true` header:

- The response body is the search as it is now, in the same format as the response of `POST /v1.1/search`. The `id`
  field is the ID of the search that the first request created.
- AlsoAsked doesn't charge credits again, doesn't start the search again, and doesn't send webhook events again.
- If the `async` field of the repeated request is `false`, the API waits until the search is complete, for a maximum of
  90 seconds, as for a synchronous search. If the `async` field is `true`, the API returns the response immediately.
- If you deleted the search, the response has the search with the `deleted` field set to `true`.

## Idempotency key format

The value of the `Idempotency-Key` header in a `POST /v1.1/search` request is 1 to 255 characters. Each character is a
visible American Standard Code for Information Interchange (ASCII) character, other than a double quote (`"`), a comma
(`,`), or a backslash (`\`). Letters, digits, and the characters `-`, `_`, `.`, and `:` are all allowed.

You can put the idempotency key in double quotes, as in the HTTP structured field format: `abc` and `"abc"` are the
same idempotency key. Send the `Idempotency-Key` header once in each request.

If the idempotency key isn't valid, the API returns `422 Unprocessable Content` with the error type `validation`, and
the `field` field of the error is `Idempotency-Key`. AlsoAsked doesn't create or charge a search.

## Which requests share an idempotency key

An idempotency key belongs to the account of the API key, and to the API that you send the request to:

- Every API key of your account shares the same idempotency keys. You can send the repeated request with another API
  key of the same account.
- Each team member has their own idempotency keys. The same idempotency key from 2 team members creates 2 searches.
- The live API and the sandbox API have separate idempotency keys. The same idempotency key on both APIs creates 2
  searches.

## How long AlsoAsked keeps an idempotency key

AlsoAsked keeps an idempotency key for 24 hours after the first request that used the idempotency key. After 24 hours,
a request with the same idempotency key creates a new search and charges credits for the new search.

If the first request stopped before AlsoAsked created the search, a later request with the same idempotency key
performs the search, and the 24 hours start again from that later request.

## What counts as the same request

A repeated request must ask for the same search as the first request. AlsoAsked compares these parts of the request:

- The API version in the URL, for example `v1.1`.
- The `terms`, `language`, `region`, `latitude`, `longitude`, `depth`, `fresh`, and `notify_webhooks` fields of the
  request body.

AlsoAsked compares the search that each request asks for, not the text of the request body:

- A field that you leave out has its default value. A request without the `depth` field and a request with
  `"depth": 2` ask for the same search.
- Each term counts without the whitespace and the invisible characters at the start and at the end, and each unique
  term counts once. See [Terms](./perform-a-search.md#terms).
- The order of the terms counts.
- The `async` field doesn't count. A repeated request can set a different value in the `async` field, for example
  `true` to get the response immediately after a synchronous request timed out.

If a request with the same idempotency key asks for a different search, the API returns `422 Unprocessable Content`
with the error type `idempotency_key_mismatch`. AlsoAsked doesn't create or charge a search. Use a new idempotency key
for a different search.

## When the first request failed

What a repeated request does depends on how far the first request got:

- **The first request failed before AlsoAsked created the search**, for example with a `402 Payment Required`, a
  `422 Unprocessable Content`, or a `500 Internal Server Error` response. AlsoAsked didn't charge credits, so a repeated
  request with the same idempotency key performs the search.
- **AlsoAsked created the search.** A repeated request with the same idempotency key returns that search, whatever its
  status, also when the first request got a `500 Internal Server Error` response. If every term of the search failed
  with the status `error`, AlsoAsked refunded the credits of every term, and the repeated request returns the search
  with the status `error`. To perform the search again, use a new idempotency key.

An idempotency key belongs to one search. After AlsoAsked creates a search with an idempotency key, the idempotency key
always returns that search, until AlsoAsked deletes the idempotency key after 24 hours.

## If there is a problem

With an SDK, the SDK raises an error class for each error type in this table, and sends the request again itself
for the rows that are safe to retry. See [Error classes in the SDKs](./errors.md#error-classes-in-the-sdks).

| Problem | Cause | What to do |
| --- | --- | --- |
| Status code `409 Conflict`, error type `idempotency_key_in_progress` | An earlier request with the same idempotency key is still creating the search. This usually takes less than a second. If the earlier request stopped before it created the search, the idempotency key stays in use for up to 6 minutes. | Wait until the time in the `Retry-After` header, then send the same request with the same idempotency key again. The `Retry-After` header is always 1 second after the response, however long the idempotency key stays in use, so you can get `409 Conflict` again. Repeat until you get another response. |
| Status code `422 Unprocessable Content`, error type `idempotency_key_mismatch` | An earlier request in the last 24 hours used the same idempotency key for a different search. See [What counts as the same request](#what-counts-as-the-same-request). | Use a new idempotency key for each search. |
| Status code `422 Unprocessable Content`, error type `validation`, `field` is `Idempotency-Key` | The value of the `Idempotency-Key` header isn't valid, or the request has more than one `Idempotency-Key` header. See [Idempotency key format](#idempotency-key-format). | Send one `Idempotency-Key` header with 1 to 255 allowed characters. |
| A repeated request returns a search with the status `error` | Every term of the search that the first request created failed. AlsoAsked refunded the credits of every term. | To perform the search again, send the request with a new idempotency key. |
| A repeated request creates a new search | The idempotency key is older than 24 hours, the first request failed before AlsoAsked created the search, or the request went to the other API or came from another account. | Check the API, the API key, and the time of the first request. See [Which requests share an idempotency key](#which-requests-share-an-idempotency-key). |

For all error types, see [Errors](./errors.md).

## Related

- [Perform a search](./perform-a-search.md)
- [Synchronous and asynchronous searches](./searches.md)
- [Find a search after a lost response](./search-history.md#find-a-search-after-a-lost-response)
- [Errors](./errors.md)
- [OpenAPI specification](../openapi/openapi.yaml)
