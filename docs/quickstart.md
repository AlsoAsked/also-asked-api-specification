---
title: Quickstart
description: Create a sandbox API key, install the AlsoAsked SDK for Python, TypeScript, or PHP, perform your first search on the sandbox API, and read the results.
type: quickstart
---

# Quickstart

In this quickstart, you perform your first search on the AlsoAsked sandbox API with an official AlsoAsked SDK, and
read the results. There's an SDK for Python, for TypeScript, and for PHP. The quickstart takes about 5 minutes. Any
AlsoAsked account can use the sandbox API, so you don't need a Pro plan, and the search doesn't use the credits of your
plan.

To send the HTTP requests yourself instead, for example with `curl` or from another language, see
[Quickstart with HTTP](./quickstart-http.md).

## Before you start

- You need an AlsoAsked account. Any plan works for the sandbox API.
- You need Python, Node.js, or PHP with Composer. Step 2 gives the versions that each SDK needs.

The sandbox API returns test results, not real results from Google. A search on the sandbox API uses sandbox credits,
which are separate from the credits of your plan. For details, see [Sandbox API](./sandbox.md).

## 1. Create a sandbox API key

The sandbox API accepts only a sandbox API key. A sandbox API key starts with `aa-sandbox-`. To create a sandbox API key
on the AlsoAsked website, do the following steps:

1. Sign in to AlsoAsked, and go to the [**API keys** page](https://alsoasked.com/developer/keys).
2. Select **Create API key**.
3. In the **Name** field, enter a name for the API key. The name is for your reference only.
4. In the **Environment** field, choose **Sandbox**.
5. Select **Create key**.
6. Copy the API key, and store it in a safe place. AlsoAsked shows the API key only once.

Keep your sandbox API key secret. Don't put an API key in code that runs in a web browser or in a mobile app, and don't
commit an API key to a code repository. For details, see [Authenticate requests](./authentication.md).

## 2. Install an SDK

Install the SDK for your language in a new project folder.

### Install the Python SDK

The Python SDK is the `alsoasked` package on PyPI. Install it in a virtual environment: create one with
`python3 -m venv .venv`, and start it with `source .venv/bin/activate`.

<!-- contract: python/install -->

```sh
pip install alsoasked
```

The SDK needs Python 3.11 or later.

<!-- contract:end -->

### Install the TypeScript SDK

The TypeScript SDK is the `alsoasked` package on npm. In the new folder, run `npm init -y` first, so that npm
installs the package in that folder.

<!-- contract: typescript/install -->

```sh
npm install alsoasked
```

The SDK needs Node.js 22.12 or later, Bun, Deno or Cloudflare Workers; TypeScript 5.0 or later for the types.

<!-- contract:end -->

### Install the PHP SDK

The PHP SDK is the `alsoasked/also-asked-php` package on Packagist. It sends its requests with an HTTP client, so the
command installs Guzzle too.

<!-- contract: php/install -->

```sh
composer require alsoasked/also-asked-php guzzlehttp/guzzle
```

The SDK needs PHP 8.3 or later, with Guzzle or symfony/http-client.

<!-- contract:end -->

## 3. Set your API key

The SDK reads your API key from the `ALSOASKED_API_KEY` environment variable. In the terminal where you run the code,
set the environment variable to your sandbox API key. Replace `YOUR_SANDBOX_API_KEY` with your sandbox API key:

```sh
export ALSOASKED_API_KEY='YOUR_SANDBOX_API_KEY'
```

The SDK picks the API from the prefix of the API key, so a sandbox API key sends each request to the sandbox API.

## 4. Perform a search

The following code performs a search for 1 term, `how to brew coffee`, in English, for the United Kingdom, with the
default depth of `2`. The SDK waits until the search is complete, then the code prints each question in the results.
On the sandbox API, a search is complete after 3 to 9 seconds. This search costs 1 sandbox credit. For details, see
[Credits](./credits.md).

### Perform a search with the Python SDK

This code uses the `alsoasked` package. Save the code in a file named `quickstart.py`, and run `python quickstart.py`.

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

### Perform a search with the TypeScript SDK

This code uses the `alsoasked` package. Save the code in a file named `quickstart.mjs`, and run `node quickstart.mjs`.

<!-- snippet: typescript/quickstart -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const search = await client.performSearch('how to brew coffee', { language: 'en', region: 'gb' });

for (const query of search.queries) {
  console.log(query.term);
  if (!query.isSuccess) {
    console.log(`  status: ${query.status}`);
  }
  for (const result of query.resultsDepthFirst()) {
    console.log(`  ${result.question}`);
  }
}
console.log(`Credits left: ${search.meta?.credits ?? 'unknown'}`);
```

### Perform a search with the PHP SDK

This code uses the `alsoasked/also-asked-php` package. Save the code in a file named `quickstart.php`, after a first
line with `<?php` and a second line with `require __DIR__ . '/vendor/autoload.php';`. Then run `php quickstart.php`.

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

## 5. Read the results

The search has one query for each unique term. Each query has the term, the status of the term, and the results of the
term:

- The status of a query is `success`, `no_results`, or `error`. Only a query with the status `success` has results.
- Each result has a question that Google shows for the term, an excerpt of the answer, and the child results of the
  result. A child result has the same fields as a top-level result.
- The depth-first helper of a query visits each result, then its child results, in the order that Google shows them.

On the sandbox API, the questions and the answers are placeholder text in Latin. The search has 4 top-level results,
each with 6 to 10 child results. On the live API, the results are the questions and the answers that Google shows.

Each SDK names the fields in the casing of its language: for example, the `answer_excerpt` field is `answer_excerpt` in
Python and `answerExcerpt` in TypeScript and PHP. For all the fields of the search, the query, and the result, see
[Search results](./search-results.md).

## Next steps

- **Move to the live API.** The live API gets real results from Google and uses the credits of your plan. To use the
  live API, your account needs a Pro plan and a live API key, which starts with `aa-live-`. Set the `ALSOASKED_API_KEY`
  environment variable to your live API key, and the SDK sends each request to the live API. See
  [AlsoAsked API overview](./overview.md) and [Authenticate requests](./authentication.md).
- **Read the page of your SDK.** Learn how the SDK waits for a search, what it retries, and the error classes that it
  raises. See [Python SDK](./sdk-python.md), [TypeScript SDK](./sdk-typescript.md), or [PHP SDK](./sdk-php.md).
- **Choose more options for a search.** Set a more exact location, get fresh results, or perform a search with more
  terms. See [Perform a search](./perform-a-search.md).
- **Get a search again.** List your searches, and get a search with its results by its ID. See
  [Manage your search history](./search-history.md).
- **Receive webhook events.** AlsoAsked can send webhook events to your webhook endpoints when a search is complete.
  See [Webhooks](./webhooks.md).
- **Test more cases on the sandbox API.** Add a test term such as `[error]` or `[no_results]` to the terms, so that a
  term fails or has no results. See [Sandbox API](./sandbox.md).
- **Search many terms.** Learn how to search thousands of terms and collect every result. See
  [Search many terms](./bulk-searches.md).
