// Pure helpers for scripts/prerender.mjs. Importing this module must have no side effects.
import path from 'node:path';

const HEAD_BLOCK = /<!--head:start-->[\s\S]*?<!--head:end-->/;
const ROOT_DIV = '<div id="root"></div>';

export function renderTitle(headHtml) {
  const match = /<title>([\s\S]*?)<\/title>/.exec(headHtml);
  if (!match) throw new Error('rendered head has no <title>');
  return match[1]
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, '&');
}

export function composePage(template, headTags, html) {
  // Replacer functions keep `$` sequences in the content literal.
  return template
    .replace(HEAD_BLOCK, () => `<!--head:start-->\n${headTags}\n<!--head:end-->`)
    .replace(ROOT_DIV, () => `<div id="root">${html}</div>`);
}

export function assertTemplate(template) {
  if (!HEAD_BLOCK.test(template) || !template.includes(ROOT_DIV)) {
    throw new Error('dist/index.html is missing the head markers or the empty #root container');
  }
}

/** Adds a modulepreload for the chunk built from `moduleName`, so it is fetched alongside the entry script. */
export function addModulePreload(html, assets, moduleName) {
  const pattern = new RegExp(`^${moduleName}-[\\w-]{8}\\.js$`);
  const matches = assets.filter((file) => pattern.test(file));
  if (matches.length !== 1) throw new Error(`expected one chunk for ${moduleName}, found ${matches.length}`);
  return html.replace('</head>', () => `  <link rel="modulepreload" crossorigin href="/assets/${matches[0]}">\n  </head>`);
}

export function routeHtmlFile(dist, routePath) {
  return routePath === '/' ? path.join(dist, 'index.html') : path.join(dist, routePath, 'index.html');
}

export function llmsFullText(header, markdownDocs) {
  return `${header}\n---\n\n${markdownDocs.join('\n---\n\n')}`;
}
