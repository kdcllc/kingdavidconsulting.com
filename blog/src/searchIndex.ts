// Build side of search: one SearchDoc per post, taken from the rendered HTML.

import { parse } from 'node-html-parser';
import { normalize } from './searchCore';
import type { SearchDoc } from './searchDom';
import { routes, tagLabel, tagSlug, type PostCard } from './site';

const collapse = (text: string): string => text.replace(/\s+/g, ' ').trim();

export function searchDoc(card: PostCard, html: string): SearchDoc {
  const root = parse(html);
  for (const element of root.querySelectorAll('pre, script, style, svg')) element.remove();
  const { slug, title, description, tags, datePublished, cover, minutes } = card;
  const labels = tags.map(tagLabel);
  // Queries split on `-`, so a label covers a slug whether its words are joined by spaces or hyphens.
  const searched = normalize(labels.join(' ')).replaceAll('-', ' ');
  const slugs = tags.map(tagSlug).filter((tagged) => !searched.includes(tagged.replaceAll('-', ' ')));
  return {
    url: routes.post(slug),
    title,
    description,
    tags: labels,
    ...(slugs.length ? { slugs } : {}),
    headings: root.querySelectorAll('h2, h3').map((heading) => collapse(heading.textContent)),
    text: collapse(root.textContent),
    date: datePublished,
    minutes,
    ...(cover ? { cover: { src: cover.src, alt: cover.alt } } : {}),
  };
}

export function searchIndexJson(docs: SearchDoc[]): string {
  return JSON.stringify(docs);
}
