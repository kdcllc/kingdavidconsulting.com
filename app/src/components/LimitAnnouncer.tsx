// Screen readers hear the counter only when it crosses a threshold, not on every keystroke.
export const LimitAnnouncer = ({ length, max }: { length: number; max: number }) => {
  let text = '';
  if (length >= max) text = 'Character limit reached.';
  else if (length >= max * 0.95) text = '95% of the character limit used.';
  else if (length >= max * 0.8) text = '80% of the character limit used.';
  return (
    <p className="visually-hidden" aria-live="polite">
      {text}
    </p>
  );
};
