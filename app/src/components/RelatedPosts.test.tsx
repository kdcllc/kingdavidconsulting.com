import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { blogPostsByPath } from '../content/blogPosts';
import RelatedPosts from './RelatedPosts';

describe('RelatedPosts', () => {
  it('lists the posts as followed links', () => {
    render(<RelatedPosts path="/agent-kit" />);
    expect(screen.getByRole('heading', { level: 2, name: 'From the blog' })).toBeInTheDocument();
    const links = screen.getAllByRole('link');
    expect(links.map((a) => a.getAttribute('href'))).toEqual(blogPostsByPath['/agent-kit']?.map((p) => p.url));
    for (const link of links) expect(link).not.toHaveAttribute('rel');
  });

  it('renders nothing for a route without posts', () => {
    const { container } = render(<RelatedPosts path="/pricing" />);
    expect(container).toBeEmptyDOMElement();
  });
});
