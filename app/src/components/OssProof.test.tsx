import { render, screen, within } from '@testing-library/react';
import OssProof from './OssProof';
import { ossProjects } from '../content/proof';
import { OPEN_SOURCE_REPOS } from '../content/openSource';
import { defined } from '../test/defined';

describe('OssProof', () => {
  it('renders the repo link as an accessible external link', () => {
    render(<OssProof />);
    const link = screen.getByRole('link', { name: /kdcllc\/skills.*opens in a new tab/i });
    expect(link).toHaveAttribute('href', 'https://github.com/kdcllc/skills');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders name heading, license, install command and every highlight', () => {
    render(<OssProof />);
    expect(screen.getByRole('heading', { level: 2, name: 'kdcllc/skills' })).toBeInTheDocument();
    expect(screen.getByText('License: MIT')).toBeInTheDocument();
    const code = document.querySelector('code');
    expect(code?.textContent).toBe('npx skills add kdcllc/skills');
    for (const h of defined(ossProjects[0]).highlights) {
      const li = screen.getByText(h.name, { selector: 'strong' }).closest('li')!;
      expect(within(li).getByText(new RegExp(h.proves.slice(0, 20)))).toBeInTheDocument();
    }
  });

  it('honours headingLevel 3', () => {
    render(<OssProof headingLevel={3} />);
    expect(screen.getByRole('heading', { level: 3, name: 'kdcllc/skills' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('frames the proof as reusable IP', () => {
    render(<OssProof />);
    expect(screen.getByText('Reusable IP, in the open')).toBeInTheDocument();
    expect(screen.queryByText('Open source')).toBeNull();
    expect(
      screen.getByText(
        'The same building blocks we reuse on client work: agent orchestration, evaluation gates and Azure Terraform skills.',
      ),
    ).toBeInTheDocument();
  });

  it('shows no star or download counts', () => {
    const { container } = render(<OssProof />);
    expect(container.textContent).not.toMatch(/\d+\s*(stars?|downloads?)/i);
  });

  it('lists every open-source repository and the NuGet total only when asked', () => {
    const { container, unmount } = render(<OssProof />);
    expect(container.querySelector('.oss-proof-repos')).toBeNull();
    unmount();
    render(<OssProof showRepos />);
    const list = document.querySelector('.oss-proof-repos') as HTMLElement;
    for (const repo of OPEN_SOURCE_REPOS) {
      expect(list.textContent).toContain(repo.name);
      expect(list.textContent).toContain(`(${repo.language}): ${repo.description}`);
      if (repo.name !== 'skills') expect(list.querySelector(`a[href="${repo.url}"]`)).not.toBeNull();
      if (repo.packageUrl) expect(list.querySelector(`a[href="${repo.packageUrl}"]`)).not.toBeNull();
    }
    expect(within(list).getByRole('link', { name: /over 21 million NuGet downloads/ })).toHaveAttribute(
      'href',
      'https://www.nuget.org/profiles/kdcllc',
    );
  });
});
