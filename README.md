# AlsoAsked API specification and documentation

This repository is the source of the AlsoAsked API documentation. To call the API from Python, TypeScript, PHP, .NET,
Rust, or Go, use an official AlsoAsked SDK: see [Official SDKs](docs/sdks.md).

The repository has these parts:

- `src/`: the OpenAPI 3.1 source of API v1.1, split into files. `src/openapi.yaml` is the entry point.
- `openapi/openapi.yaml`: the bundled OpenAPI file. `npm run bundle` generates it, and the pre-commit hook bundles it
  for each commit. Don't edit it by hand. The bundle step also adds each SDK's code sample to each request operation
  (`x-codeSamples`), copied from the guide pages by `tools/add-code-samples.mjs`.
- `openapi/openapi-v1.yaml`: the OpenAPI file of API v1. It has no source in `src/`. The AlsoAsked API uses it to check
  requests to API v1. It is frozen on purpose: it doesn't get the newer behaviour that API v1 shares with
  API v1.1 (the `Idempotency-Key` header, the error types `unknown_endpoint` and `method_not_allowed`), and it still
  lists `under_maintenance`. Change it only for a request rule that both versions check, such as the list of regions,
  and then by hand.
- `docs/`: the guide pages, in Markdown. `tools/navigation.json` sets their order.
- `style/`: the style guide (`style/README.md`) and the termbase (`style/termbase.yaml`). `npm run style` generates the
  Vale term rule, `docs/glossary.md`, and `llms.txt` from them.
- `site/`: the Docusaurus site that publishes the guides and the API reference.

## Commands

| Command | What it does |
| --- | --- |
| `npm run bundle` | Bundles `src/` into `openapi/openapi.yaml`. |
| `npm run style` | Regenerates the term rule, the glossary, and `llms.txt`. |
| `npm run lint` | Checks the generated files, the YAML, the OpenAPI file, the prose (Vale), and the links between the guides. |

The pre-commit hook runs `npm run lint` and `npm run bundle`.

## Licence

The OpenAPI files in `src/` and `openapi/` are licensed under the MIT License, so you can use them to generate or test
API clients. For Python, TypeScript, PHP, .NET, Rust, and Go, use an official AlsoAsked SDK instead of a generated
client: see [Official SDKs](docs/sdks.md). The other files aren't covered by the licence. See [LICENSE](LICENSE).
