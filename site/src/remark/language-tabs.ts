// Renders a run of sibling sections for each language as synced tabs. The Markdown keeps plain headings, so the
// `.md` pages and the LLM files keep every language; only the site shows one language at a time.
//
// A section is a language section when its heading ends with "Python SDK", "TypeScript SDK", "PHP SDK", ".NET SDK",
// "Rust SDK", "Go SDK" or "with HTTP", the SDK name starting a word. Two or more of them in a row, at the same level
// and with no language twice, become one <Tabs> group. tools/check-docs.mjs matches the same endings.
// Every tab group shares `groupId` and `queryString`, so a reader picks a language once (or follows a
// `?language=php` link) and every page follows. A lone language section stays as it is.
//
// The plugin runs before the default remark plugins, so before Docusaurus gives headings their ids and builds the
// table of contents. It gives every heading on the page its id first, with Docusaurus's slugger in document order,
// so the ids are the ones Docusaurus would give (Docusaurus keeps an id that is already set). Then it turns each
// heading inside a tab into the theme's Heading component: the heading keeps its id and anchor link, and it leaves
// the table of contents, where it would repeat once per language.
//
// A link to a heading inside a tab opens that tab: see src/client/tab-anchor.ts.
import { createSlugger } from '@docusaurus/utils';
import type { Heading, Nodes, Root, RootContent } from 'mdast';
import type { MdxJsxAttribute, MdxJsxFlowElement } from 'mdast-util-mdx-jsx';
import { toString as nodeText } from 'mdast-util-to-string';

// The tab order, and the label of each tab. Add an SDK here when it gets a section on the guide pages.
export const LANGUAGES = [
  { value: 'python', label: 'Python', ending: /\bPython SDK$/ },
  { value: 'typescript', label: 'TypeScript', ending: /\bTypeScript SDK$/ },
  { value: 'php', label: 'PHP', ending: /\bPHP SDK$/ },
  { value: 'dotnet', label: '.NET', ending: /\.NET SDK$/ },
  { value: 'rust', label: 'Rust', ending: /\bRust SDK$/ },
  { value: 'go', label: 'Go', ending: /\bGo SDK$/ },
  { value: 'http', label: 'HTTP', ending: /with HTTP$/ },
] as const;

type Language = (typeof LANGUAGES)[number];

function languageOf(node: RootContent): Language | undefined {
  if (node.type !== 'heading') {
    return undefined;
  }
  const text = nodeText(node).trim();
  return LANGUAGES.find(({ ending }) => ending.test(text));
}

function attribute(name: string, value: string): MdxJsxAttribute {
  return { type: 'mdxJsxAttribute', name, value };
}

// Gives every heading the id Docusaurus would give it: the same slugger, the same text (without HTML), the same
// order.
function setHeadingIds(tree: Root): void {
  const slugger = createSlugger();
  const visit = (node: Nodes): void => {
    if (node.type === 'heading') {
      node.data ??= {};
      const properties = (node.data.hProperties ??= {});
      if (typeof properties.id !== 'string') {
        const text = nodeText(node.children.filter(({ type }) => type !== 'html'));
        // Docusaurus reads `{#custom-id}` at the end of a heading; this plugin doesn't, so the ids would differ.
        if (/\{#[^}]*\}\s*$/.test(text)) {
          throw new Error(
            `language-tabs: the heading "${text}" sets its own id, which this plugin doesn't support.`,
          );
        }
        properties.id = slugger.slug(text);
      }
    }
    if ('children' in node) {
      for (const child of node.children) {
        visit(child);
      }
    }
  };
  visit(tree);
}

function toHeadingComponent(node: RootContent): RootContent {
  if (node.type !== 'heading') {
    return node;
  }
  const id = String(node.data?.hProperties?.id ?? '');
  const heading: MdxJsxFlowElement = {
    type: 'mdxJsxFlowElement',
    name: 'Heading',
    attributes: [attribute('as', `h${node.depth}`), attribute('id', id)],
    children: node.children as MdxJsxFlowElement['children'],
  };
  return heading;
}

export default function remarkLanguageTabs() {
  return (tree: Root): void => {
    setHeadingIds(tree);
    const nodes = tree.children;
    const out: RootContent[] = [];
    let index = 0;
    while (index < nodes.length) {
      const first = nodes[index] as RootContent;
      if (!languageOf(first)) {
        out.push(first);
        index++;
        continue;
      }
      const depth = (first as Heading).depth;
      const sections: { language: Language; nodes: RootContent[] }[] = [];
      while (index < nodes.length) {
        const heading = nodes[index] as RootContent;
        const language = languageOf(heading);
        // A group ends at a heading that isn't a language section, is at another level, or repeats a language.
        if (
          !language ||
          (heading as Heading).depth !== depth ||
          sections.some((section) => section.language === language)
        ) {
          break;
        }
        const section = [heading];
        index++;
        while (index < nodes.length) {
          const next = nodes[index] as RootContent;
          if (next.type === 'heading' && next.depth <= depth) {
            break;
          }
          section.push(next);
          index++;
        }
        sections.push({ language, nodes: section });
      }
      if (sections.length < 2) {
        out.push(...sections.flatMap((section) => section.nodes));
        continue;
      }
      const tabs: MdxJsxFlowElement = {
        type: 'mdxJsxFlowElement',
        name: 'Tabs',
        attributes: [attribute('groupId', 'language'), attribute('queryString', 'language')],
        children: sections.map(({ language, nodes: section }) => ({
          type: 'mdxJsxFlowElement',
          name: 'TabItem',
          attributes: [attribute('value', language.value), attribute('label', language.label)],
          children: section.map(toHeadingComponent) as MdxJsxFlowElement['children'],
        })),
      };
      out.push(tabs);
    }
    tree.children = out;
  };
}
