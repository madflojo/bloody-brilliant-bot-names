import { readFileSync } from 'node:fs';
import { posix } from 'node:path';
import MarkdownIt from 'markdown-it';

const site = new URL('https://madflojo.github.io/bloody-brilliant-bot-names/');
const pages = [
  { html: 'guide.html', markdown: 'index.md', label: 'Quickstart' },
  { html: 'docs/SDK.html', markdown: 'docs/SDK.md', label: 'Blood SDK' },
  { html: 'docs/ARCHITECTURE.html', markdown: 'docs/ARCHITECTURE.md', label: 'Architecture' },
];

const [sourcePath, htmlPath, markdownPath] = process.argv.slice(2);
if (!sourcePath || !pages.some(page => page.html === htmlPath && page.markdown === markdownPath)) {
  throw new Error('Usage: render-doc.mjs <source-file> <site-html-path> <site-markdown-path>');
}

const markdown = new MarkdownIt({ html: false });
const renderFence = markdown.renderer.rules.fence;
markdown.renderer.rules.fence = (...args) => renderFence(...args)
  .replace('<pre>', '<pre tabindex="0" aria-label="Code example">');
const tokens = markdown.parse(readFileSync(sourcePath, 'utf8'), {});
const titleIndex = tokens.findIndex(token => token.type === 'heading_open' && token.tag === 'h1');
if (titleIndex === -1) throw new Error(`Documentation source has no top-level heading: ${sourcePath}`);

const escape = markdown.utils.escapeHtml;
const title = htmlPath === 'guide.html' ? 'Quickstart' : escape(tokens[titleIndex + 1].content);
const relative = path => posix.relative(posix.dirname(htmlPath), path);
const home = relative('.') ? `${relative('.')}/` : './';
const raw = relative(markdownPath);
const usedIds = new Set();
const sections = [];

for (const [index, token] of tokens.entries()) {
  if (token.type === 'heading_open') {
    const base = tokens[index + 1].content.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    let id = base || 'section';
    for (let suffix = 2; usedIds.has(id); suffix++) id = `${base || 'section'}-${suffix}`;
    usedIds.add(id);
    token.attrSet('id', id);
    if (token.tag === 'h2') sections.push({ id, title: tokens[index + 1].content, index });
    const nextBlock = tokens[index + 3];
    if (htmlPath === 'docs/ARCHITECTURE.html' && id === 'request-paths' &&
        nextBlock?.type === 'bullet_list_open') {
      nextBlock.attrSet('class', 'request-paths');
      nextBlock.attrSet('aria-labelledby', id);
    }
  }
  for (const child of token.children ?? []) {
    if (child.type !== 'link_open') continue;
    const href = child.attrGet('href');
    if (href.startsWith('#')) continue;
    const next = new URL(href, new URL(markdownPath, site));
    const page = pages.find(page => new URL(page.markdown, site).pathname === next.pathname);
    if (page && next.origin === site.origin) child.attrSet('href', `${relative(page.html)}${next.search}${next.hash}`);
  }
}

const navigation = pages.map(page => {
  const current = page.html === htmlPath ? ' aria-current="page"' : '';
  return `      <a href="${relative(page.html)}"${current}>${page.label}</a>`;
}).join('\n');

const firstSectionIndex = sections[0]?.index ?? tokens.length;
const sectionIndex = sections.length < 4 ? '' : `
      <nav class="doc-toc" aria-labelledby="doc-toc-title">
        <p id="doc-toc-title">On this page</p>
        <ul>
${sections.map(section => `          <li><a href="#${section.id}">${escape(section.title)}</a></li>`).join('\n')}
        </ul>
      </nav>
`;
const content = markdown.renderer.render(tokens.slice(0, firstSectionIndex), markdown.options, {})
  + sectionIndex + markdown.renderer.render(tokens.slice(firstSectionIndex), markdown.options, {});

process.stdout.write(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'">
  <title>${title} | Bloody Brilliant Bot Names</title>
  <link rel="canonical" href="${new URL(htmlPath, site).href}">
  <link rel="alternate" type="text/markdown" href="${raw}" title="Markdown">
  <link rel="describedby" type="text/plain" href="${new URL('llms.txt', site).href}">
  <link rel="sitemap" type="application/xml" href="${new URL('sitemap.xml', site).href}">
  <link rel="icon" href="${relative('favicon.png')}" type="image/png">
  <link rel="stylesheet" href="${relative('style.css')}">
</head>
<body>
  <main>
    <nav class="doc-navigation" aria-label="Documentation">
      <a href="${home}">Bot Names generator</a>
${navigation}
      <a href="${raw}">Raw Markdown</a>
    </nav>
    <article class="quickstart doc-page">
${content}    </article>
  </main>
</body>
</html>
`);
