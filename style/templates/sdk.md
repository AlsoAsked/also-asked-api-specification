---
title: <Language> SDK                # for example: Python SDK
description: <One sentence: install the SDK, configure the client, and what this page lists for the language.>
type: reference
---

# <Language> SDK

<Two sentences: the package, what the SDK does for you, and where its source code is. Name the package in the first
sentence, so the page is correct on its own. Link to [Official SDKs](./sdks.md) for the other languages.>

<!-- Every SDK page has these sections, in this order, with these headings, so a reader finds the same fact in the same
place on each page. A heading never ends with "<Language> SDK": the page is about one SDK, so its sections aren't
language sections. Every code block is a snippet or a contract table that the snippet script fills; write settings
and short commands as inline code. Don't repeat what the README or the doc comments say: link to the guide page
that shows a call in use. -->

## Install the SDK

<!-- contract: <language>/install -->
<!-- contract:end -->

<A first search: the `quickstart` snippet, then one sentence that links to the Quickstart.>

## Create a client

<The environment variables, the environment check, how long a client lives, and how to close it. Link to the
`configuration` example, which the README shows.>

## Methods

<!-- contract: <language>/methods -->
<!-- contract:end -->

## Wait for a search

<What the search call does while it waits, the check schedule, the wait timeout, and starting a search to collect it
later: the `start_and_wait` and `wait_timeout` snippets.>

## Retries, timeouts, and deadlines

<What the SDK retries, and the language's own way to stop a call: the `timeouts_and_cancellation` snippet.>

<!-- contract: <language>/options -->
<!-- contract:end -->

<!-- contract: <language>/blocking -->
<!-- contract:end -->

## Errors

<The `catch_errors` snippet, then what to do for the classes that need a decision.>

<!-- contract: <language>/errors -->
<!-- contract:end -->

## Webhooks in your framework

<The `verify_webhook` snippet, then for each framework the handler in the SDK's examples, the body limit, and the
literal setting that raises it.>

## Queue jobs and large searches

<The `queue_job` snippet, the size of a large search, and the memory it takes to read it.>

## HTTP client and network

<The `custom_http_client` snippet, then redirects, proxies, certificate authorities, compression, and the largest
request body.>

## Runtimes and deployment

<The language's own facts: runtimes, frameworks, serverless (the `serverless` snippet), processes and threads.>

## Testing

<The sandbox and its test terms, then the `testing` snippet: a mock HTTP client and a signed webhook event.>

## Versions and support

<The current version, what a minor and a major version can change, and links: the repository, the examples, the
changelog, and the security policy.>

## Related

- [Official SDKs](./sdks.md)
