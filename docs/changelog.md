---
title: Changelog
description: Find the changes to the AlsoAsked API, with the date of each change.
type: reference
---

# Changelog

This page lists the changes to the AlsoAsked API. The newest changes are first.

## 2026-12-18

- The documentation now covers the official AlsoAsked SDKs for .NET, Rust, and Go: version 2 of `AlsoAsked` on NuGet, `alsoasked` on crates.io, and the `github.com/AlsoAsked/also-asked-go` Go module. The guide pages and the API reference show the code for each of the 6 SDKs. See [Official SDKs](./sdks.md), and for version 1 of the .NET SDK, [Upgrade from version 1](./sdk-dotnet.md#upgrade-from-version-1).
- The documentation now covers the new major versions of the Python SDK (version 2), the TypeScript SDK (version 2), and the PHP SDK (version 3). In each, the request timeout now limits the whole of each request, the response body included, and is 130 seconds by default; a webhook event in the `v1` format raises the malformed body error; and the deleted helper of a search is gone, so read the `deleted` field. Version 3 of the PHP SDK installs Guzzle with the SDK. For the other changes and how to upgrade, see the "Upgrade from version" sections of [Python SDK](./sdk-python.md#upgrade-from-version-1), [TypeScript SDK](./sdk-typescript.md#upgrade-from-version-1), and [PHP SDK](./sdk-php.md#upgrade-from-version-2).

## 2026-12-13

- The documentation now covers the official AlsoAsked SDKs for API `v1.1`: `alsoasked` for Python on PyPI, `alsoasked` for TypeScript on npm, and version 2 of `alsoasked/also-asked-php` for PHP on Packagist. Version 1 of the PHP SDK used API `v1`; to move from it, see [PHP SDK](./sdk-php.md). Each SDK waits for a search, creates each search once with an idempotency key, retries what's safe to retry, and verifies webhook events. The guide pages and the API reference now show the code for each SDK first, then the HTTP request. The quickstart now uses an SDK, and the quickstart with `curl` is now [Quickstart with HTTP](./quickstart-http.md). See [Official SDKs](./sdks.md).

## 2026-12-06

- The `region` field no longer accepts `cu` (Cuba) or `kp` (North Korea), on API `v1` and `v1.1`, the same as the AlsoAsked website. A search with either region now gets a `422 Unprocessable Content` response with the error type `validation`, and AlsoAsked doesn't charge credits. Before this change, AlsoAsked charged for and performed the search. A search in your search history that has either region still shows it. See [Location](./perform-a-search.md#location).
- A `POST` request no longer acts as another method when it names one in the `X-HTTP-Method-Override` header or in a `_method` field. Such a request now gets a `405 Method Not Allowed` response with the error type `method_not_allowed`, if the endpoint doesn't accept `POST`. Before this change, a `POST` request to `/v1.1/search/{searchId}` with `_method=DELETE` deleted the search. See [Error types](./errors.md#error-types).
- The AlsoAsked API hosts now answer only the endpoints of the AlsoAsked API. A request for any other path, such as `/robots.txt`, `/favicon.ico`, or `/healthcheck`, now gets a `404 Not Found` response with the error type `unknown_endpoint` and the rate limit headers. Before this change, these paths returned files or pages of the AlsoAsked website. See [Error types](./errors.md#error-types).
- If you send a synchronous search again with the same idempotency key and the wait for the search fails, the `POST /v1.1/search` endpoint now returns a `500 Internal Server Error` response without the `status` field. AlsoAsked charged the search when the first request created it, and the search keeps running, so send the request again with the same idempotency key. Before this change, the response had the error type `internal_server`, which means that AlsoAsked refunded the credits. See [Retry a search safely](./retry-a-search-safely.md).
- A response from your webhook endpoint with a body larger than 1 MB now fails the attempt also when the response has no `Content-Length` header. Before this change, AlsoAsked cut such a response off at 1 MB and counted the attempt as delivered. See [Respond to a webhook event](./webhooks.md#respond-to-a-webhook-event).

## 2026-12-04
- The body of a webhook event now has the `event_type` and `environment` fields after the `event_id` field, with the same values as the `X-AlsoAsked-Webhook-Event` and `X-AlsoAsked-Environment` headers. The signature covers the body, so you can trust these fields. This change applies to the `v1.1` format only. See [Webhook request](./webhooks.md#webhook-request).
- A request whose body isn't valid JSON now gets a `400 Bad Request` response with the error type `invalid_body`. Before this change, the body was `{"message": "Bad request."}`, without the `status` field. See [Error types](./errors.md#error-types).
- The sandbox API has a new test term: `[unexpected_error]` returns a `500 Internal Server Error` response without the `status` field, the same as an unexpected error in AlsoAsked. A request with `[unexpected_error]` costs no sandbox credits. See [Sandbox API](./sandbox.md#test-terms).

- A request to a path or with a method that the AlsoAsked API doesn't have now gets the error body, with the error type `unknown_endpoint` (`404 Not Found`) or `method_not_allowed` (`405 Method Not Allowed`), whatever the `Accept` header. Before this change, the body was `{"message": "..."}` or an HTML page. A search that isn't in your search history still gets the error type `not_found`. See [Error types](./errors.md#error-types).
- AlsoAsked no longer sends a webhook event whose search no longer exists. The webhook event fails and isn't sent again. Before this change, AlsoAsked sent such a webhook event with an empty body. See [Retries of failed webhook events](./webhooks.md#retries-of-failed-webhook-events).
- The body of a webhook event for a search that you perform on the AlsoAsked website now uses the `v1.1` format, with the `event_id` field, per-query `status` fields, and `position` fields, and without child results repeated at the top level. Before this change, it used the older `v1` format. Webhook events for searches that you perform with API `v1` still use the `v1` format. See [Webhook events for website searches](./webhooks.md#webhook-events-for-website-searches).
- Every response from the AlsoAsked API now has the `X-Request-Id` header, which holds the ID of the request, for example `req_80fa637e588666a81d5034fc4a2470e0`. Error responses have the header too. When you contact AlsoAsked support about a request, give the request ID. See [Request IDs](./errors.md#request-ids).

- The `POST /v1.1/search` endpoint now accepts the `Idempotency-Key` header. If you send the same request with the same idempotency key within 24 hours, the API returns the search that the first request created, with the `Idempotent-Replayed: true` header, and AlsoAsked doesn't charge credits again. A request with the same idempotency key for a different search gets a `422 Unprocessable Content` response with the error type `idempotency_key_mismatch`. A request that arrives while the first request is still creating the search gets a `409 Conflict` response with the error type `idempotency_key_in_progress`. After AlsoAsked creates a search with an idempotency key, the idempotency key always returns that search, also when every term of the search failed. To perform the search again, use a new idempotency key. Requests without the `Idempotency-Key` header don't change. See [Retry a search safely](./retry-a-search-safely.md).

## 2026-11-27

- If an error happens while AlsoAsked records, queues, or waits for a search on the live API, the `POST /v1.1/search` endpoint now returns a `500 Internal Server Error` response with the error type `internal_server`. AlsoAsked refunds the credits of every term that isn't complete, as before. Before this change, the response had no `status` field. See [Internal server errors](./errors.md#internal-server-errors).
- The `updated_at` field of a search now shows the last change to any term of the search. For a deleted search, it shows when you deleted the search. Before this change, the `updated_at` field followed only the first term of the search. See [Search results](./search-results.md).

## 2026-11-26

### Webhooks

- AlsoAsked now sends the `search_succeeded` webhook event or the `search_failed` webhook event once, when every term of the search has finished. A search gets `search_failed` only when every term failed. Before this change, AlsoAsked sent the webhook event when the first term finished, and a search with mixed results could get both webhook events. See [Webhooks](./webhooks.md).
- AlsoAsked now counts only a `2xx` status code from a webhook endpoint as delivered. A redirect (`3xx`) is a failed attempt, and AlsoAsked sends the webhook event again, up to 10 attempts in total. The error of the webhook event shows the URL that the webhook endpoint redirected to. Before this change, AlsoAsked counted a redirect as delivered, so the webhook endpoint didn't get the webhook event. See [Webhooks](./webhooks.md).
- The body of a webhook event now starts with the `event_id` field. Every delivery of the same webhook event has the same ID, and the signature covers it, so you can use it to ignore a webhook event that you already processed. This change applies to searches that you perform with API v1.1 only. See [Webhooks](./webhooks.md).
- AlsoAsked now sends every webhook event for a team member's search to the webhook endpoints of the member who performed the search. Before this change, AlsoAsked sent the `search_started`, `search_succeeded`, and `search_failed` webhook events to the team owner's webhook endpoints.
- The `X-AlsoAsked-Credits` header of a webhook event from the live API now includes pay-as-you-go credits, the same as the `X-AlsoAsked-Credits` header of an API response. Before this change, it showed only the credits of your plan.
- AlsoAsked no longer tries again to send a webhook event that failed because your account has no webhook signing key. The error of the webhook event says to generate a webhook signing key.

### Searches and results

- The `cached` field of a search is now `true` only when at least one term used results that AlsoAsked stored for an earlier search. The `cached_at` field is when AlsoAsked stored the oldest of those results. Before this change, `cached` was `true` for every completed search with results, including a search that got new results from Google. See [Search results](./search-results.md).
- Each query in the `queries` field now has a `status` field with the result of its own term: `success`, `no_results`, or `error`. The `queries` field is now listed when a search ends with the status `no_results` or `error`, as well as `success`. Before this change, the `queries` field was `null` unless the whole search succeeded, so you couldn't see which terms failed. The `queries` field is still `null` while the search runs. This change applies to API v1.1 only. See [Search results](./search-results.md).
- AlsoAsked now uses the results that any account stored for an earlier search, however old they are, and a term that uses them costs no credits. Before this change, AlsoAsked used only your own account's results from the last 30 days. AlsoAsked doesn't use stored results if a top-level result has a blank answer excerpt. To get new results, set the `fresh` field to `true`. See [How a search runs](./how-a-search-runs.md#searches-with-stored-results).
- A search that you delete while it runs now finishes like any other search. AlsoAsked doesn't refund a term that succeeds after you delete the search, and refunds the terms that fail, have no results, or pass their deadline. Before this change, deleting a running search kept its credits. AlsoAsked creates no new webhook events for a search after you delete it. A webhook event that AlsoAsked created before you deleted the search can still arrive. See [Delete a search](./search-history.md#delete-a-search).

### Sandbox API

- On the sandbox API, the `[error]` and `[no_results]` test terms now set the result of their own term only, as on the live API. Before this change, a test term set the result of the whole search. See [Sandbox API](./sandbox.md).
- Webhook events from the sandbox API now use the format of the API version that performed the search, as webhook events from the live API do. Before this change, they always used the `v1` format.
- The sandbox API has 3 new test terms: `[server_error]` returns a `500 Internal Server Error` response, `[rate_limit]` returns a `429 Too Many Requests` response with a `Retry-After` header, and with `[timeout]`, the search runs past the 90 seconds that a synchronous search waits. A search with `[server_error]` or `[rate_limit]` costs no sandbox credits. See [Sandbox API](./sandbox.md#test-terms).
- If AlsoAsked can't record a search on the sandbox API, it now refunds the sandbox credits.

### Errors and rate limits

- The `message` field of a `429 Too Many Requests` response no longer refers to a limit per second. The `status` field is still `rate_limit_exceeded`. See [Rate limits](./rate-limits.md).
- A `422 Unprocessable Content` validation error now has an `errors` field. Each item names the field, parameter, or header that isn't valid, for example `terms.3`, in its `field` field, and describes the problem in its `message` field. This change applies to API v1.1 only. See [Errors](./errors.md#validation-errors).
- A request body that's valid JSON but isn't a JSON object, for example a list, now gets a `422 Unprocessable Content` validation error. Before this change, it got a `500 Internal Server Error` response.

## 2026-11-25

- AlsoAsked now applies the rate limit to an IPv6 client by its /64 network, not by its full address. See [Rate limits](./rate-limits.md).

## 2026-11-24

- If a search sets only one of the `latitude` and `longitude` fields, the API now rejects the search with a `422 Unprocessable Content` validation error. Before this change, the API ignored the single coordinate and used the default location of the region.
- The API now uses a value of `0` in the `latitude` field or the `longitude` field as a real coordinate. Before this change, the API treated the coordinates `0, 0` as no location.
- AlsoAsked now removes whitespace and invisible characters at the start and at the end of each term before it checks and charges the search. Terms that are the same after that count as one term, and AlsoAsked searches and charges them once. Before this change, AlsoAsked charged such terms twice. See [Terms](./perform-a-search.md#terms).
- The API now rejects a term that contains only whitespace, double quotes (`"`), or invisible characters with a `422 Unprocessable Content` validation error, and charges no credits. Before this change, AlsoAsked could charge credits for such a term before the search failed.
- If AlsoAsked can't search for a term, for example because of the text of the term, the term now fails immediately with the status `error`, and AlsoAsked refunds its credits. Before this change, the term stayed incomplete until its deadline. See [Status of a search with more than one term](./how-a-search-runs.md#status-of-a-search-with-more-than-one-term).
- If AlsoAsked can't record a search on the live API, it now refunds the credits of the search. Before this change, AlsoAsked kept the credits.
- AlsoAsked no longer uses stored results that have no results. Before this change, a term could use such stored results and get the status `success` with no results.

## 2026-11-12

- The `[delay N]` test term of the sandbox API now has a maximum of 3 seconds for each status change. Before this change, it had no maximum.
- An asynchronous search on the sandbox API now finishes within about 9 seconds. Before this change, AlsoAsked waited the delay in seconds instead of milliseconds, so an asynchronous search on the sandbox API could take more than an hour.

## 2026-11-09

- AlsoAsked raised the rate limit to 200 requests in a 5-minute window. The rate limit applies to each API key and to each IP address.
- AlsoAsked again fails a term that isn't complete by its deadline, with the status `error`, and refunds its credits. From May 2026 until this change, such a term stayed incomplete, and its search never completed. See [How long a search can take](./how-a-search-runs.md#how-long-a-search-can-take).

## 2026-07-13

- AlsoAsked released API v1.1. API v1.1 is available at `https://alsoaskedapi.com/v1.1` and `https://sandbox.alsoaskedapi.com/v1.1`. API v1.1 has these changes:
  - Fixed an issue where the API duplicated child results at the top level of the tree in the `results` field. The top level now contains only the top-level results, and each child result is inside its parent result. Searches that you perform through v1 still return the previous structure, including in the body of webhook events.
  - Added the `position` field to each search result. The `position` field contains the one-based path to the result in the results tree. For example, `[3, 1]` is the path to the first child result of the third top-level result.
  - Added the `results_format` query parameter to the `GET /v1.1/search/{searchId}` endpoint. The `tree` value, which is the default, returns the results as a hierarchy. The `flat` value returns the results as a single list in depth-first order, without the nested `results` field.
  - If a search doesn't set the `depth` field, the search now uses a depth of `2`, which matches the documented default. Searches that you perform through v1 still use a default depth of `3`.
- Added support for a search with a `depth` field value of `1`. A search with a depth of `1` returns only the top-level results and costs 1 credit for each term. This change applies to both v1 and v1.1.

## 2025-05-20

- Added the `ai_overview`, `ai_overview_hrefs`, and `ai_overview_page_titles` fields to search results. The `ai_overview` field shows whether the answer is an AI overview, which Google generates from more than one source. The `ai_overview_hrefs` and `ai_overview_page_titles` fields list the sources.

## 2025-04-10

- Added the `latitude` and `longitude` fields to searches.

## Related

- [Search results](./search-results.md)
- [Perform a search](./perform-a-search.md)
- [Rate limits](./rate-limits.md)
- [Webhooks](./webhooks.md)
