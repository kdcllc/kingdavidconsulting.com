// @vitest-environment node
import { parse } from 'node-html-parser';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ContactForm from './ContactForm';

describe('ContactForm prerendered markup', () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('contains the noscript notice, a disabled submit button and the loading quick-check label', () => {
    const html = renderToString(<ContactForm />);

    expect(html).toContain('<noscript>');
    expect(html).toContain('Please enable JavaScript to send this form.');
    expect(html).toContain('Quick check (loading…)');

    const doc = parse(html);
    const submit = doc.querySelector('button[type="submit"]');
    expect(submit).not.toBeNull();
    expect(submit?.hasAttribute('disabled')).toBe(true);
    expect(submit?.textContent).toBe('Send message');
  });

  it('does not call fetch during the server render', () => {
    renderToString(<ContactForm />);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
