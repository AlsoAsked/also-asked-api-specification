---
title: Authenticate requests
description: Create an API key, and send it with an AlsoAsked SDK or in the X-Api-Key header, so that the AlsoAsked API accepts your requests.
type: task
---

# Authenticate requests

The AlsoAsked API uses an API key to identify your account. Every request to the live API or the sandbox API must
include an API key in the `X-Api-Key` header. This page explains how to create an API key and how to send it
with an SDK or with HTTP.

## Before you start

- You need an AlsoAsked account with a verified email address.
- To use the live API, your account needs a Pro plan. The sandbox API doesn't need a Pro plan.

## Types of API key

AlsoAsked has 2 types of API key. The prefix of the API key shows its type.

| Type of API key | Prefix | Where the API key works |
| --- | --- | --- |
| Live API key | `aa-live-` | Only the live API, at `https://alsoaskedapi.com/v1.1` |
| Sandbox API key | `aa-sandbox-` | Only the sandbox API, at `https://sandbox.alsoaskedapi.com/v1.1` |

A live API key doesn't work on the sandbox API, and a sandbox API key doesn't work on the live API. If you send an API
key to the wrong API, the API rejects it as an invalid API key.

## Create an API key

To create an API key on the AlsoAsked website, do the following steps:

1. Sign in to AlsoAsked, and go to the [**API keys** page](https://alsoasked.com/developer/keys).
2. Select **Create API key**.
3. In the **Name** field, enter a name for the API key. The name is for your reference only.
4. In the **Environment** field, choose **Live** or **Sandbox**.
5. Select **Create key**.
6. Copy the API key, and store it in a safe place. AlsoAsked shows the API key only once.

Each account can have a maximum of 10 API keys. Live API keys and sandbox API keys count together. Deleted API keys
don't count. An API key doesn't expire, and you can't rename it. After you first use an API key, the **API keys** page
shows when it was last accessed. You can create and delete API keys only on the AlsoAsked website, not through the API.

## Keep your API key secret

An API key identifies your account, so anyone with your API key can send requests as your account. Keep each API key
secret:

- Don't put an API key in code that runs in a web browser or in a mobile app. Anyone who uses the web page or the app
  can read the API key from its code, so send requests from your server.
- Don't commit an API key to a code repository.
- If someone else gets your API key, delete the API key and create a new one.

## Send an API key with an SDK

The AlsoAsked SDKs read your API key from the `ALSOASKED_API_KEY` environment variable when you create the client from
the environment (`from_env` in Python and Rust, `fromEnv` in TypeScript and PHP, `FromEnvironmentVariables` in .NET,
and `NewClientFromEnv` in Go), and send it in the `X-Api-Key` header of each request. The SDK picks the API from the
prefix of the API key: a live API key goes to the live API, and a sandbox API key goes to the sandbox API. In tests,
set the client's environment option to the sandbox: a live API key then makes the client fail before it sends any
request, so a test can't spend live credits.

The following examples are a test setup: they need a sandbox API key, and they turn the automatic retries off. In your
app, create the client with no options, and the SDK picks the API from your API key.

### Send an API key with the Python SDK

The `alsoasked` package's `AlsoAskedClient.from_env` method creates the client. See
[Python SDK](./sdk-python.md#create-a-client).

<!-- snippet: python/configuration -->
```python
from alsoasked import AlsoAskedClient, Environment

# max_retries=0 turns the automatic retries off, for example in a test; the default is 2.
with AlsoAskedClient.from_env(environment=Environment.SANDBOX, max_retries=0) as client:
    print(f"Credits: {client.get_account().credits}")
```

### Send an API key with the TypeScript SDK

The `alsoasked` package's `AlsoAskedClient.fromEnv` method creates the client. See
[TypeScript SDK](./sdk-typescript.md#create-a-client).

<!-- snippet: typescript/configuration -->
```ts
import { AlsoAskedClient, Environment } from 'alsoasked';

// `maxRetries: 0` turns the automatic retries off, for example in a test; the default is 2.
const client = AlsoAskedClient.fromEnv({ environment: Environment.SANDBOX, maxRetries: 0 });
const account = await client.getAccount();
console.log(`Credits: ${account.credits}`);
```

### Send an API key with the PHP SDK

The `alsoasked/also-asked-php` package's `AlsoAskedClient::fromEnv` method creates the client. See
[PHP SDK](./sdk-php.md#create-a-client).

<!-- snippet: php/configuration -->
```php
use AlsoAsked\Api\AlsoAskedClient;
use AlsoAsked\Api\Enum\Environment;

// maxRetries: 0 turns the automatic retries off, for example in a test; the default is 2.
$client = AlsoAskedClient::fromEnv(environment: Environment::Sandbox, maxRetries: 0);
echo "Credits: {$client->getAccount()->credits}\n";
```

### Send an API key with the .NET SDK

The `AlsoAsked` package's `AlsoAskedClient.FromEnvironmentVariables` method creates the client. See
[.NET SDK](./sdk-dotnet.md#create-a-client).

<!-- snippet: dotnet/configuration -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables(
    // Production: leave MaxRetries at its default; 0 turns the client's retries off, so CI sees errors at once.
    new AlsoAskedClientOptions { Environment = ApiEnvironment.Sandbox, MaxRetries = 0 }
);
var account = await client.GetAccountAsync();
Console.WriteLine($"Credits: {account.Credits}");
```

### Send an API key with the Rust SDK

The `alsoasked` crate's `Client::builder` method creates the client, with the API key that the code reads from the
`ALSOASKED_API_KEY` environment variable. `Client::from_env` reads the variable for you, and takes no options. See
[Rust SDK](./sdk-rust.md#create-a-client).

<!-- snippet: rust/configuration -->
```rust
use alsoasked::{Client, Environment};

#[tokio::main]
async fn main() -> Result<(), Box<dyn std::error::Error>> {
    let api_key = std::env::var("ALSOASKED_API_KEY")?;
    let mut builder = Client::builder(&api_key).environment(Environment::SANDBOX);
    if let Ok(base_url) = std::env::var("ALSOASKED_BASE_URL")
        && !base_url.is_empty()
    {
        builder = builder.base_url(&base_url);
    }
    let client = builder
        // Production: leave max_retries at its default. 0 turns the client's retries off, so CI
        // sees errors at once.
        .max_retries(0)
        .build()?;
    println!("Credits: {}", client.get_account().await?.credits);
    Ok(())
}
```

### Send an API key with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `alsoasked.NewClientFromEnv` function creates the client. See
[Go SDK](./sdk-go.md#create-a-client).

<!-- snippet: go/configuration -->
```go
client, err := alsoasked.NewClientFromEnv(
	alsoasked.WithEnvironment(alsoasked.EnvironmentSandbox),
	// Production: leave WithMaxRetries at its default of 2; 0 turns the client's retries off, for example in a test.
	alsoasked.WithMaxRetries(0),
)
if err != nil {
	log.Fatal(err)
}
account, err := client.GetAccount(context.Background())
if err != nil {
	log.Fatal(err)
}
fmt.Println("Credits:", account.Credits)
```

### Send an API key with HTTP

Put your API key in the `X-Api-Key` header of each request. See
[Send an API key to the live API](#send-an-api-key-to-the-live-api) and
[Send an API key to the sandbox API](#send-an-api-key-to-the-sandbox-api).

## Send an API key to the live API

To authenticate a request to the live API, put your live API key in the `X-Api-Key` header. A live API key starts with
`aa-live-`. You need an API key in every request to the live API.

The following request gets your account from the live API with the `GET /v1.1/account` endpoint. Replace
`YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request GET 'https://alsoaskedapi.com/v1.1/account' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

## Send an API key to the sandbox API

To authenticate a request to the sandbox API, put your sandbox API key in the `X-Api-Key` header. A sandbox API key
starts with `aa-sandbox-`. You need an API key in every request to the sandbox API.

The following request gets your account from the sandbox API with the `GET /v1.1/account` endpoint. Replace
`YOUR_SANDBOX_API_KEY` with your sandbox API key:

```bash
curl --request GET 'https://sandbox.alsoaskedapi.com/v1.1/account' \
  --header 'X-Api-Key: YOUR_SANDBOX_API_KEY'
```

## Result

If the API accepts the API key in the `X-Api-Key` header, the API returns the status code `200 OK`, and the response
body of the `GET /v1.1/account` endpoint contains the account that owns the API key. For the fields in the response
body, see [Account details](./account.md).

## If there is a problem

If the AlsoAsked API can't authenticate a request, the API returns an error response. The body of an error response
has 2 fields:

| Field | What the field contains |
| --- | --- |
| `status` | The error type, for example `missing_api_key`. Use the `status` field in your code. |
| `message` | Text for people. The text can change, so don't use the `message` field in your code. |

With an SDK, the SDK raises an error class for each error type in this table, and sends the request again itself
for the rows that are safe to retry. See [Error classes in the SDKs](./errors.md#error-classes-in-the-sdks).

The following table shows the authentication errors:

| Problem | Cause | What to do |
| --- | --- | --- |
| Status code `401 Unauthorized`, error type `missing_api_key` | The request doesn't have the `X-Api-Key` header. | Add the `X-Api-Key` header with your API key to the request. |
| Status code `403 Forbidden`, error type `invalid_api_key` | The `X-Api-Key` header is empty. | Put your API key in the `X-Api-Key` header. Check that the variable that holds the API key in your code isn't empty. |
| Status code `403 Forbidden`, error type `invalid_api_key` | The value in the `X-Api-Key` header isn't a valid API key, or someone deleted the API key. | Check that you copied the full API key, or create a new API key. |
| Status code `403 Forbidden`, error type `invalid_api_key` | You sent a live API key to the sandbox API, or a sandbox API key to the live API. | Send a live API key, which starts with `aa-live-`, to the live API, and a sandbox API key, which starts with `aa-sandbox-`, to the sandbox API. |
| Status code `401 Unauthorized`, error type `api_access_disabled` | AlsoAsked turned off API access for your account. AlsoAsked checks API access before it checks the plan, so you can get this error without a Pro plan. | Contact AlsoAsked support at `support@alsoasked.com`. |
| Status code `402 Payment Required`, error type `insufficient_plan` | You sent a live API key to the live API, and your account doesn't have a Pro plan. | Change your plan to Pro, or use the sandbox API, which doesn't need a Pro plan. See [Sandbox API](./sandbox.md) and [If your plan changes](./account.md#if-your-plan-changes). |

For all error types, see [Errors](./errors.md).

## Related

- [Sandbox API](./sandbox.md)
- [Errors](./errors.md)
- [Account details](./account.md)
- [OpenAPI specification](../openapi/openapi.yaml)
