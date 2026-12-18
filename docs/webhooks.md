---
title: Webhooks
description: Learn how AlsoAsked sends webhook events to your webhook endpoints when the status of a search changes, and how your server must respond.
type: concept
---

# Webhooks

A webhook event is a request that AlsoAsked sends to your webhook endpoint when the status of a search changes. With
webhook events, your integration doesn't need to send repeated requests to `GET /v1.1/search/{searchId}` to find out
when a search is complete. This page explains which webhook events AlsoAsked sends, how your server must respond to
them, and how to add a webhook endpoint.

To receive webhook events, you need a webhook endpoint: a URL on your server that you add on the AlsoAsked website. See
[Add a webhook endpoint](#add-a-webhook-endpoint).

Each AlsoAsked SDK has a function that verifies the signature of a webhook event, refuses an old webhook event, and
returns the event as an object with its search. In the SDKs, the `event_type` field of the body is the `type` field of
the event (`Type` in .NET and Go), apart from the Rust SDK, which keeps the name `event_type`. For a handler in each
SDK, see [Verify a signature with an SDK](./verify-webhook-signatures.md#verify-a-signature-with-an-sdk).

## Webhook event types

AlsoAsked has 4 webhook event types:

| Webhook event type | When AlsoAsked sends the webhook event | Status of the search in the body |
| --- | --- | --- |
| `search_created` | AlsoAsked recorded the search. | Usually `queueing` or `pending`, because no term runs yet. `success` if every term had stored results. |
| `search_started` | The first term of the search started to run. | Usually `running`. If the webhook event arrives late, the status that the search has at that moment. |
| `search_succeeded` | Every term of the search is complete, and at least one term has the status `success` or `no_results`. | `success` or `no_results` |
| `search_failed` | Every term of the search is complete, and every term has the status `error`. | `error` |

For the meaning of each status, see [Search status](./search-results.md#search-status).

Each search gets the `search_created` webhook event, then `search_started`, then one of `search_succeeded` and
`search_failed`. A search never gets both `search_succeeded` and `search_failed`. These are the exceptions:

- If every term of the search has stored results, no term runs, so the search gets no `search_started` webhook event.
  The `search_created` webhook event and the `search_succeeded` webhook event follow immediately.
- If the search fails before any term starts to run, the search gets no `search_started` webhook event, only
  `search_created` and `search_failed`.
- A search in which every term has no results gets `search_succeeded`, not `search_failed`, with the status
  `no_results`.
- After you delete a search, AlsoAsked creates no new webhook events for it. A webhook event that AlsoAsked created
  before you deleted the search can still arrive, for example when AlsoAsked tries again to send it. In the body of
  that webhook event, the `deleted` field is `true` and the `status` field is `null`.

A webhook endpoint receives only the webhook event types that you chose for that webhook endpoint. If you add a webhook
endpoint while a search runs, the webhook endpoint gets only the webhook events that happen after you add it.

To see the result of each term, read the `queries` field in the body of the `search_succeeded` or `search_failed`
webhook event. Each query has its own `status` field.

If you have more than one webhook endpoint, AlsoAsked creates a separate webhook event for each webhook endpoint. Each
of these webhook events has its own `event_id` field.

## Order and repeats of webhook events

AlsoAsked sends each webhook event separately, and retries a failed webhook event later. So webhook events can arrive
in a different order from the order of the status changes. For example, a retried `search_created` webhook event can
arrive after the `search_succeeded` webhook event. Use the `status` field in the body to decide what to do, not the
order of arrival.

AlsoAsked builds the body when it sends the request, from the search as it is at that moment. A retried webhook event
has the current status of the search, not the status at the time of the change. For example, a retried
`search_created` webhook event can have the status `success` and the results.

In rare cases, AlsoAsked sends the same webhook event twice. Every attempt to send the same webhook event has the same
`event_id` field in the body. If your webhook endpoint receives an `event_id` that it already processed, return a `2xx`
status code and ignore the body. Very rarely, AlsoAsked creates the same webhook event twice, with 2 different
`event_id` values, so also make your processing safe to repeat: base it on the `id` and `status` fields of the search.

Take these values from the body, not from the headers. The signature covers the body and the `X-AlsoAsked-Timestamp`
header, but no other header. For the same reason, use the `event_type` and `environment` fields of the body, not the
`X-AlsoAsked-Webhook-Event` and `X-AlsoAsked-Environment` headers, which have the same values.

## When AlsoAsked sends webhook events

The `notify_webhooks` field in the `POST /v1.1/search` request body controls the webhook events for a search. The
default value of the `notify_webhooks` field is `true`. If you don't want webhook events for a search, set the
`notify_webhooks` field to `false`. AlsoAsked sends webhook events for both synchronous searches and asynchronous
searches. For details, see [Synchronous and asynchronous searches](./searches.md).

For a search on the live API, AlsoAsked sends a webhook event only if your account has a Pro plan at the time that
AlsoAsked sends the webhook event. For a search on the sandbox API, AlsoAsked sends webhook events to your webhook
endpoints with the `sandbox` environment. For details, see [Sandbox API](./sandbox.md).

If you're a member of a team, AlsoAsked sends the webhook events for your searches to your own webhook endpoints, and
signs them with your own webhook signing key, not the team owner's.

## Webhook request

For each webhook event, AlsoAsked sends a `POST` request with a JSON body to the URL of the webhook endpoint.

The webhook request has these headers:

| Header | Value |
| --- | --- |
| `Content-Type` | `application/json` |
| `X-AlsoAsked-Webhook-Event` | The webhook event type, for example `search_succeeded`. |
| `X-AlsoAsked-Environment` | The environment of the webhook event: `live` or `sandbox`. |
| `X-AlsoAsked-Timestamp` | The time when AlsoAsked sent the request, as a Unix time in seconds. |
| `X-AlsoAsked-Signature` | The signature of the request. For details, see [Verify webhook signatures](./verify-webhook-signatures.md). |
| `X-AlsoAsked-Credits` | The credits that remain in your account, the same as the `X-AlsoAsked-Credits` header of an API response. For a sandbox webhook endpoint, the value is the sandbox credits that remain. |
| `X-AlsoAsked-Api-Version` | The version of the webhook request format. The current version is `1.0`. This isn't the version of the AlsoAsked API, such as `v1.1`. |
| `User-Agent` | `AlsoAsked/1.0` |

The body of the webhook request starts with these fields:

- `event_id`: the ID of the webhook event, which has 32 letters and digits.
- `event_type`: the webhook event type, for example `search_succeeded`.
- `environment`: the environment of the webhook event, `live` or `sandbox`.

The other fields are the search object, the same as the response body of the
`GET /v1.1/search/{searchId}` endpoint for the search when AlsoAsked sends the request. The results are always in the
`tree` results format. The `queries` field is `null` until the search is complete. For the fields of the search object,
see [Search results](./search-results.md).

The body uses the format of the API version of the search. This page describes the body for a search that you perform
with API `v1.1` or on the AlsoAsked website. For a search that you perform with API `v1`, the body has the older `v1`
format, which differs from the `v1.1` format in these ways:

- The body has no `event_id`, `event_type`, or `environment` field.
- A query has no `status` field, and a result has no `position` field.
- Child results also appear at the top level of the `results` field.
- The `queries` field is `null` unless the status of the search is `success`.

The `X-AlsoAsked-Api-Version` header doesn't tell you the format of the body. A body without the `event_id` field has
the `v1` format.

A webhook request doesn't have the `X-Request-Id` header that API responses have. When you contact AlsoAsked support
about a webhook event, give its `event_id` field. For a body in the `v1` format, give the ID of the search and the
webhook event type.

The body has the results of every term, so it grows with the number of terms and the depth. A term with results
typically adds about 70 KB to the body at a depth of `2`, and about 250 KB at a depth of `3`. Some terms add more than
1 MB at a depth of `3`. The body for a search with 100 terms is then about 7 MB at a depth of `2` and about 25 MB at a
depth of `3`. The body for a search with 1,000 terms is about 70 MB at a depth of `2` and about 250 MB at a depth of
`3`. Make sure that your webhook endpoint accepts request bodies of that size and can read them within the 30 seconds
that AlsoAsked waits, or use fewer terms in each search. Many servers reject large request bodies by default. The response body of the
`GET /v1.1/search/{searchId}` endpoint has the same size.

## Example webhook request

The following example shows the headers of a `search_succeeded` webhook event from the live API. The value of the
`X-AlsoAsked-Signature` header is shortened.

```http
POST /alsoasked-webhooks HTTP/1.1
Host: example.com
Content-Type: application/json
User-Agent: AlsoAsked/1.0
X-AlsoAsked-Webhook-Event: search_succeeded
X-AlsoAsked-Environment: live
X-AlsoAsked-Timestamp: 1672531210
X-AlsoAsked-Signature: 3f9c2a7e...b41d
X-AlsoAsked-Credits: 4950
X-AlsoAsked-Api-Version: 1.0
```

The following JSON shows the body of the same webhook event. The search has 3 terms and a depth of 3. The example is
shortened: it has 1 result, 1 AI overview source, and no child results.

```json
{
  "event_id": "4Jk2mQ9xVb7NzR1cT8yHp3LdWs6FgE0a",
  "event_type": "search_succeeded",
  "environment": "live",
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
  "queries": [
    {
      "term": "When to plant out broad beans?",
      "status": "success",
      "language_fallback": false,
      "region_fallback": false,
      "results": [
        {
          "question": "When to plant out broad beans?",
          "position": [1],
          "answer_excerpt": "Broad beans can be planted out from mid-April to mid-May. If you are growing them in a greenhouse, you can plant them out from mid-March.",
          "answer_href": "https://www.gardenersworld.com/how-to/grow/broad-beans/when-to-plant-out-broad-beans/",
          "answer_page_title": "When to plant out broad beans? | Broad beans | Grow | Gardeners' World Magazine",
          "ai_overview": true,
          "ai_overview_hrefs": [
            "https://www.gardenersworld.com/how-to/grow/broad-beans/when-to-plant-out-broad-beans/"
          ],
          "ai_overview_page_titles": [
            "When to plant out broad beans? | Broad beans | Grow | Gardeners' World Magazine"
          ],
          "results": []
        }
      ]
    },
    {
      "term": "How to grow broad beans?",
      "status": "no_results",
      "language_fallback": null,
      "region_fallback": null,
      "results": null
    },
    {
      "term": "When to harvest broad beans?",
      "status": "error",
      "language_fallback": null,
      "region_fallback": null,
      "results": null
    }
  ]
}
```

## Respond to a webhook event

When your webhook endpoint receives a webhook event, return a `2xx` status code, for example `200 OK`, as quickly as
possible. AlsoAsked waits a maximum of 30 seconds for the response. If your server needs more time to process the
webhook event, return the status code first and process the body after.

Keep the response small. If the response body is larger than 1 MB (1,048,576 bytes), the attempt fails, even with a
`2xx` status code, and AlsoAsked tries again later. On the **Webhooks** page of the AlsoAsked website, the details of
the webhook event then show the status code `502 Bad Gateway`, not the status code that your webhook endpoint
returned.

AlsoAsked counts only a `2xx` status code as a successful attempt. AlsoAsked doesn't follow redirects, so a redirect
(`3xx`) is a failed attempt. On the **Webhooks** page of the AlsoAsked website, the details of the webhook event show
the URL that your webhook endpoint redirected to. Use the final URL as the webhook endpoint, for example the `https://`
URL. AlsoAsked uses the current URL of the webhook endpoint at each attempt, so if you correct the URL, the next
attempt goes to the new URL.

## Retries of failed webhook events

AlsoAsked counts an attempt to send a webhook event as failed in these cases:

- The webhook endpoint returns a status code that isn't `2xx`, including a redirect (`3xx`).
- The webhook endpoint doesn't respond within the timeout. The timeout is 30 seconds.
- The response body is larger than 1 MB.
- AlsoAsked can't connect to the webhook endpoint, or the certificate of an `https://` webhook endpoint isn't valid.

AlsoAsked tries to send each webhook event a maximum of 10 times. After a failed attempt, AlsoAsked waits 1 minute for
each attempt made so far, and then tries again: 1 minute after the first failed attempt, 2 minutes after the second,
and 9 minutes after the ninth. The waits between the first attempt and the last attempt add up to 45 minutes. If all
10 attempts fail, AlsoAsked stops.

In these cases, the attempt fails and AlsoAsked doesn't try again:

- Your account has no webhook signing key. AlsoAsked can't sign the webhook request without it. On the **Webhooks**
  page, the error of the webhook event says to generate a webhook signing key.
- The webhook endpoint is for the live API, and your account doesn't have a Pro plan.
- You deleted the webhook endpoint.
- The search of the webhook event no longer exists, for example because the account that performed it was deleted.

After AlsoAsked stops, you can't ask AlsoAsked to send the webhook event again. To get the result of the search, send a
request to the `GET /v1.1/search/{searchId}` endpoint.

## Security of webhook events

Each webhook request has a signature in the `X-AlsoAsked-Signature` header. The signature is a hash-based message
authentication code (HMAC) that uses the Secure Hash Algorithm 384 (SHA-384). AlsoAsked makes the signature from the
raw request body and the value of the `X-AlsoAsked-Timestamp` header, with your webhook signing key as the key. Verify
the signature before you use the body. For the steps, see [Verify webhook signatures](./verify-webhook-signatures.md).

AlsoAsked uses one webhook signing key for the webhook events of both the live API and the sandbox API, so a webhook
event from the sandbox API also has a valid signature. The signature doesn't cover the `X-AlsoAsked-Environment`
header, so don't use that header to decide whether a webhook event is from the live API. Instead, check that the `id`
field of the body is the ID of a search that your code performed on the live API.

AlsoAsked sends webhook events from the IP address `18.168.235.198`.

## Add a webhook endpoint

A webhook endpoint is a URL on your server that receives webhook events from AlsoAsked. Each webhook endpoint has a URL,
an environment (`live` or `sandbox`), and a list of the webhook events that the webhook endpoint receives.

To add a webhook endpoint on the AlsoAsked website, do the following steps:

1. Sign in to AlsoAsked, and go to the [**Webhooks** page](https://alsoasked.com/developer/webhooks).
2. If you don't have a webhook signing key, select **Generate signing key** in the **Webhook signing key** section, and
   store the key in a safe place. AlsoAsked shows the webhook signing key only once. The **Webhook endpoints** section
   appears after you have a webhook signing key.
3. In the **Webhook endpoints** section, select **Add webhook endpoint**.
4. In the **URL** field, enter the URL of the webhook endpoint.
5. In the **Environment** field, choose **Live** or **Sandbox**.
6. In the **Events** field, choose one or more of **Search created**, **Search started**, **Search succeeded**, and
   **Search failed**. The webhook endpoint receives only the webhook events that you choose.
7. Select **Add endpoint**.

Each account can have a maximum of 5 webhook endpoints.

## Rules for the webhook endpoint URL

The URL of a webhook endpoint must follow these rules:

- The URL starts with `http://` or `https://`.
- The URL has a maximum of 255 characters.
- The host isn't `localhost`, and the host isn't an IP address.
- The URL has no port.
- The host has an A record, directly or through a canonical name (CNAME) record, and every A record is a public IPv4
  address. AlsoAsked ignores AAAA records.
- For an `https://` URL, the server has a valid certificate from a public certificate authority, and sends the full
  certificate chain. If the certificate is self-signed or expired, or the chain is incomplete, every attempt fails.

AlsoAsked checks the IP address of the host again each time it sends a webhook event to the webhook endpoint.
AlsoAsked connects to the webhook endpoint over IPv4 only.

Because `localhost` and IP addresses aren't allowed, you can't use a URL on your own computer as a webhook endpoint. To
receive webhook events during local development, use a tunnel service, such as ngrok or localhost.run, and add the
public URL of the tunnel as the webhook endpoint.

## Inspect webhook events and stop retries

To see the webhook events that AlsoAsked sent, go to the [**Webhooks** page](https://alsoasked.com/developer/webhooks).
The **Webhook events** section lists the webhook events. The webhook event with the most recent attempt is first.

To see the details of a webhook event with the status `succeeded` or `failed`, select **View**. The details show the
URL, the environment, the status, the error, the number of attempts, the time of the last attempt and the next attempt,
the request, and the response from your webhook endpoint. For a large request or response, the details show only the
first part.

Each webhook event has one of these statuses. These are the statuses of the webhook event on the **Webhooks** page, not
the statuses of a search:

| Status | Meaning |
| --- | --- |
| `pending` | AlsoAsked hasn't tried to send the webhook event yet. |
| `sending` | AlsoAsked is sending the webhook event now. |
| `succeeded` | Your webhook endpoint returned a `2xx` status code. |
| `failed` | The last attempt failed. If the details show a next attempt, AlsoAsked tries again at that time. If the details show no next attempt, AlsoAsked stopped. See [Retries of failed webhook events](#retries-of-failed-webhook-events). |
| `deleted` | You deleted the webhook event, so AlsoAsked doesn't try again. The webhook event stays in the list. |

To stop the retries of a webhook event, select **Delete** for the webhook event, or delete the webhook endpoint.

## Webhook events for website searches

By default, AlsoAsked doesn't send webhook events for a search that you perform on the AlsoAsked website. To get
webhook events for searches on the AlsoAsked website, do the following steps:

1. Sign in to AlsoAsked, and go to the [**API settings** page](https://alsoasked.com/developer/settings).
2. Select **Website searches should notify webhooks**.
3. Select **Save changes**.

AlsoAsked sends the webhook events for website searches to your webhook endpoints with the `live` environment, and
only if your account has a Pro plan. The body of these webhook events uses the `v1.1` format, with the `event_id`
field, the same as for a search that you perform with API `v1.1`. See [Webhook request](#webhook-request).

A website search in which the term has stored results is complete immediately, and gets only the `search_created`
webhook event, with the status `success` and the results. AlsoAsked doesn't send webhook events for searches that you
perform with the AlsoAsked Model Context Protocol (MCP) server.

## Related

- [Verify webhook signatures](./verify-webhook-signatures.md)
- [Synchronous and asynchronous searches](./searches.md)
- [Search results](./search-results.md)
- [Perform a search](./perform-a-search.md)
- [Sandbox API](./sandbox.md)
- [Search many terms](./bulk-searches.md)
- [OpenAPI specification](../openapi/openapi.yaml)
