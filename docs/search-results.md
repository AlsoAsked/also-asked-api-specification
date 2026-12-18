---
title: Search results
description: Find the fields of the search object, its queries, and its results, and learn how to get the results as a tree or as a flat list.
type: reference
---

# Search results

The `POST /v1.1/search` endpoint and the `GET /v1.1/search/{searchId}` endpoint return a search object. This page lists
the fields of the search object, of each query, and of each result. It also explains the `position` field and the
`results_format` query parameter.

## Structure of a search

The search object that the `POST /v1.1/search` endpoint and the `GET /v1.1/search/{searchId}` endpoint return has 4
levels:

1. **Search**: the search object has an ID, a status, the fields that you sent, and the `queries` field.
2. **Queries**: the `queries` field has one query for each term in the search. The `term` field of each query has the
   term.
3. **Results**: the `results` field of each query has the top-level results for the term.
4. **Child results**: the `results` field of each result has its child results. A child result can have child results
   too.

The search object has no `terms` field. To find the terms of a search, read the `term` field of each query in the
`queries` field.

### Field names in the SDKs

The SDKs return the same 4 levels as objects. Each SDK names the fields in the casing of its language. The Python SDK
and the Rust SDK use the names of the API, the TypeScript SDK and the PHP SDK join the words with a capital letter,
and the .NET SDK and the Go SDK also start with a capital letter. For example, the `answer_excerpt` field is
`answer_excerpt` in Python and Rust, `answerExcerpt` in TypeScript and PHP, and `AnswerExcerpt` in .NET and Go. Every
SDK puts the `latitude` and `longitude` fields of a search together in one `coordinates` field (`Coordinates` in .NET
and Go).

Each SDK also has helpers for the tree of results. The depth-first helper of a search, a query, or a result visits each
result before its child results, so one loop reads every result: `results_depth_first()` in Python and Rust,
`resultsDepthFirst()` in TypeScript and PHP, and `ResultsDepthFirst()` in .NET and Go. A query has a helper that says
whether its status is `success`: `is_success` in Python, `isSuccess` in TypeScript, `isSuccess()` in PHP, `IsSuccess` in
.NET, `is_success()` in Rust, and `IsSuccess()` in Go. A search has a helper that says whether it's complete:
`is_complete` in Python, `isComplete` in TypeScript, `isComplete()` in PHP, `IsComplete` in .NET, `is_complete()` in
Rust, and `IsComplete()` in Go. To find whether a search is deleted, read its `deleted` field (`Deleted` in .NET and
Go), which a search in a list of your searches has too.

## Search fields

The response body of the `POST /v1.1/search` endpoint and the `GET /v1.1/search/{searchId}` endpoint is a search object
with these fields:

