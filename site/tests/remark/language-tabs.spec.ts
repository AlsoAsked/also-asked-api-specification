import type { Root, RootContent } from 'mdast';
import { fromMarkdown } from 'mdast-util-from-markdown';
import type { MdxJsxFlowElement } from 'mdast-util-mdx-jsx';
import { toString as nodeText } from 'mdast-util-to-string';
import { describe, expect, it } from 'vitest';
import remarkLanguageTabs from '../../src/remark/language-tabs';

function transform(markdown: string): Root {
  const tree = fromMarkdown(markdown);
  remarkLanguageTabs()(tree);
  return tree;
}

function attributes(node: MdxJsxFlowElement): Record<string, unknown> {
  return Object.fromEntries(
    node.attributes.map((a) => [a.type === 'mdxJsxAttribute' ? a.name : '', a.value]),
  );
}

// The top-level shape of a tree: headings as "h2 text #id", tab groups as their tabs' values and contents.
function outline(node: RootContent): unknown {
  if (node.type === 'heading') {
    return `h${node.depth} ${nodeText(node)} #${node.data?.hProperties?.id}`;
  }
  if (node.type === 'mdxJsxFlowElement' && node.name === 'Tabs') {
    return {
      tabs: attributes(node),
      items: (node.children as MdxJsxFlowElement[]).map((item) => ({
        ...attributes(item),
        children: item.children.map((child) =>
          child.type === 'mdxJsxFlowElement'
            ? `<${child.name} ${JSON.stringify(attributes(child))}> ${nodeText(child)}`
            : child.type,
        ),
      })),
    };
  }
  return node.type;
}

const section = (heading: string) => `${heading}\n\nText.\n\n\`\`\`text\ncode\n\`\`\`\n`;

describe('remarkLanguageTabs', () => {
  it('renders a run of language sections as one synced tab group, in source order', () => {
    const tree = transform(
      [
        '## Perform a search',
        section('### Perform a search with the Python SDK'),
        section('### Perform a search with the TypeScript SDK'),
        section('### Perform a search with the PHP SDK'),
        section('### Perform a search with the .NET SDK'),
        section('### Perform a search with the Rust SDK'),
        section('### Perform a search with the Go SDK'),
        section('### Perform a search with HTTP'),
        '## Next',
      ].join('\n'),
    );

    expect(tree.children.map(outline)).toEqual([
      'h2 Perform a search #perform-a-search',
      {
        tabs: { groupId: 'language', queryString: 'language' },
        items: [
          [
            'python',
            'Python',
            'perform-a-search-with-the-python-sdk',
            'Perform a search with the Python SDK',
          ],
          [
            'typescript',
            'TypeScript',
            'perform-a-search-with-the-typescript-sdk',
            'Perform a search with the TypeScript SDK',
          ],
          ['php', 'PHP', 'perform-a-search-with-the-php-sdk', 'Perform a search with the PHP SDK'],
          [
            'dotnet',
            '.NET',
            'perform-a-search-with-the-net-sdk',
            'Perform a search with the .NET SDK',
          ],
          [
            'rust',
            'Rust',
            'perform-a-search-with-the-rust-sdk',
            'Perform a search with the Rust SDK',
          ],
          ['go', 'Go', 'perform-a-search-with-the-go-sdk', 'Perform a search with the Go SDK'],
          ['http', 'HTTP', 'perform-a-search-with-http', 'Perform a search with HTTP'],
        ].map(([value, label, id, text]) => ({
          value,
          label,
          children: [`<Heading {"as":"h3","id":"${id}"}> ${text}`, 'paragraph', 'code'],
        })),
      },
      'h2 Next #next',
    ]);
  });

  it('leaves a lone language section as a heading', () => {
    const tree = transform(`## Install\n\n${section('### Install the Python SDK')}\n## Next`);

    expect(tree.children.map(outline)).toEqual([
      'h2 Install #install',
      'h3 Install the Python SDK #install-the-python-sdk',
      'paragraph',
      'code',
      'h2 Next #next',
    ]);
  });

  it('ends a group at a repeated language, so each tab value is unique', () => {
    const tree = transform(
      [
        section('### Get a search with the Python SDK'),
        section('### Get a search with the PHP SDK'),
        section('### Install the `alsoasked` Python SDK'),
      ].join('\n'),
    );

    const [group, ...rest] = tree.children.map(outline);
    expect((group as { items: { value: string }[] }).items.map((item) => item.value)).toEqual([
      'python',
      'php',
    ]);
    expect(rest).toEqual([
      'h3 Install the alsoasked Python SDK #install-the-alsoasked-python-sdk',
      'paragraph',
      'code',
    ]);
  });

  it('ends a group at a heading of another level or another kind', () => {
    const tree = transform(
      [
        section('### A with the Python SDK'),
        section('### A with HTTP'),
        section('### Something else'),
        section('### B with the Python SDK'),
        section('## B with HTTP'),
      ].join('\n'),
    );

    expect(
      tree.children.map((node) => (typeof outline(node) === 'string' ? outline(node) : 'tabs')),
    ).toEqual([
      'tabs',
      'h3 Something else #something-else',
      'paragraph',
      'code',
      'h3 B with the Python SDK #b-with-the-python-sdk',
      'paragraph',
      'code',
      'h2 B with HTTP #b-with-http',
      'paragraph',
      'code',
    ]);
  });

  it('gives headings the ids Docusaurus gives them, duplicates numbered in document order', () => {
    const tree = transform(
      [
        section('### Check with the Python SDK'),
        '#### Handle errors\n',
        section('### Check with the PHP SDK'),
        '#### Handle errors\n',
        '## Handle errors',
      ].join('\n'),
    );

    const [group, heading] = tree.children.map(outline) as [
      { items: { children: string[] }[] },
      string,
    ];
    expect(
      group.items.map((item) => item.children.filter((child) => child.startsWith('<'))),
    ).toEqual([
      [
        '<Heading {"as":"h3","id":"check-with-the-python-sdk"}> Check with the Python SDK',
        '<Heading {"as":"h4","id":"handle-errors"}> Handle errors',
      ],
      [
        '<Heading {"as":"h3","id":"check-with-the-php-sdk"}> Check with the PHP SDK',
        '<Heading {"as":"h4","id":"handle-errors-1"}> Handle errors',
      ],
    ]);
    expect(heading).toBe('h2 Handle errors #handle-errors-2');
  });

  it('refuses a heading that sets its own id', () => {
    expect(() => transform('## Install {#install}')).toThrow(/sets its own id/);
  });
});
