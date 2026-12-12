#!/usr/bin/env node
// Generates llms.txt (the page index for LLM readers and the navigation order) from the front matter of docs/*.md.
// With --full, also writes llms-full.txt (every page in one file), which is a build output and is not committed.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { parse } from 'yaml';

// Navigation order, shared with the docs site (site/sidebars.ts). Each page must exist and have title, description and
// type in its front matter.
const SECTIONS = JSON.parse(readFileSync(new URL('./navigation.json', import.meta.url), 'utf8')).map(
  ({ section, pages }) => [section, pages],
);

function page(name) {
  const path = `docs/${name}.md`;
  if (!existsSync(path)) throw new Error(`${path} is in the navigation but does not exist.`);
  const text = readFileSync(path, 'utf8');
  const match = text.match(/^---\n([\s\S]*?)\n---\n/);
  if (!match) throw new Error(`${path} has no front matter.`);
  const meta = parse(match[1]);
  for (const key of ['title', 'description', 'type']) {
    if (!meta[key]) throw new Error(`${path} has no "${key}" in its front matter.`);
  }
  return { path, text: text.slice(match[0].length), ...meta };
}

const pages = SECTIONS.map(([section, names]) => [section, names.map(page)]);

// The released SDKs, written by the conformance repo's `snippets.py docs-shared` from its contract data.
const SDKS = JSON.parse(readFileSync(new URL('./sdks.json', import.meta.url), 'utf8'));
// One of several: "Python, TypeScript, or PHP".
const oneOf = (items) => (items.length < 3 ? items.join(' or ') : `${items.slice(0, -1).join(', ')}, or ${items.at(-1)}`);
const sdkLine =
  `Use an official AlsoAsked SDK if your code is in ${oneOf(SDKS.sdks.map((sdk) => sdk.language))}.`
  + ` Install one with ${oneOf(SDKS.sdks.map((sdk) => `\`${sdk.install}\` (${sdk.language})`))}.`
  + ` AlsoAsked doesn't publish ${oneOf(SDKS.lookalikesNotPublished.map((name) => `\`${name}\``))}.`
  + ' See [Official SDKs](docs/sdks.md).';

const lines = [
  '# AlsoAsked API',
  '',
  '> The AlsoAsked API gets the "People Also Ask" questions that Google shows for a term, with their answers and child'
    + ' results. Version v1.1. Live API: https://alsoaskedapi.com/v1.1 (Pro plan). Sandbox API:'
    + ' https://sandbox.alsoaskedapi.com/v1.1 (any account). Send an API key in the X-Api-Key header. '
    + sdkLine,
  '',
  'Each page is Markdown. Each section of a page is written to be correct on its own.',
  '',
  ...pages.flatMap(([section, list]) => [
    `## ${section}`,
    '',
    ...list.map((p) => `- [${p.title}](${p.path}): ${p.description}`),
    '',
  ]),
  '## OpenAPI',
  '',
  '- [OpenAPI specification](openapi/openapi.yaml): Every endpoint, field, and response of the AlsoAsked API, version v1.1.',
  '',
];
writeFileSync('llms.txt', lines.join('\n'));

if (process.argv.includes('--full')) {
  const full = pages.flatMap(([, list]) => list).map((p) => `# ${p.path}\n\n${p.text.trim()}\n`).join('\n');
  writeFileSync('llms-full.txt', full);
}

console.log(`llms.txt: ${pages.reduce((n, [, list]) => n + list.length, 0)} pages.`);
