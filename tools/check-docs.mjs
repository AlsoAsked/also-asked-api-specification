#!/usr/bin/env node
// Checks the guide pages against the bundled specification:
// - every relative link and #anchor in docs/*.md and in the OpenAPI text resolves;
// - every JSON body sent to POST /search in a curl example is valid against the request schema;
// - every SDK code block is the copy of an SDK example that tools/sdk-snippets.json records (see "SDK snippets").
// Run after npm run bundle.

import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import GithubSlugger from 'github-slugger';
import { parse } from 'yaml';
import Ajv2020 from 'ajv/dist/2020.js';

const errors = [];
const docs = readdirSync('docs').filter((file) => file.endsWith('.md')).map((file) => join('docs', file));
const withoutCode = (text) => text.replace(/```[\s\S]*?```/g, '');

// Heading anchors, as Docusaurus makes them: github-slugger, with a repeated heading numbered in page order
// ("handle-errors", "handle-errors-1").
function headingAnchors(text) {
  const slugger = new GithubSlugger();
  return new Set([...withoutCode(text).matchAll(/^#{1,6} (.+)$/gm)].map((match) => slugger.slug(match[1].trim().replace(/`/g, ''))));
}
const anchors = new Map(docs.map((file) => [resolve(file), headingAnchors(readFileSync(file, 'utf8'))]));

function checkLink(source, base, link) {
  if (/^(https?:|mailto:)/.test(link)) return;
  const [path, anchor] = link.split('#');
  const target = path ? resolve(base, path) : resolve(source);
  if (!existsSync(target)) {
    errors.push(`${source}: the link target doesn't exist: ${link}`);
  } else if (anchor && anchors.has(target) && !anchors.get(target).has(anchor)) {
    errors.push(`${source}: the anchor doesn't exist: ${link}`);
  }
}

for (const file of docs) {
  for (const match of withoutCode(readFileSync(file, 'utf8')).matchAll(/\]\(([^)\s]+)\)/g)) {
    checkLink(file, dirname(file), match[1]);
  }
}

// Links in the OpenAPI text resolve from the bundle in openapi/.
const sources = readdirSync('src', { recursive: true }).filter((file) => file.endsWith('.yaml')).map((file) => join('src', file));
for (const file of sources) {
  for (const match of readFileSync(file, 'utf8').matchAll(/\]\(([^)\s]+)\)/g)) {
    checkLink(file, 'openapi', match[1]);
  }
}

// Request bodies in curl examples.
const spec = parse(readFileSync('openapi/openapi.yaml', 'utf8'));
const ajv = new Ajv2020({ strict: false, allErrors: true, logger: false });
ajv.addSchema({ $id: 'spec', components: spec.components });
const validate = ajv.compile({ $ref: 'spec#/components/schemas/SearchRequestOptions' });
let bodies = 0;

for (const file of docs) {
  for (const match of readFileSync(file, 'utf8').matchAll(/curl[^`]*?--request POST '[^']*\/search'[^`]*?--data '([\s\S]*?)'/g)) {
    bodies++;
    let body;
    try {
      body = JSON.parse(match[1]);
    } catch (error) {
      errors.push(`${file}: a request body isn't valid JSON: ${error.message}`);
      continue;
    }
    if (!validate(body)) errors.push(`${file}: a request body doesn't match the schema: ${ajv.errorsText(validate.errors)}`);
  }
}

