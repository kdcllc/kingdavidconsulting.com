import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LimitAnnouncer } from './LimitAnnouncer';

const announced = (length: number) => {
  const { container, unmount } = render(<LimitAnnouncer length={length} max={100} />);
  const text = container.querySelector('[aria-live="polite"]')!.textContent;
  unmount();
  return text;
};

describe('LimitAnnouncer', () => {
  it.each([
    [0, ''],
    [79, ''],
    [80, '80% of the character limit used.'],
    [94, '80% of the character limit used.'],
    [95, '95% of the character limit used.'],
    [99, '95% of the character limit used.'],
    [100, 'Character limit reached.'],
  ])('announces the threshold reached at %i of 100', (length, text) => {
    expect(announced(length)).toBe(text);
  });
});
