import { Link } from 'react-router-dom';
import { STEWARDSHIP_RATE } from '../content/offers';
import MinistriesServed from './MinistriesServed';
import './Home.css';

const MinistriesBand = () => (
  <section id="ministries" className="ministries-band" aria-labelledby="ministries-band-heading">
    <div className="container">
      <div className="ministries-band-shell">
        <span className="section-kicker">Ministries and nonprofits</span>
        <h2 id="ministries-band-heading" className="section-title section-title--left">
          Technology stewardship for ministries
        </h2>
        <p>
          Ministries get the same embedded engineering at the stewardship rate, so more of your giving goes to the mission. We also check
          which Microsoft nonprofit grants and discounts you qualify for through{' '}
          <a href="https://www.microsoft.com/en-us/nonprofits" target="_blank" rel="noopener noreferrer">
            Microsoft for Nonprofits
            <span className="visually-hidden"> (opens in a new tab)</span>
          </a>
          .
        </p>
        <p className="ministries-band-rate">{STEWARDSHIP_RATE}</p>
        <MinistriesServed variant="compact" headingLevel={3} />
        <p>
          <Link to="/for-ministries">Technology for ministries and nonprofits</Link>
        </p>
      </div>
    </div>
  </section>
);

export default MinistriesBand;
