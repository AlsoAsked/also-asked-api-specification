// Adds the SDK code samples to the bundled OpenAPI file (openapi/openapi.yaml) as `x-codeSamples`, one for each SDK on
// each request operation. tools/bundle.sh runs it after `redocly bundle`.
//
// The samples aren't written here or in src/: each one is the code block of a guide page that the snippet script
// filled from an SDK release and recorded in tools/sdk-snippets.json, so `npm run check:docs` has checked it, and the
// SDK's CI runs it. This script copies the block of the page that the record names. It fails if an operation lacks
// a sample, so the API reference never shows a tab without one.
//
// It inserts text after each `operationId:` line instead of rewriting the whole file, so the rest of the bundle
// stays exactly as `redocly bundle` wrote it.
import { readFileSync, writeFileSync } from 'node:fs';
import { parseDocument, stringify } from 'yaml';

const BUNDLE = 'openapi/openapi.yaml';
const RECORD = 'tools/sdk-snippets.json';

// The region of each request operation, and each SDK: its snippet language, the `lang` that the site's language tab
// matches (`codeSampleLanguage` in site/docusaurus.config.ts), and the fence of its blocks.
const OPERATIONS = {
  getAccount: 'get_account',
  listSearches: 'list_searches',
  performSearch: 'perform_search',
  getSearch: 'get_search',
  deleteSearch: 'delete_search',
};
const SDKS = [
  { language: 'python', lang: 'Python', label: 'Python SDK', fence: 'python' },
  { language: 'typescript', lang: 'TypeScript', label: 'TypeScript SDK', fence: 'ts' },
  { language: 'php', lang: 'PHP', label: 'PHP SDK', fence: 'php' },
  { language: 'dotnet', lang: 'C#', label: '.NET SDK', fence: 'csharp' },
  { language: 'rust', lang: 'Rust', label: 'Rust SDK', fence: 'rust' },
  { language: 'go', lang: 'Go', label: 'Go SDK', fence: 'go' },
];

const record = JSON.parse(readFileSync(RECORD, 'utf8')).snippets;

// Returns the code block after the region's marker on the page that the record names.
function sample(language, region, fence) {
  const entries = record.filter(
    (entry) => (entry.kind ?? 'snippet') === 'snippet' && entry.language === language && entry.region === region,
  );
  if (entries.length !== 1) {
    throw new Error(`${RECORD} has ${entries.length} pages with ${language}/${region}; the code sample needs exactly 1.`);
  }
  const { page } = entries[0];
  const lines = readFileSync(page, 'utf8').split('\n');
  const marker = lines.indexOf(`<!-- snippet: ${language}/${region} -->`);
  if (marker < 0 || lines[marker + 1] !== `\`\`\`${fence}`) {
    throw new Error(`${page} has no ${language}/${region} block after its marker.`);
  }
  const end = lines.indexOf('```', marker + 2);
  const code = lines.slice(marker + 2, end);
  if (end < 0 || code.length === 0) {
    throw new Error(`${page}: the ${language}/${region} block is empty; run the snippet script.`);
  }
  return `${code.join('\n')}\n`;
}

let bundle = readFileSync(BUNDLE, 'utf8');
for (const [operationId, region] of Object.entries(OPERATIONS)) {
  const line = new RegExp(`^( +)operationId: ${operationId}\\n`, 'm');
  const match = line.exec(bundle);
  if (!match || line.test(bundle.slice(match.index + match[0].length))) {
    throw new Error(`${BUNDLE} needs exactly one operation ${operationId}.`);
  }
  const samples = SDKS.map(({ language, lang, label, fence }) => ({ lang, label, source: sample(language, region, fence) }));
  const indent = match[1];
  const block = stringify({ 'x-codeSamples': samples }, { lineWidth: 0 })
    .trimEnd()
    .split('\n')
    .map((text) => (text ? indent + text : text))
    .join('\n');
  const at = match.index + match[0].length;
  bundle = `${bundle.slice(0, at)}${block}\n${bundle.slice(at)}`;
}

// The inserted text must read back as the samples, at the right place.
const document = parseDocument(bundle);
if (document.errors.length) {
  throw new Error(`The bundle with code samples isn't valid YAML: ${document.errors[0].message}`);
}
const paths = document.toJS().paths;
const found = Object.values(paths).flatMap((item) => Object.values(item).filter((operation) => operation?.operationId));
for (const [operationId, region] of Object.entries(OPERATIONS)) {
  const operation = found.find((candidate) => candidate.operationId === operationId);
  const sources = (operation?.['x-codeSamples'] ?? []).map((entry) => entry.source);
  const expected = SDKS.map(({ language, fence }) => sample(language, region, fence));
  if (JSON.stringify(sources) !== JSON.stringify(expected)) {
    throw new Error(`The code samples of ${operationId} don't read back from ${BUNDLE}.`);
  }
}

writeFileSync(BUNDLE, bundle);
console.log(`Added ${Object.keys(OPERATIONS).length * SDKS.length} SDK code samples to ${BUNDLE}.`);
