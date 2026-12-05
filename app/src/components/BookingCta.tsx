import { BOOKINGS_URL, CONTACT_EMAIL } from '../site/contact';

type BookingCtaProps = {
  label?: string;
  variant?: 'primary' | 'secondary';
  className?: string;
};

const BookingCta = ({ label = 'Book a call', variant = 'primary', className }: BookingCtaProps) => {
  const classes = [variant === 'secondary' ? 'secondary-button' : 'cta-button', className]
    .filter(Boolean)
    .join(' ');

  if (BOOKINGS_URL === null) {
    return (
      <a className={classes} href={`mailto:${CONTACT_EMAIL}`}>
        Email us
      </a>
    );
  }

  return (
    <a className={classes} href={BOOKINGS_URL} target="_blank" rel="noopener noreferrer">
      {label}
    </a>
  );
};

export default BookingCta;
