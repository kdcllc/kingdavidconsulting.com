import { contactDrafts } from './contactDrafts';
import { buildContactEmailLink } from './contactEmail';

describe('buildContactEmailLink', () => {
  it('builds a mailto URL to the contact address with encoded subject and body', () => {
    const link = buildContactEmailLink('A & B?', 'line1\nline 2');
    expect(link.startsWith('mailto:inquiries@kingdavidconsulting.com?')).toBe(true);
    const params = new URLSearchParams(link.split('?')[1]);
    expect(params.get('subject')).toBe('A & B?');
    expect(params.get('body')).toBe('line1\nline 2');
    expect(link).not.toContain(' ');
    expect(link).not.toContain('\n');
  });

  it('handles empty subject and body', () => {
    expect(buildContactEmailLink('', '')).toBe('mailto:inquiries@kingdavidconsulting.com?subject=&body=');
  });
});

describe('contactDrafts', () => {
  const expected: Record<keyof typeof contactDrafts, string> = {
    azureConsulting: 'Azure consulting inquiry',
    copilotConsulting: 'Microsoft Copilot consulting inquiry',
    aiAgentDevelopment: 'AI agent development inquiry',
    dotnetModernization: '.NET modernization inquiry',
    ministries: 'Ministry technology consulting inquiry',
    costOptimization: 'Azure cost optimization inquiry',
  };

  it.each(Object.entries(expected))('%s draft has the right subject and a greeting body', (key, subject) => {
    const link = contactDrafts[key as keyof typeof contactDrafts];
    const params = new URLSearchParams(link.split('?')[1]);
    expect(link.startsWith('mailto:inquiries@kingdavidconsulting.com?')).toBe(true);
    expect(params.get('subject')).toBe(subject);
    expect(params.get('body')).toMatch(/^Hi King David Consulting,\n/);
    expect(params.get('body')).toMatch(/Timeline:/);
  });
});
