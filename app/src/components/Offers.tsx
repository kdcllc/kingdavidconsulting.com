import { createElement } from 'react';
import { Link } from 'react-router-dom';
import { offers } from '../content/offers';
import './Offers.css';

type OffersProps = {
  variant?: 'full' | 'summary';
  headingLevel?: 2 | 3;
};

const Offers = ({ variant = 'full', headingLevel = 2 }: OffersProps) => {
  const full = variant === 'full';
  const headingTag = `h${headingLevel}`;

  return (
    <div className="offers">
      <div className={full ? 'offers-grid' : 'offers-grid offers-grid--summary'}>
        {offers.map((offer) => {
          const headingId = `offer-${offer.id}-heading`;
          return (
            <article key={offer.id} id={full ? offer.id : undefined} className="offer-card" aria-labelledby={headingId}>
              {createElement(headingTag, { id: headingId, className: 'offer-name' }, offer.name)}
              <p className="offer-price">
                <span className="visually-hidden">Starting price: </span>
                <span className="offer-price-value">{offer.startingPrice}</span>
                <span className="offer-duration">
                  <span className="visually-hidden">Duration: </span>
                  {offer.duration}
                </span>
              </p>
              <p className="offer-summary">{offer.summary}</p>
              {full ? (
                <>
                  <p className="offer-label">What you get</p>
                  <ul className="offer-list">
                    {offer.deliverables.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                  <p className="offer-label">Who it is for</p>
                  <p className="offer-detail">{offer.forWho}</p>
                  <p className="offer-label">What changes the price</p>
                  <p className="offer-detail">{offer.priceDrivers}</p>
                </>
              ) : null}
            </article>
          );
        })}
      </div>
      {full ? null : (
        <p className="offers-more">
          <Link to="/pricing">See pricing and terms</Link>
        </p>
      )}
    </div>
  );
};

export default Offers;