| Name | Type | Description |
| --- | --- | --- |
| `id` | string | The ID of the search: 32 letters and digits. Use the ID in the `GET /v1.1/search/{searchId}` endpoint. |
| `language` | string or `null` | The language code of the search, for example `en`. |
| `region` | string or `null` | The region code of the search, for example `us`. |
| `latitude` | number or `null` | The latitude of the search. |
| `longitude` | number or `null` | The longitude of the search. |
| `status` | string or `null` | The status of the search. For the values, see [Search status](#search-status). |
| `deleted` | boolean | `true` if the search is deleted, otherwise `false`. |
| `depth` | integer or `null` | The depth of the search: `1`, `2`, or `3`. |
| `cached` | boolean or `null` | `true` if at least one term of the search used results that AlsoAsked stored for an earlier search, instead of new results from Google. On the sandbox API, the value is `false`. |
| `created_at` | string | The date and time when AlsoAsked created the search, in ISO 8601 format. |
| `updated_at` | string | The date and time when the search last changed, in ISO 8601 format. |
| `cached_at` | string or `null` | The date and time when AlsoAsked stored the oldest of the earlier results that the search used, in ISO 8601 format. The value is `null` if no term used stored results, or on the sandbox API. |
| `queries` | array or `null` | One query for each unique term in the search, in the order of the terms in the request. The value is `null` until the search is complete, and for a deleted search. For the fields, see [Query fields](#query-fields). |

A search that gets new results from Google has `cached` set to `false` and `cached_at` set to `null`, even after
AlsoAsked stores its results for later searches. To get new results instead of stored results, set the `fresh` field to
`true` when you perform the search.

## Search status

The `status` field of the search object has one of these values. A term that gets new results from Google usually
goes through the first 4 statuses in this order, and every term ends with one of the last 3. A term with stored results
has the status `success` immediately:

| Status | Meaning |
| --- | --- |
| `queueing` | AlsoAsked recorded the search, and the term waits for AlsoAsked to start it. |
| `pending` | AlsoAsked started the term, and the term waits for its turn to get results from Google. |
| `running` | AlsoAsked is getting the results for the term from Google. |
| `fetching` | The results from Google are ready, and AlsoAsked is storing them. |
| `success` | The term succeeded. |
| `no_results` | Google has no results for the term. AlsoAsked refunds the credits of the term. |
| `error` | The term failed. AlsoAsked refunds the credits of the term. |

A search is complete when its status is `success`, `no_results`, or `error`. For a deleted search, the `status` field
is `null`. For how the status of a search with more than 1 term comes from its terms, see
[Status of a search with more than one term](./how-a-search-runs.md#status-of-a-search-with-more-than-one-term).

The `queries` field of the search object is `null` until the search is complete. When the search is complete, the
`queries` field has one query for each unique term in the search, and each query has its own `status` field. A search
with the status `success` has at least one term with results, and can also have terms with the status `no_results` or
`error`. For details, see [How a search runs](./how-a-search-runs.md).

The status of a complete search doesn't change. To know when a search is complete, check the `status` field, not the
`queries` field.

## Fields of a deleted search

If a search is deleted, the `deleted` field of the search object is `true`. These fields of a deleted search object are
`null`:

- `language`
- `region`
- `latitude`
- `longitude`
- `status`
- `depth`
- `cached`
- `cached_at`
- `queries`

The `id` field and the `created_at` field of a deleted search object keep their values, and the `updated_at` field has
the time when you deleted the search. For details, see [Manage your search history](./search-history.md).

## Query fields

Each query in the `queries` field of the search object has these fields:

| Name | Type | Description |
| --- | --- | --- |
| `term` | string | The term of the query. |
| `status` | string | The status of the term: `success`, `no_results`, or `error`. AlsoAsked refunds the credits of a term with the status `no_results` or `error`. |
| `language_fallback` | boolean or `null` | `true` if AlsoAsked found no results in the language of the search, and searched in the default language of the region instead. |
| `region_fallback` | boolean or `null` | `true` if AlsoAsked found no results in the region of the search, and searched in the default region of the language instead. |
| `results` | array or `null` | The results for the term. For the fields, see [Result fields](#result-fields). |

If the term of a query has no stored results, the `language_fallback` field, the `region_fallback` field, and the
`results` field of the query are `null`. This is always the case for a query with the status `no_results`, and usually
for a query with the status `error`. The status of a query and its `results` field are separate:

- A query with the status `success` can have the value `null` in the `results` field, if it belongs to an older search
  whose stored results AlsoAsked lost.
- A query with the status `error` can have results.

To find out whether a query has results, check its `results` field, not its `status` field.

## Result fields

Each result in the `results` field of a query in the search object has these fields. A child result has the same
fields.

| Name | Type | Description |
| --- | --- | --- |
| `question` | string | The question that Google shows for the term. |
| `position` | array of integers | The place of the result in the results for the term. For details, see [Position of a result](#position-of-a-result). |
| `answer_excerpt` | string or `null` | An excerpt of the answer. The value can be `null` or an empty string if Google showed no answer text. |
| `answer_href` | string or `null` | The URL of the page with the answer. The value can be `null` or an empty string. |
| `answer_page_title` | string or `null` | The title of the page with the answer. The value can be `null` or an empty string. |
| `ai_overview` | boolean | `true` if the answer is an AI overview, otherwise `false`. |
| `ai_overview_hrefs` | array of strings or `null` | The URLs of the sources of the AI overview. The value is `null` or an empty list if the answer isn't an AI overview. |
| `ai_overview_page_titles` | array of strings or `null` | The page titles of the sources of the AI overview. The value is `null` or an empty list if the answer isn't an AI overview. |
| `results` | array | The child results of the result. A result has the `results` field only in the `tree` results format. For details, see [Results formats](#results-formats). |

## Position of a result

The `position` field of a result is an array of numbers. Each number starts at 1. The numbers are the path from the
top-level results to the result:

- A top-level result has 1 number in the `position` field. For example, `[3]` is the third top-level result.
- A child result has 1 number for each level. For example, `[3, 1]` is the first child result of the third top-level
  result.

The following results for the term `When to plant out broad beans?` show the value of the `position` field for each
result:

| `position` field | `question` field |
| --- | --- |
| `[1]` | `When to plant out broad beans?` |
| `[1, 1]` | `When can I transplant broad beans?` |
| `[1, 2]` | `Do broad beans need to be dried before planting?` |

The `position` field has the same value in the `tree` results format and the `flat` results format.

## Results formats

The `results_format` query parameter sets how the `GET /v1.1/search/{searchId}` endpoint lists the results of each
query. Only the `GET /v1.1/search/{searchId}` endpoint has the `results_format` query parameter.

The SDKs always get the `tree` results format. To read the results of a query in depth-first order, as the `flat`
results format lists them, use the depth-first helper of the SDK. See
[Field names in the SDKs](#field-names-in-the-sdks).

| Value | Description |
| --- | --- |
| `tree` (default) | Each child result is in the `results` field of its parent result. The `results` field of a query has only the top-level results. |
| `flat` | The `results` field of a query has all the results for the term in one list, in depth-first order: each result comes before its child results. The results have no `results` field. |

The `position` field of a result has the same value in both results formats. In the `flat` results format, use the
`position` field to find the parent result of a child result.

The following request gets a search in the `flat` results format:

```bash
curl --request GET 'https://alsoaskedapi.com/v1.1/search/9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba?results_format=flat' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

The following JSON shows the first query in the `queries` field of the response body in the `flat` results format. The
example is shortened to 1 top-level result and 1 child result, each with 1 AI overview source. The child result follows
its parent result in the same list, and no result has a `results` field:

```json
{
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
          ]
        },
        {
          "question": "When can I transplant broad beans?",
          "position": [1, 1],
          "answer_excerpt": "Broad beans prefer to be planted in the position where they are to grow, but can be planted in individual pots during the autumn and transplanted in to the ground in the spring.",
          "answer_href": "https://www.rhs.org.uk/education-learning/gardening-children-schools/family-activities/grow-it/grow/broad-beans",
          "answer_page_title": "Grow broad beans with children / RHS Gardening",
          "ai_overview": true,
          "ai_overview_hrefs": [
            "https://www.rhs.org.uk/education-learning/gardening-children-schools/family-activities/grow-it/grow/runner-beans"
          ],
          "ai_overview_page_titles": [
            "Grow runner beans with children / RHS Gardening"
          ]
        }
      ]
    }
  ]
}
```

## Example

The following request gets a search in the default `tree` results format:

```bash
curl --request GET 'https://alsoaskedapi.com/v1.1/search/9J1VrsN0ku2E6xW8M5Xh3zylpfZgIcba' \
  --header 'X-Api-Key: YOUR_LIVE_API_KEY'
```

The following JSON is an example response body from the `GET /v1.1/search/{searchId}` endpoint. The search has 3 terms
and a depth of 3. The example is shortened from the example in the OpenAPI specification: it has fewer results and
fewer AI overview sources.

```json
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
            "https://www.gardenersworld.com/how-to/grow/broad-beans/when-to-plant-out-broad-beans/",
            "https://www.gardenwiseinstitute.org/resources/beans/when-to-plant-fava-beans"
          ],
          "ai_overview_page_titles": [
            "When to plant out broad beans? | Broad beans | Grow | Gardeners' World Magazine",
            "When to plant out fava beans - Gardenwise Institute"
          ],
          "results": [
            {
              "question": "When can I transplant broad beans?",
              "position": [1, 1],
              "answer_excerpt": "Broad beans prefer to be planted in the position where they are to grow, but can be planted in individual pots during the autumn and transplanted in to the ground in the spring.",
              "answer_href": "https://www.rhs.org.uk/education-learning/gardening-children-schools/family-activities/grow-it/grow/broad-beans",
              "answer_page_title": "Grow broad beans with children / RHS Gardening",
              "ai_overview": true,
              "ai_overview_hrefs": [
                "https://www.rhs.org.uk/education-learning/gardening-children-schools/family-activities/grow-it/grow/runner-beans",
                "https://www.rhs.org.uk/education-learning/gardening-children-schools/family-activities/grow-it/grow/carrots"
              ],
              "ai_overview_page_titles": [
                "Grow runner beans with children / RHS Gardening",
                "Sow and tend carrots with kids / RHS Gardening"
              ],
              "results": []
            },
            {
              "question": "Do broad beans need to be dried before planting?",
              "position": [1, 2],
              "answer_excerpt": "Next to potatoes, broad beans are one of the easiest staples to grow. Dried broad beans, or fava beans, are simply beans left in the pod until they rattle. When you've had your fill of fresh, leave the rest on the plant to dry. If it's wet, haul the pods indoors, to shell and dry somewhere warm.",
              "answer_href": "https://www.gardeningknowhow.com/edible/vegetables/broad-bean/drying-broad-beans.htm",
              "answer_page_title": "Drying Broad Beans - Gardening Know How",
              "ai_overview": true,
              "ai_overview_hrefs": [
                "https://www.gardeningknowhow.com/edible/vegetables/broad-bean/drying-broad-beans.htm",
                "https://www.gardenwiseinstitute.org/resources/beans/drying-fava-beans"
              ],
              "ai_overview_page_titles": [
                "Drying Broad Beans - Gardening Know How",
                "Drying fava beans - Gardenwise Institute"
              ],
              "results": []
            }
          ]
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

## Related

- [Perform a search](./perform-a-search.md)
- [Synchronous and asynchronous searches](./searches.md)
- [How a search runs](./how-a-search-runs.md)
- [Manage your search history](./search-history.md)
- [Glossary](./glossary.md)
- [OpenAPI specification](../openapi/openapi.yaml)
