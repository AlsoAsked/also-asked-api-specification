---
title: Account details
description: Get your account details with an AlsoAsked SDK or the GET /v1.1/account endpoint, and find its fields and the X-AlsoAsked-Credits header that shows your remaining credits.
type: reference
---

# Account details

The `GET /v1.1/account` endpoint returns the account that owns the API key in the request. This page lists the fields
in the response body, how the sandbox API changes them, and the `X-AlsoAsked-Credits` header.

## Account endpoint

Send a request to the `GET /v1.1/account` endpoint to get the details of your account. The API returns the account that
owns the API key in the `X-Api-Key` header of the request.

| API | URL |
| --- | --- |
| Live API | `https://alsoaskedapi.com/v1.1/account` |
| Sandbox API | `https://sandbox.alsoaskedapi.com/v1.1/account` |

## Account fields

The response body of the `GET /v1.1/account` endpoint is a JSON object with these fields. On the sandbox API, the credit
fields and the `plan_type` field have different values. For details, see
[Account fields on the sandbox API](#account-fields-on-the-sandbox-api).

| Name | Type | Description |
| --- | --- | --- |
| `id` | string | The ID of the account. |
| `name` | string | The name of the account. |
| `email` | string | The email address of the account. |
| `plan_type` | string | The plan of the account. On the live API, the value is always `pro`, because the live API returns `402 Payment Required` to an account without a Pro plan. |
| `credits` | integer | The total credits of the account: the value of the `web_credits` field plus the value of the `api_credits` field. |
| `web_credits` | integer | The plan credits of the account: the credits that come with the plan. |
| `api_credits` | integer | The pay-as-you-go credits of the account: the credits that you bought. |
| `credits_reset_at` | string | The date and time when the plan credits of the account renew next, in ISO 8601 format. When plan credits renew, AlsoAsked resets them to the full amount of your plan. On the sandbox API, the date and time when the sandbox credits reset next. |
| `registered_at` | string | The date and time of the registration of the account, in ISO 8601 format. |

The `web_credits` and `api_credits` fields have their names from an earlier time, when pay-as-you-go credits paid only
for searches on the AlsoAsked API. Pay-as-you-go credits now also pay for searches on the AlsoAsked website. The field
names stay the same for backward compatibility: the `web_credits` field has your plan credits, and the `api_credits`
field has your pay-as-you-go credits.

The SDKs give the account fields the names of their language, and name the two credit fields after what they hold:

| Field | Python SDK and Rust SDK | TypeScript SDK and PHP SDK | .NET SDK and Go SDK |
| --- | --- | --- | --- |
| `plan_type` | `plan_type` | `planType` | `PlanType` |
| `web_credits` | `plan_credits` | `planCredits` | `PlanCredits` |
| `api_credits` | `pay_as_you_go_credits` | `payAsYouGoCredits` | `PayAsYouGoCredits` |
| `credits_reset_at` | `credits_reset_at` | `creditsResetAt` | `CreditsResetAt` |
| `registered_at` | `registered_at` | `registeredAt` | `RegisteredAt` |

The `id`, `name`, `email`, and `credits` fields have the same names in each SDK, apart from a first capital letter in
.NET (`Id`, `Name`, `Email`, `Credits`) and Go (`ID`, `Name`, `Email`, `Credits`).

## Account fields on the sandbox API

The sandbox API has its own credits, which are separate from the credits of your plan. On the sandbox API, the
`GET /v1.1/account` endpoint returns the sandbox credits in the account fields:

| Name | Value on the sandbox API |
| --- | --- |
| `credits` | The sandbox credits. |
| `web_credits` | The sandbox credits. |
| `api_credits` | `0` |
| `plan_type` | `pro` |
| `credits_reset_at` | The date and time when the sandbox credits reset next, 24 hours after the last reset. |

Each account has 1,000 sandbox credits. For details, see [Sandbox API](./sandbox.md).

## Credits header

Responses from all endpoints of the live API and the sandbox API have the `X-AlsoAsked-Credits` header, not only the
`GET /v1.1/account` endpoint. The value is the number of credits that remain in the account after the request:

- On the live API, the `X-AlsoAsked-Credits` header has the plan credits plus the pay-as-you-go credits.
- On the sandbox API, the `X-AlsoAsked-Credits` header has the sandbox credits.

Some error responses don't have the header, for example `401 Unauthorized`, `403 Forbidden`, and
`402 Payment Required` with the error type `insufficient_plan`. For the full list, see
[Credits](./credits.md#check-your-credits).

## Get the account details

The following sections get the account details from the live API and print the plan and the credits.

### Get the account details with the Python SDK

The `alsoasked` package's `get_account` method returns the account. See [Python SDK](./sdk-python.md#methods).

<!-- snippet: python/get_account -->
```python
"""Print the account's credits and plan."""

import alsoasked

with alsoasked.AlsoAskedClient.from_env() as client:
    account = client.get_account()
print(f"Plan: {account.plan_type}")
print(
    f"Credits: {account.credits} (plan {account.plan_credits}, pay as you go {account.pay_as_you_go_credits})"
)
if account.meta.rate_limit is not None:
    print(
        f"Rate limit: {account.meta.rate_limit.remaining} of {account.meta.rate_limit.limit} left"
    )
```

### Get the account details with the TypeScript SDK

The `alsoasked` package's `getAccount` method returns the account. See [TypeScript SDK](./sdk-typescript.md#methods).

<!-- snippet: typescript/get_account -->
```ts
import { AlsoAskedClient } from 'alsoasked';

const client = AlsoAskedClient.fromEnv();
const account = await client.getAccount();

console.log(`Plan: ${account.planType}`);
console.log(
  `Credits: ${account.credits} (plan ${account.planCredits}, pay as you go ${account.payAsYouGoCredits})`,
);
if (account.meta.rateLimit !== undefined) {
  console.log(
    `Rate limit: ${account.meta.rateLimit.remaining} of ${account.meta.rateLimit.limit} left`,
  );
}
```

### Get the account details with the PHP SDK

The `alsoasked/also-asked-php` package's `getAccount` method returns the account. See
[PHP SDK](./sdk-php.md#methods).

<!-- snippet: php/get_account -->
```php
use AlsoAsked\Api\AlsoAskedClient;

$client = AlsoAskedClient::fromEnv();
$account = $client->getAccount();

echo "Plan: {$account->planType->value}\n";
echo "Credits: {$account->credits} (plan {$account->planCredits}, pay as you go {$account->payAsYouGoCredits})\n";
if ($account->meta->rateLimit !== null) {
    echo "Rate limit: {$account->meta->rateLimit->remaining} of {$account->meta->rateLimit->limit} left\n";
}
```

### Get the account details with the .NET SDK

The `AlsoAsked` package's `GetAccountAsync` method returns the account. See [.NET SDK](./sdk-dotnet.md#methods).

<!-- snippet: dotnet/get_account -->
```csharp
using AlsoAsked;

var client = AlsoAskedClient.FromEnvironmentVariables();
var account = await client.GetAccountAsync();

Console.WriteLine($"Plan: {account.PlanType}");
Console.WriteLine(
    $"Credits: {account.Credits} (plan {account.PlanCredits}, pay as you go {account.PayAsYouGoCredits})"
);
if (account.Meta.RateLimit is { } rateLimit)
{
    Console.WriteLine($"Rate limit: {rateLimit.Remaining} of {rateLimit.Limit} left");
}
```

### Get the account details with the Rust SDK

The `alsoasked` crate's `get_account` method returns the account. See [Rust SDK](./sdk-rust.md#methods).

<!-- snippet: rust/get_account -->
```rust
use alsoasked::Client;

#[tokio::main]
async fn main() -> Result<(), alsoasked::Error> {
    let client = Client::from_env()?;
    let account = client.get_account().await?;

    println!("Plan: {}", account.plan_type.as_str());
    println!(
        "Credits: {} (plan {}, pay as you go {})",
        account.credits, account.plan_credits, account.pay_as_you_go_credits
    );
    if let Some(rate_limit) = &account.meta.rate_limit {
        println!(
            "Rate limit: {} of {} left",
            rate_limit.remaining, rate_limit.limit
        );
    }
    Ok(())
}
```

### Get the account details with the Go SDK

The `github.com/AlsoAsked/also-asked-go` module's `GetAccount` method returns the account. See
[Go SDK](./sdk-go.md#methods).

<!-- snippet: go/get_account -->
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
	account, err := client.GetAccount(context.Background())
	if err != nil {
		log.Fatal(err)
	}
	fmt.Println("Plan:", account.PlanType)
	fmt.Printf("Credits: %d (plan %d, pay as you go %d)\n", account.Credits, account.PlanCredits, account.PayAsYouGoCredits)
	if meta := account.Meta; meta != nil && meta.RateLimit != nil {
		fmt.Printf("Rate limit: %d of %d left\n", meta.RateLimit.Remaining, meta.RateLimit.Limit)
	}
}
```

### Get the account details with HTTP

Send a request to the `GET /v1.1/account` endpoint. Replace `YOUR_LIVE_API_KEY` with your live API key:

```bash
curl --request GET 'https://alsoaskedapi.com/v1.1/account' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

The following JSON is an example response body from the `GET /v1.1/account` endpoint:

```json
{
  "id": "6G8QgoK9ar0E1pB7Rl0LN5mxljdAvBWb",
  "name": "Mantis Toboggan",
  "email": "mantis.toboggan@example.com",
  "plan_type": "pro",
  "credits": 110,
  "web_credits": 100,
  "api_credits": 10,
  "credits_reset_at": "2023-02-01T00:00:00+00:00",
  "registered_at": "2023-01-01T00:00:00+00:00"
}
```

## Teams

If you're a member of a team, the team owner's plan and credits apply to your API requests. The `GET /v1.1/account`
endpoint returns a mix of the 2 accounts:

| Fields | Whose values |
| --- | --- |
| `id`, `name`, `email`, `registered_at` | Your own account's. |
| `plan_type`, `credits`, `web_credits`, `api_credits`, `credits_reset_at` | The team owner's. |

Your searches use the team owner's credits. Your API keys, your webhook endpoints, your webhook signing key, and your
sandbox credits are your own. AlsoAsked turns API access on or off for each account, so a team member can get the
`api_access_disabled` error even if the team owner can use the API.

In the response of the `GET /v1.1/search` endpoint, a team member sees only their own searches. A team administrator
sees the searches of the team members, but not the searches of the team owner. The team owner sees every search of the
team. For details, see [Manage your search history](./search-history.md#searches-in-your-search-history).

## If your plan changes

The live API needs a Pro plan. If your account, or the owner of your team, no longer has a Pro plan, these things
happen:

- Every endpoint of the live API returns `402 Payment Required` with the error type `insufficient_plan`, including
  `GET /v1.1/account` and `GET /v1.1/search`.
- Searches that are already running finish, and AlsoAsked still refunds the terms that fail or have no results. If your
  account has the Free plan by then, AlsoAsked returns the refund of plan credits to the credits of the Free plan.
- Webhook events for the live API that AlsoAsked hasn't sent yet fail, and AlsoAsked doesn't send them again.
- The sandbox API keeps working.
- AlsoAsked keeps your API keys, webhook endpoints, and pay-as-you-go credits. They work again when you have a Pro plan
  again.

If you cancel a Pro plan, the plan stays active until the end of the period that you paid for. If a payment is overdue,
the Pro plan stops until the payment succeeds.

## Related

- [Authenticate requests](./authentication.md)
- [Credits](./credits.md)
- [Sandbox API](./sandbox.md)
- [OpenAPI specification](../openapi/openapi.yaml)
