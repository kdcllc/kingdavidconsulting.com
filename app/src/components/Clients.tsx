import { clientLogos } from '../content/clientLogos';

const Clients = () => {
  return (
    <section id="clients" className="clients">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Clients</span>
          <h2 className="section-title">Previous client engagements</h2>
          <p className="section-description">Logos from previous client engagements and related delivery experience.</p>
        </div>
        <ul className="clients-grid" role="list" aria-label="Client logos">
          {clientLogos.map((logo) => (
            <li key={logo.name} className="client-logo">
              <img src={logo.src} alt={logo.alt} width={logo.width} height={logo.height} loading="lazy" decoding="async" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Clients;