// SDK snippets and contract tables. `snippets.py` in the conformance repo copies each SDK's example regions into the
// code blocks that follow `<!-- snippet: <language>/<region> -->` markers, fills the tables between
// `<!-- contract: <scope>/<name> -->` and `<!-- contract:end -->` from the contract data, writes tools/sdks.json, and
// records each one in tools/sdk-snippets.json. This is its `verify-record` check, so the spec repo needs neither
// Python nor the SDK repos: a block edited by hand, a marker the script didn't fill, or a recorded marker that is
// gone, fails. So does a code block in an SDK section (a section whose heading ends "Python SDK", "TypeScript SDK",
// "PHP SDK", ".NET SDK", "Rust SDK" or "Go SDK") outside a marked block: the SDK code in the docs is code that an
// SDK's CI runs. A `text` block (program output) needs no marker.
const RECORD = 'tools/sdk-snippets.json';
const MARKER = /^<!-- snippet: ([a-z0-9_/-]+) -->$/;
const TABLE_START = /^<!-- contract: ([a-z0-9_-]+\/[a-z0-9_-]+) -->$/;
const TABLE_END = '<!-- contract:end -->';
const FENCE = /^(```+|~~~+)(.*)$/;
const SDK_NAMES = ['Python', 'TypeScript', 'PHP', '.NET', 'Rust', 'Go'];
const SDK_ENDINGS = SDK_NAMES.map((name) => `${name} SDK`);
const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// A name that starts with a letter starts a word, as in site/src/remark/language-tabs.ts: "Django SDK" isn't Go's.
const SDK_ALTERNATION = SDK_NAMES.map((name) => (/^\w/.test(name) ? '\\b' : '') + escape(name)).join('|');
const SDK_HEADING = new RegExp(`^(#{1,6}) .*(?:${SDK_ALTERNATION}) SDK$`);
const recorded = new Map();
for (const entry of existsSync(RECORD) ? JSON.parse(readFileSync(RECORD, 'utf8')).snippets : []) {
  recorded.set(`${entry.page} ${entry.kind ?? 'snippet'} ${entry.language}/${entry.region}`, entry);
}
const sha256 = (text) => createHash('sha256').update(text).digest('hex');
const seen = new Set();
let snippets = 0;

function checkRecorded(page, kind, name, text) {
  const key = `${page} ${kind} ${name}`;
  const entry = recorded.get(key);
  snippets++;
  if (!entry) {
    errors.push(`${page}: the ${kind} marker ${name} isn't in ${RECORD}; run the snippet script`);
    return;
  }
  seen.add(key);
  if (sha256(text) !== entry.sha256) {
    const source = entry.contract ?? `${entry.repo} ${entry.commit.slice(0, 12)}`;
    errors.push(`${page}: ${name} differs from ${source}; re-run the snippet script, don't edit it by hand`);
  }
}

for (const file of docs) {
  const lines = readFileSync(file, 'utf8').split('\n');
  let sdkDepth = 0;
  for (let index = 0; index < lines.length; index++) {
    const table = TABLE_START.exec(lines[index]);
    if (table) {
      const end = lines.indexOf(TABLE_END, index + 1);
      if (end === -1) {
        errors.push(`${file}:${index + 1}: the marker ${table[1]} has no ${TABLE_END} after it`);
        continue;
      }
      checkRecorded(file, 'table', table[1], lines.slice(index + 1, end).join('\n'));
      index = end;
      continue;
    }
    const fence = FENCE.exec(lines[index]);
    if (!fence) {
      const heading = /^(#{1,6}) /.exec(lines[index]);
      if (heading && sdkDepth && heading[1].length <= sdkDepth) sdkDepth = 0;
      const sdk = SDK_HEADING.exec(lines[index]);
      if (sdk) sdkDepth = sdk[1].length;
      continue;
    }
    let end = index + 1;
    while (end < lines.length && !lines[end].startsWith(fence[1])) end++;
    const marker = MARKER.exec(lines[index - 1] ?? '');
    if (marker && marker[1].includes('/')) {
      checkRecorded(file, 'snippet', marker[1], lines.slice(index + 1, end).join('\n'));
    } else if (sdkDepth && fence[2].trim() !== 'text') {
      errors.push(`${file}:${index + 1}: a code block in an SDK section has no snippet marker; copy it from an SDK example with the snippet script`);
    }
    index = end;
  }
}
for (const entry of recorded.values()) {
  if (entry.kind === 'file' && existsSync(entry.page)) {
    checkRecorded(entry.page, 'file', `${entry.language}/${entry.region}`, readFileSync(entry.page, 'utf8'));
  }
}
// Language sections (style/README.md). site/src/remark/language-tabs.ts shows a run of sections whose headings end
// "<task> with the Python SDK", "... TypeScript SDK", "... PHP SDK", "... .NET SDK", "... Rust SDK", "... Go SDK" and
// "<task> with HTTP" as tabs, so a heading that nearly matches would silently stay out of its group. Check the
// spelling of the endings, and that a run of them is one task, in the fixed order.
const LANGUAGE_ORDER = [...SDK_ENDINGS, 'HTTP'];
const LANGUAGE_HEADING = new RegExp(`^(.*?) ?(?:with the |with |)((?:${SDK_ALTERNATION}) SDK)$|^(.*) with (HTTP)$`);
const languageHeading = (text) => LANGUAGE_HEADING.exec(text);
for (const file of docs) {
  let run = [];
  const close = () => {
    if (run.length > 1) {
      const tasks = new Set(run.map((heading) => heading.task));
      const order = run.map((heading) => LANGUAGE_ORDER.indexOf(heading.language));
      if (tasks.size > 1) errors.push(`${file}:${run[0].line}: the language sections in a row name different tasks (${[...tasks].join(' / ')}); give them one task`);
      if (order.some((position, index) => index > 0 && position <= order[index - 1])) {
        errors.push(`${file}:${run[0].line}: put the language sections in the order ${LANGUAGE_ORDER.join(', ')}`);
      }
    }
    run = [];
  };
  withoutCode(readFileSync(file, 'utf8')).split('\n').forEach((line, index) => {
    const heading = /^(#{1,6}) (.+)$/.exec(line);
    if (!heading) return;
    const [, hashes, text] = heading;
    // "Install an SDK" is a plain heading; "Install the python sdk" or "with the TS SDK" is a misspelled language one.
    const wrongCase = /\bsdks?$/i.test(text) && !/SDKs?$/.test(text);
    const wrongName =
      /(?:\b(?:python|typescript|php|javascript|js|ts|node(?:\.js)?|rust|go|golang|dotnet|c#|csharp)|\.net)[ -]?sdk$/i.test(text) &&
      !new RegExp(`(?:${SDK_ALTERNATION}) SDK$`).test(text);
    if (wrongCase || wrongName) {
      errors.push(`${file}:${index + 1}: a language heading ends with ${SDK_ENDINGS.map((e) => `"${e}"`).join(', ')}, spelled so: ${text}`);
    }
    if (/\bwith https?$/i.test(text) && !/ with HTTP$/.test(text)) {
      errors.push(`${file}:${index + 1}: an HTTP language heading ends with "with HTTP", spelled so: ${text}`);
    }
    const match = languageHeading(text);
    if (!match) {
      // A subheading inside a language section doesn't end the run.
      if (!run.length || hashes.length <= run[0].depth) close();
      return;
    }
    const entry = { line: index + 1, depth: hashes.length, task: (match[1] ?? match[3]).trim(), language: match[2] ?? match[4] };
    if (run.length && (run[0].depth !== entry.depth || run.some((other) => other.language === entry.language))) close();
    run.push(entry);
  });
  close();
}

for (const [key, entry] of recorded) {
  if (!seen.has(key)) errors.push(`${entry.page}: the ${entry.kind ?? 'snippet'} marker ${entry.language}/${entry.region} is gone; re-run the snippet script`);
}

if (errors.length) {
  console.error(errors.join('\n'));
  process.exit(1);
}

console.log(`Links and anchors resolve. ${bodies} request bodies match the schema. ${snippets} SDK snippets, tables and files match ${RECORD}.`);
