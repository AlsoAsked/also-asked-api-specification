---
title: Verify webhook signatures
description: Verify the signature of each webhook event with an AlsoAsked SDK or the standard library, so that you only use webhook events that AlsoAsked sent.
type: task
---

# Verify webhook signatures

AlsoAsked signs each webhook event with your webhook signing key and puts the signature in the
`X-AlsoAsked-Signature` header. Verify the signature before you use the body of a webhook event. A correct signature
shows that AlsoAsked sent the webhook event and that nobody changed the body. Each AlsoAsked SDK has a function that
verifies the signature for you. Without an SDK, you can verify the signature with the standard library of your
language.

## Before you start

- You need a webhook endpoint that receives webhook events from AlsoAsked. For how to add a webhook endpoint, see
  [Webhooks](./webhooks.md).
- You need your webhook signing key. The webhook signing key belongs to your account, and one webhook signing key signs
  the webhook events for all webhook endpoints of your account. The same key signs the webhook events of the live API
  and the sandbox API.
- You need a way to read the raw request body in your server code, as bytes, before your web framework parses the JSON.

## Get or regenerate your webhook signing key

To get a webhook signing key, sign in to AlsoAsked, go to the [**Webhooks**
page](https://alsoasked.com/developer/webhooks), and select **Generate signing key** in the **Webhook signing key**
section. AlsoAsked shows the webhook signing key only once, so store it in a safe place. The webhook signing key is 96
hexadecimal characters. Use these characters as the key exactly as they are, as text: don't decode them from hexadecimal
into bytes.

To create a new webhook signing key, select **Regenerate signing key** in the **Webhook signing key** section. The new
webhook signing key replaces the old one immediately, and AlsoAsked signs every later attempt with it, including the
retries of webhook events that it first sent before the change. There's no period when both webhook signing keys are
in use, so update your server with the new webhook signing key at the same time. If your server rejects a webhook
event during the change, AlsoAsked sends it again, with a signature made with the new webhook signing key.

## Verify a signature with an SDK

Each SDK's verify function takes the raw request body, the request headers, and your webhook signing key. Some SDKs
also read the body for you: the TypeScript SDK takes a `Request`, the .NET SDK takes the body as a `Stream`, and the Go
SDK has a function that takes the `*http.Request`. The verify function verifies the signature, refuses a webhook event
that is more than 5 minutes older or newer than the clock of your server, and returns the event with its search. In
Rust and Go, the verify function returns its errors instead of raising them. Answer each result in this way:

- **A refused webhook event:** the verify function raises its verification error. Answer with `401 Unauthorized`, and
  don't use the request body.
- **A correct signature with a body that the SDK can't read:** the verify function raises its malformed body error.
  Answer with a `2xx` status code, so that AlsoAsked doesn't send the same body again. A webhook event in the v1
  format, which AlsoAsked sends for a search that you performed with API `v1`, gets this error too: the SDKs read only
  the `v1.1` format.
- **A webhook event of the other API:** one webhook signing key signs the webhook events of the live API and the sandbox
  API. Compare the environment of the event with the environment of your app, and answer an event of the other API
  with a `2xx` status code without using it. The client has the environment of your app: `environment` in Python
  and TypeScript, `environment()` in PHP and Rust, `Environment` in .NET, and `Environment()` in Go. In PHP, compare
  with the `is()` method of the event's environment, because `===` with an `Environment` case is always `false`.
- **Any other webhook event:** answer within 30 seconds, and do the work in a queued job.

Set your webhook signing key, for example in the `ALSOASKED_WEBHOOK_SIGNING_KEY` environment variable, before your
server receives a webhook event. An empty signing key makes the verify function raise its configuration error, so a
handler that reads a missing variable as an empty string answers every webhook event with `500 Internal Server Error`.

The following handlers come from the SDK repositories, which also have handlers for other frameworks.

### Verify a signature with the Python SDK

The `alsoasked` package's `verify_webhook` function verifies the signature. This handler is for Django. For the error
classes and the settings of each framework, see [Python SDK](./sdk-python.md#webhooks-in-your-framework).

<!-- snippet: python/webhook_django -->
```python
import logging
import os

import alsoasked
from alsoasked import AlsoAskedClient
from django.core.exceptions import RequestDataTooBig
from django.http import HttpRequest, HttpResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_POST

logger = logging.getLogger(__name__)
client = AlsoAskedClient.from_env()
signing_key = os.environ["ALSOASKED_WEBHOOK_SIGNING_KEY"]


def queue_search(search_id: str) -> None:
    """Queue the search ID for a background job (for example a Celery task's delay())."""
    logger.info("Queued search %s", search_id)


@csrf_exempt  # Without it, Django answers the POST with 403.
@require_POST
def alsoasked_webhook(request: HttpRequest) -> HttpResponse:
    try:
        event = alsoasked.verify_webhook(request.body, request.headers, signing_key)
    except RequestDataTooBig:
        logger.warning("Webhook body over DATA_UPLOAD_MAX_MEMORY_SIZE")
        return HttpResponse(status=413)
    except alsoasked.WebhookVerificationError as error:
        logger.warning("Webhook failed verification: %s", error.reason)
        return HttpResponse(status=401)
    except alsoasked.WebhookMalformedBodyError:
        logger.warning("Webhook has an unusable body")
        return HttpResponse(status=204)
    if event.environment != client.environment:  # One key signs live and sandbox.
        return HttpResponse(status=204)
    queue_search(event.search.id)  # Dedupe on event.event_id in the job.
    return HttpResponse(status=204)
```

### Verify a signature with the TypeScript SDK

The `alsoasked` package's `verifyWebhook` function verifies the signature. This handler is for Express. For the error
classes and the settings of each framework, see [TypeScript SDK](./sdk-typescript.md#webhooks-in-your-framework).

<!-- snippet: typescript/webhook_express -->
```ts
import process from 'node:process';
import {
  AlsoAskedClient,
  verifyWebhook,
  WebhookMalformedBodyError,
  WebhookVerificationError,
} from 'alsoasked';
import express from 'express';

const client = AlsoAskedClient.fromEnv();
const signingKey = process.env['ALSOASKED_WEBHOOK_SIGNING_KEY'] ?? '';
const queue: string[] = []; // Stands in for your job queue.

const app = express();
app.post(
  '/webhooks/alsoasked',
  // The raw bytes, not parsed JSON. `raw` takes 100kb by default; depth-3 searches can be far larger.
  express.raw({ type: 'application/json', limit: '1gb' }),
  async (request, response) => {
    try {
      const event = await verifyWebhook(request.body, request.headers, signingKey);
      if (event.environment === client.environment) {
        queue.push(event.search.id); // Queue the search ID, never the raw request.
        console.log(`Queued search ${event.search.id}`);
      }
      response.sendStatus(204);
    } catch (error) {
      if (error instanceof WebhookVerificationError) {
        response.sendStatus(401);
      } else if (error instanceof WebhookMalformedBodyError) {
        console.warn(`Unusable webhook body: ${error.message}`);
        response.sendStatus(204);
      } else {
        throw error;
      }
    }
  },
);
app.listen(Number(process.env['PORT'] ?? 3000));
```

### Verify a signature with the PHP SDK

The `alsoasked/also-asked-php` package's `Webhooks::verify` method verifies the signature. This route is for Laravel,
which needs the settings in the Laravel row of the framework table on the PHP SDK page before it accepts the webhook
event of a large search. See [PHP SDK](./sdk-php.md#webhooks-in-your-framework).

<!-- snippet: php/webhook_laravel -->
```php
use AlsoAsked\Api\Enum\Environment;
use AlsoAsked\Api\Exception as AlsoAsked;
use AlsoAsked\Api\Webhooks;
use App\Jobs\ProcessFinishedSearch;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Route;
use Symfony\Component\HttpFoundation\Response;

Route::post('/alsoasked/webhook', static function (Request $request): Response {
    try {
        $event = Webhooks::verify(
            $request->getContent(),
            $request->headers->all(),
            config()->string('services.alsoasked.webhook_signing_key'),
        );
    } catch (AlsoAsked\WebhookVerificationException) {
        // Not from AlsoAsked, or too old.
        return response()->noContent(401);
    } catch (AlsoAsked\WebhookMalformedBodyException $e) {
        // Verified but unusable: a retry would send the same body, so answer 2xx.
        Log::warning('AlsoAsked webhook body could not be read', ['error' => $e->getMessage()]);

        return response()->noContent();
    }

    // One signing key signs live and sandbox events: ignore the other environment's.
    $expected = app()->isProduction() ? Environment::Live : Environment::Sandbox;
    if ($event->environment !== null && !$event->environment->is($expected)) {
        return response()->noContent();
    }
    // Queue the search ID, never the raw request; the job branches on the search's status.
    ProcessFinishedSearch::dispatch($event->search->id, $event->eventId);

    return response()->noContent();
});
```

### Verify a signature with the .NET SDK

The `AlsoAsked` package's `Webhooks.VerifyAsync` method reads the request body and verifies the signature. This
handler is for ASP.NET Core minimal APIs. It raises the body limit of Kestrel for the endpoint with
`[RequestSizeLimit]`, and the limit of `Webhooks.VerifyAsync` is the `maxBodyBytes` argument: raise both before the
handler accepts the webhook event of a large search. See [.NET SDK](./sdk-dotnet.md#webhooks-in-your-framework).

<!-- snippet: dotnet/webhook_aspnetcore -->
```csharp
using System.Threading.Channels;
using AlsoAsked;
using Microsoft.AspNetCore.Mvc;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton(_ => AlsoAskedClient.FromEnvironmentVariables());
builder.Services.AddSingleton(Channel.CreateUnbounded<string>());
var signingKey = builder.Configuration["ALSOASKED_WEBHOOK_SIGNING_KEY"]
    ?? throw new InvalidOperationException("Set ALSOASKED_WEBHOOK_SIGNING_KEY.");
var app = builder.Build();

// Deliveries reach 250 MB: raise Kestrel's 30,000,000-byte limit here, and pass maxBodyBytes too to accept more than the 32 MiB default.
app.MapPost(
    "/webhooks/alsoasked",
    [RequestSizeLimit(33_554_432)]
    async (
        HttpContext context,
        AlsoAskedClient client,
        Channel<string> searchIds,
        ILogger<Program> logger
    ) =>
    {
        try
        {
            var webhookEvent = await Webhooks.VerifyAsync(
                context.Request.Body,
                context.Request.Headers,
                signingKey,
                cancellationToken: context.RequestAborted
            );

            // One key signs live and sandbox events: ignore the other environment's.
            var ours = webhookEvent.Environment == client.Environment;
            if (!ours)
                return Results.NoContent();

            // Queue the search ID, never the raw request, and answer within 30 seconds.
            await searchIds.Writer.WriteAsync(webhookEvent.Search.Id, context.RequestAborted);
            logger.LogInformation("Queued search {SearchId}", webhookEvent.Search.Id);
            return Results.NoContent();
        }
        catch (WebhookVerificationException e)
        {
            logger.LogWarning("Webhook not verified: {Reason}", e.Reason);
            return Results.Unauthorized();
        }
        catch (WebhookMalformedBodyException e)
        {
            // A retry rebuilds the same body, so answer 2xx.
            logger.LogError(e, "Webhook body unusable");
            return Results.NoContent();
        }
        catch (WebhookBodyTooLargeException e)
        {
            logger.LogError(e, "Webhook body over {MaxBodyBytes} bytes", e.MaxBodyBytes);
            return Results.StatusCode(StatusCodes.Status413PayloadTooLarge);
        }
    }
);

app.Run();
```

### Verify a signature with the Rust SDK

The `alsoasked` crate's `verify_webhook` function verifies the signature. This handler is for axum, and raises the
body limit of axum, 2 MB by default, to 1 GiB, so that it accepts the webhook event of a large search. For the error
kinds and the settings of each framework, see [Rust SDK](./sdk-rust.md#webhooks-in-your-framework).

<!-- snippet: rust/webhooks_axum -->
```rust
use alsoasked::{Client, Environment, ErrorKind, verify_webhook};
use axum::{
    Router,
    body::Bytes,
    extract::{DefaultBodyLimit, State},
    http::{HeaderMap, StatusCode},
    routing::post,
};
use tokio::sync::mpsc;

#[derive(Clone)]
struct App {
    environment: Option<Environment>,
    signing_key: String,
    queue: mpsc::UnboundedSender<String>,
}

fn verify_and_queue(app: &App, headers: &HeaderMap, body: &[u8]) -> StatusCode {
    match verify_webhook(body, headers, &app.signing_key) {
        Ok(event) => {
            // One signing key signs live and sandbox: ignore the other environment's events.
            if let Some(event_environment) = event.environment
                && app
                    .environment
                    .as_ref()
                    .is_some_and(|ours| event_environment != *ours)
            {
                return StatusCode::OK;
            }
            // Queue the search ID and answer at once; the job deduplicates on event.event_id.
            match app.queue.send(event.search.id) {
                Ok(()) => StatusCode::OK,
                Err(_) => StatusCode::SERVICE_UNAVAILABLE,
            }
        }
        Err(error) => match error.kind() {
            ErrorKind::WebhookVerification => StatusCode::UNAUTHORIZED,
            ErrorKind::WebhookMalformedBody => {
                eprintln!("ignoring a malformed webhook body: {error}");
                StatusCode::OK
            }
            _ => StatusCode::INTERNAL_SERVER_ERROR,
        },
    }
}

async fn webhook(State(app): State<App>, headers: HeaderMap, body: Bytes) -> StatusCode {
    verify_and_queue(&app, &headers, &body)
}

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let (queue, mut jobs) = mpsc::unbounded_channel();
    let app = App {
        environment: Client::from_env()?.environment(),
        signing_key: std::env::var("ALSOASKED_WEBHOOK_SIGNING_KEY")?,
        queue,
    };
    tokio::spawn(async move {
        while let Some(search_id) = jobs.recv().await {
            println!("Queued search {search_id}");
        }
    });
    // A large depth-3 search can be hundreds of MB (about 250 MB for 1,000 terms); axum's default limit is 2 MB.
    let router = Router::new()
        .route("/webhooks/alsoasked", post(webhook))
        .layer(DefaultBodyLimit::max(1 << 30))
        .with_state(app);
    let port = std::env::var("PORT")
        .ok()
        .and_then(|value| value.parse::<u16>().ok())
        .unwrap_or(3000);
    let listener = tokio::net::TcpListener::bind(("127.0.0.1", port)).await?;
    axum::serve(listener, router).await?;
    Ok(())
}
```

### Verify a signature with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `VerifyWebhookRequest` function reads the body and verifies the
signature. This handler is for `net/http`. For the error types and the settings of each framework, see
[Go SDK](./sdk-go.md#webhooks-in-your-framework).

<!-- snippet: go/webhooks_nethttp -->
```go
// webhookHandler verifies a delivery and queues its search ID on jobs.
func webhookHandler(
	client *alsoasked.Client, signingKey string, jobs chan<- string,
) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		// net/http sets no body limit. Large searches can be hundreds of MB, so raise the SDK's 32 MiB default cap.
		event, err := alsoasked.VerifyWebhookRequest(r, signingKey, alsoasked.WithMaxBodyBytes(1<<30))
		if err != nil {
			w.WriteHeader(webhookErrorStatus(err))
			return
		}
		// One signing key signs live and sandbox: ignore the other environment's events, and any with no
		// environment.
		if event.Environment == nil || *event.Environment != client.Environment() {
			w.WriteHeader(http.StatusOK)
			return
		}
		// Queue the search ID, never the request, and answer at once. The job fetches the search and checks IsComplete.
		select {
		case jobs <- event.Search.ID:
			w.WriteHeader(http.StatusOK)
		default:
			w.WriteHeader(http.StatusServiceUnavailable)
		}
	}
}

// webhookErrorStatus answers a delivery VerifyWebhookRequest refused.
func webhookErrorStatus(err error) int {
	if _, ok := errors.AsType[*alsoasked.WebhookVerificationError](err); ok {
		return http.StatusUnauthorized
	}
	if _, ok := errors.AsType[*alsoasked.WebhookMalformedBodyError](err); ok {
		log.Printf("ignoring a malformed webhook body: %v", err)
		return http.StatusOK
	}
	if _, ok := errors.AsType[*alsoasked.WebhookBodyTooLargeError](err); ok {
		log.Printf("webhook body too large: %v", err)
		return http.StatusRequestEntityTooLarge
	}
	// Anything else is the body's read error, such as a client that hung up: answer 500, and the delivery is retried.
	log.Printf("webhook error: %v", err)
	return http.StatusInternalServerError
}
```

## How AlsoAsked makes the signature

The value of the `X-AlsoAsked-Signature` header is a hash-based message authentication code (HMAC) that uses the Secure
Hash Algorithm 384 (SHA-384) hash function. AlsoAsked makes the signature in the following way:

1. AlsoAsked joins the raw request body, a period (`.`), and the value of the `X-AlsoAsked-Timestamp` header, in that
   order. The body comes first.
2. AlsoAsked calculates the HMAC-SHA384 of the joined value with your webhook signing key as the key.
3. AlsoAsked writes the HMAC as hexadecimal characters. The signature has 96 hexadecimal characters.

As a formula, the signature is:

```text
hex(HMAC-SHA384(webhook signing key, raw request body + "." + X-AlsoAsked-Timestamp))
```

The value of the `X-AlsoAsked-Timestamp` header is the Unix time, in seconds, when AlsoAsked sent the request. If
AlsoAsked sends a webhook event again after a failed attempt, AlsoAsked sets a new timestamp and a new signature for
the new attempt.

## Verify a signature without an SDK

To verify the signature of a webhook event without an SDK, do the following steps in the code of your webhook
endpoint:

1. Read the raw request body exactly as your server receives the request body. Don't parse the JSON first.
2. Read the value of the `X-AlsoAsked-Timestamp` header and the value of the `X-AlsoAsked-Signature` header.
3. Make sure that the value of the `X-AlsoAsked-Timestamp` header is recent. Reject the webhook event if the timestamp
   is more than 5 minutes from the current time on your server. The 5-minute limit is a recommendation, not a rule of
   the AlsoAsked API. A short limit stops an attacker from sending an old webhook event to your webhook endpoint again.
   A short limit is safe because AlsoAsked sets a new timestamp for each attempt.
4. Calculate the expected signature: the hexadecimal HMAC-SHA384 of the raw request body, a period (`.`), and the
   value of the `X-AlsoAsked-Timestamp` header, with your webhook signing key as the key.
5. Compare the expected signature with the value of the `X-AlsoAsked-Signature` header in constant time. Use a
   comparison function for secrets, such as `hmac.compare_digest` in Python, `crypto.timingSafeEqual` in Node.js, or
   `hash_equals` in PHP.
6. If the 2 signatures aren't equal, reject the webhook event and don't use the request body.

### Verify a signature in Python

The following `verify` function in Python uses only the standard library and needs Python 3.10 or later. The function
returns `True` if the signature is correct and the timestamp is recent. Otherwise, the function returns `False`, also
when a header is missing. If the signing key is empty, the function raises an error instead: anyone can make a signature
with an empty key, so an empty key is a setup mistake, not a webhook event to answer.

```python
import hashlib
import hmac
import time

MAX_AGE_SECONDS = 300  # 5 minutes


def verify(signing_key: str, raw_body: bytes, timestamp: str | None, signature: str | None) -> bool:
    """Return True if AlsoAsked signed this webhook event and the timestamp is recent.

    Args:
        signing_key: Your webhook signing key, as the 96 hexadecimal characters that AlsoAsked showed.
        raw_body: The request body as bytes, exactly as your server received it.
        timestamp: The value of the X-AlsoAsked-Timestamp header, or None if the header is missing.
        signature: The value of the X-AlsoAsked-Signature header, or None if the header is missing.

    Raises:
        ValueError: If the signing key is empty.
    """
    if not signing_key:
        raise ValueError("The webhook signing key is empty.")
    if timestamp is None or signature is None:
        return False
    # A Unix time in seconds has about 10 digits. The length check also keeps int() from failing on a huge value.
    if not (timestamp.isascii() and timestamp.isdigit() and len(timestamp) <= 12):
        return False
    if abs(time.time() - int(timestamp)) > MAX_AGE_SECONDS:
        return False

    message = raw_body + b"." + timestamp.encode("ascii")
    expected = hmac.new(signing_key.encode("utf-8"), message, hashlib.sha384).hexdigest()
    # compare_digest takes the same time whether or not the signatures match.
    return hmac.compare_digest(expected.encode("ascii"), signature.encode("utf-8"))
```

Give the `raw_body` argument of the Python `verify` function the request body as bytes. Don't give it parsed JSON.
The following example uses the `verify` function in a Flask webhook endpoint. The webhook signing key comes from an
environment variable:

```python
import os

from flask import Flask, request

app = Flask(__name__)
SIGNING_KEY = os.environ["ALSOASKED_WEBHOOK_SIGNING_KEY"]


@app.post("/alsoasked-webhooks")
def alsoasked_webhook():
    is_valid = verify(
        SIGNING_KEY,
        request.get_data(),
        request.headers.get("X-AlsoAsked-Timestamp"),
        request.headers.get("X-AlsoAsked-Signature"),
    )
    if not is_valid:
        return "", 401

    event = request.get_json()
    # Process the webhook event here, or save it and process it after you respond.
    return "", 204
```

### Verify a signature in Node.js

The following `verify` function in Node.js uses the `crypto` module. The function returns `true` if the signature is
correct and the timestamp is recent. Otherwise, the function returns `false`, also when a header is missing. If the
signing key is empty, the function throws an error instead: anyone can make a signature with an empty key, so an empty
key is a setup mistake, not a webhook event to answer.

```javascript
const crypto = require('node:crypto');

const MAX_AGE_SECONDS = 300; // 5 minutes

/**
 * Check that AlsoAsked signed a webhook event and that its timestamp is recent.
 *
 * @param {string} signingKey Your webhook signing key, as the 96 hexadecimal characters that AlsoAsked showed.
 * @param {Buffer} rawBody The request body, exactly as your server received it.
 * @param {string | undefined} timestamp The value of the X-AlsoAsked-Timestamp header.
 * @param {string | undefined} signature The value of the X-AlsoAsked-Signature header.
 * @returns {boolean} true if the signature is correct and the timestamp is recent.
 * @throws {Error} if the signing key is empty.
 */
function verify(signingKey, rawBody, timestamp, signature) {
  if (typeof signingKey !== 'string' || signingKey === '') {
    throw new Error('The webhook signing key is empty.');
  }
  if (typeof timestamp !== 'string' || typeof signature !== 'string') {
    return false;
  }
  if (!/^\d+$/.test(timestamp)) {
    return false;
  }
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - Number(timestamp)) > MAX_AGE_SECONDS) {
    return false;
  }

  const expected = crypto
    .createHmac('sha384', signingKey)
    .update(rawBody)
    .update('.' + timestamp)
    .digest('hex');

  // timingSafeEqual takes the same time whether or not the signatures match. It needs buffers of equal length.
  const expectedBuffer = Buffer.from(expected, 'utf8');
  const signatureBuffer = Buffer.from(signature, 'utf8');
  return expectedBuffer.length === signatureBuffer.length
    && crypto.timingSafeEqual(expectedBuffer, signatureBuffer);
}

module.exports = { verify };
```

Give the `rawBody` argument of the Node.js `verify` function the request body as a `Buffer`. The following example
uses the `verify` function in an Express webhook endpoint. The webhook signing key comes from an environment variable:

```javascript
const express = require('express');

const app = express();
const SIGNING_KEY = process.env.ALSOASKED_WEBHOOK_SIGNING_KEY;

// express.raw gives the body as a Buffer. Don't use express.json on this route.
const rawJson = express.raw({ type: 'application/json', limit: '300mb' });

app.post('/alsoasked-webhooks', rawJson, (req, res) => {
  const isValid = Buffer.isBuffer(req.body) && verify(
    SIGNING_KEY,
    req.body,
    req.get('X-AlsoAsked-Timestamp'),
    req.get('X-AlsoAsked-Signature'),
  );
  if (!isValid) {
    res.sendStatus(401);
    return;
  }

  const event = JSON.parse(req.body.toString('utf8'));
  // Process the webhook event here, or save it and process it after you respond.
  res.sendStatus(204);
});
```

The `limit` option matters: by default, Express rejects a body larger than 100 KB, and the body of a webhook event for
a search with 1,000 terms can be about 250 MB at a depth of `3`. See [Webhook request](./webhooks.md#webhook-request).

### Verify a signature in PHP

The following `verify` function in PHP uses the `hash_hmac` function and the `hash_equals` function. The function
returns `true` if the signature is correct and the timestamp is recent. Otherwise, the function returns `false`, also
when a header is missing. If the signing key is empty, the function throws an error instead: anyone can make a signature
with an empty key, so an empty key is a setup mistake, not a webhook event to answer.

```php
<?php

declare(strict_types=1);

const MAX_AGE_SECONDS = 300; // 5 minutes

/**
 * Check that AlsoAsked signed a webhook event and that its timestamp is recent.
 *
 * @param string $signingKey Your webhook signing key, as the 96 hexadecimal characters that AlsoAsked showed.
 * @param string $rawBody The request body, exactly as your server received it.
 * @param string|null $timestamp The value of the X-AlsoAsked-Timestamp header, or null if the header is missing.
 * @param string|null $signature The value of the X-AlsoAsked-Signature header, or null if the header is missing.
 *
 * @return bool true if the signature is correct and the timestamp is recent.
 *
 * @throws InvalidArgumentException if the signing key is empty.
 */
function verify(string $signingKey, string $rawBody, ?string $timestamp, ?string $signature): bool
{
    if ($signingKey === '') {
        throw new InvalidArgumentException('The webhook signing key is empty.');
    }
    if ($timestamp === null || $signature === null) {
        return false;
    }
    if (!ctype_digit($timestamp)) {
        return false;
    }
    if (abs(time() - (int) $timestamp) > MAX_AGE_SECONDS) {
        return false;
    }

    $expected = hash_hmac('sha384', $rawBody . '.' . $timestamp, $signingKey);

    // hash_equals takes the same time whether or not the signatures match.
    return hash_equals($expected, $signature);
}
```

Give the `$rawBody` argument of the PHP `verify` function the request body as a string. Don't give it the result of
`json_decode`. The following example uses the `verify` function in a PHP script that's the webhook endpoint. The
webhook signing key comes from an environment variable:

```php
$signingKey = (string) getenv('ALSOASKED_WEBHOOK_SIGNING_KEY');
$rawBody = (string) file_get_contents('php://input');

$isValid = verify(
    $signingKey,
    $rawBody,
    $_SERVER['HTTP_X_ALSOASKED_TIMESTAMP'] ?? null,
    $_SERVER['HTTP_X_ALSOASKED_SIGNATURE'] ?? null,
);

if (!$isValid) {
    http_response_code(401);
    exit;
}

$event = json_decode($rawBody, true, flags: JSON_THROW_ON_ERROR);
// Process the webhook event here, or save it and process it after you respond.
http_response_code(204);
```

## Result

If the signature is correct and the timestamp is recent, an SDK's verify function returns the webhook event, and the
`verify` function of the standard-library examples returns `true` (`True` in Python). Your webhook endpoint can then
use the webhook event. Without an SDK, parse the JSON in the request body only after the signature is correct.

If an SDK raises its verification error, or the `verify` function returns `false` (`False` in Python), reject the
request, for example with the status code `401 Unauthorized`, and don't use the request body.

## Common mistakes

A signature can fail to match even when AlsoAsked sent the webhook event. The following mistakes are the usual causes:

- **Parsing the JSON and serializing the JSON again.** The request body escapes a slash (`/`) as `\/` and each character
  outside the American Standard Code for Information Interchange (ASCII) set as `\uXXXX`. For example, the request body
  contains `https:\/\/example.com` and `caf\u00e9`. If you parse the JSON and serialize the JSON again, the new bytes
  can differ from the request body, and the signature doesn't match. Use the raw request body exactly as AlsoAsked sent
  the request body.
- **Joining the values in the wrong order.** The signature uses the raw request body first, then a period (`.`), then
  the value of the `X-AlsoAsked-Timestamp` header. If you put the timestamp first, the signature doesn't match.
- **Changing the request body.** Don't trim spaces or line breaks from the request body, and don't change the character
  encoding. Any change to the bytes changes the signature.
- **Comparing the signatures with `==` or `===`.** A normal string comparison can take less time when the first
  characters differ, and an attacker can use the difference in time to guess a signature. Use a constant-time
  comparison function, such as `hmac.compare_digest` in Python, `crypto.timingSafeEqual` in Node.js, or `hash_equals`
  in PHP.
- **Using an old webhook signing key.** After you select **Regenerate signing key**, the old webhook signing key
  doesn't match the signature of new webhook events. Update the webhook signing key on your server, exactly as
  AlsoAsked showed it, with no extra spaces from the copy.

## IP addresses of webhook events

AlsoAsked sends webhook events from the IP address `18.168.235.198`.

If your firewall allows requests only from known IP addresses, allow this IP address for your webhook endpoint. An IP
address doesn't show that AlsoAsked sent a webhook event, so verify the signature of each webhook event too.

## If there is a problem

| Problem | Cause | What to do |
| --- | --- | --- |
| The signature never matches. | Your code makes the signature from different bytes or with a different key. The usual causes are JSON that your code parsed and serialized again, values joined in the wrong order, and an old webhook signing key. | Check each item in [Common mistakes](#common-mistakes). If you lost the webhook signing key, select **Regenerate signing key**. |
| The signature matches only for some webhook events. | Your server, your proxy, or your web framework changes the request body, for example it trims the request body or changes the character encoding. | Read the raw request body before any middleware changes the request body. |
| An SDK raises its verification error, or the `verify` function returns `false`, for every webhook event, but the signature is correct. | The clock on your server is wrong, so the timestamp looks more than 5 minutes older or newer than the clock of your server. | Synchronize the clock on your server, for example with the Network Time Protocol (NTP). |
| Node.js throws `RangeError` from `crypto.timingSafeEqual`. | The 2 buffers have different lengths. | Compare the lengths of the 2 buffers before you call `crypto.timingSafeEqual`, as the Node.js `verify` function does. |

## Related

- [Webhooks](./webhooks.md)
- [OpenAPI specification](../openapi/openapi.yaml)
