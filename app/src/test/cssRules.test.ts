import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// jsdom applies no stylesheets, so these pins read the CSS files directly.
const read = (file: string) => readFileSync(resolve(import.meta.dirname, '..', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Concatenated bodies of every rule whose selector list contains `selector` exactly. */
const declarations = (css: string, selector: string) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, list = '']) => list.split(',').some((s) => s.trim() === selector))
    .map(([, , body = '']) => body)
    .join('\n');

/** Value of the last declaration of `property` for `selector`, or undefined. */
const value = (css: string, selector: string, property: string) =>
  [...declarations(css, selector).matchAll(new RegExp(`(?:^|[;\\n])\\s*${property}:\\s*([^;]+);`, 'g'))].at(-1)?.[1];

const app = read('App.css');
const operatingRules = read('components/OperatingRules.css');
const ministries = read('components/MinistriesServed.css');
const capabilities = read('components/Capabilities.css');
const newPages = read('pages/NewPages.css');

describe('CSS rule pins', () => {
  it.each(['.footer-logo-wrap', '.footer-logo'])('%s does not shrink in the footer flex row', (selector) => {
    expect(value(app, selector, 'flex-shrink')).toBe('0');
  });

  it('shows the operating rules in two columns from 640px', () => {
    const media = operatingRules.match(/@media \(min-width: 640px\) \{([\s\S]*?\})\s*\}/)?.[1] ?? '';
    expect(value(media, '.operating-rules-list', 'grid-template-columns')).toBe('repeat(2, 1fr)');
  });

  it('colours only the compact ministries title', () => {
    expect(value(ministries, '.ministries-served--compact .ministries-served-title', 'color')).toBe('var(--primary-color)');
    expect(declarations(ministries, '.ministries-served-title')).not.toBe('');
    expect(value(ministries, '.ministries-served-title', 'color')).toBeUndefined();
  });

  it.each(['.hero .hero-eyebrow', '.pillar-cta-card .section-kicker'])('%s uses light text on a light tint', (selector) => {
    expect(value(app, selector, 'color')).toBe('var(--text-light)');
    expect(value(app, selector, 'background')).toBe('rgba(255, 255, 255, 0.08)');
  });

  it('keeps the 961-1200px desktop navbar on one line', () => {
    const media = app.match(/@media \(min-width: 961px\) and \(max-width: 1200px\) \{([\s\S]*?\})\s*\}/)?.[1] ?? '';
    expect(value(media, '.nav-brand-subtitle', 'display')).toBe('none');
    expect(value(media, '.nav-brand-link', 'gap')).toBe('0.6rem');
    expect(value(media, '.nav-desktop', 'gap')).toBe('1rem');
    expect(value(media, '.nav-menu', 'gap')).toBe('0.75rem');
    expect(value(media, '.nav-cta', 'padding-inline')).toBe('1rem');
    for (const selector of ['.nav-brand-title', '.nav-menu a', '.nav-menu-dropdown-trigger', '.nav-cta']) {
      expect(value(media, selector, 'white-space')).toBe('nowrap');
    }
  });

  it('colours in-content links without raising specificity', () => {
    const link = ':where(main a:not([class]))';
    expect(value(app, link, 'color')).toBe('var(--secondary-color)');
    expect(value(app, link, 'text-decoration-line')).toBe('underline');
    expect(value(app, `${link}:hover`, 'color')).toBe('var(--primary-color)');
    expect(value(app, `${link}:focus-visible`, 'color')).toBe('var(--primary-color)');
  });

  it('colours and underlines .capability-link', () => {
    expect(value(capabilities, '.capability-link', 'color')).toBe('var(--secondary-color)');
    expect(value(capabilities, '.capability-link', 'text-decoration')).toBe('underline');
    expect(value(capabilities, '.capability-link:hover', 'color')).toBe('var(--primary-color)');
    expect(value(capabilities, '.capability-link:focus-visible', 'color')).toBe('var(--primary-color)');
  });

  it('gives the forms Try again button the site font and a 44px target', () => {
    expect(value(app, '.contact-form__notice button', 'min-height')).toBe('44px');
    expect(value(app, '.contact-form__notice button', 'font')).toBe('inherit');
  });

  it('makes .cta-button use the site font and size', () => {
    expect(value(app, '.cta-button', 'font-family')).toBe('inherit');
    expect(value(app, '.cta-button', 'font-size')).toBe('1rem');
  });

  it.each([
    ['.new-page-prose .container > :not(.pillar-section-header):not(:last-child)', '1rem'],
    ['.new-page-prose .pillar-card p:not(:last-child)', '0.75rem'],
  ])('spaces new-page prose siblings: %s', (selector, margin) => {
    expect(value(newPages, selector, 'margin-bottom')).toBe(margin);
  });
});
