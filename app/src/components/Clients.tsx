import { useEffect, useState } from 'react';

type LogoItem = {
  name: string;
  alt: string;
  src: string;
  width: number;
  height: number;
  aspect: number;
};

const getErrorMessage = (error: unknown) => {
  if (error instanceof Error) {
    return error.message;
  }

  return 'Unable to load client logos';
};

const Clients = () => {
  const [logos, setLogos] = useState<LogoItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const res = await fetch('/images/clients-logos/logos.json', {
          cache: 'no-cache',
        });

        if (!res.ok) {
          throw new Error(`Failed to load logos manifest: ${res.status}`);
        }

        const data = (await res.json()) as LogoItem[];
        if (active) {
          setLogos(data);
        }
      } catch (error: unknown) {
        if (active) {
          console.warn('Client logos failed to load:', getErrorMessage(error));
          setError('Client logos are unavailable right now.');
        }
      }
    };

    load();
    return () => {
      active = false;
    };
  }, []);

  return (
    <section id="clients" className="clients">
      <div className="container">
        <div className="section-header section-header--center">
          <span className="section-kicker">Clients</span>
          <h2 className="section-title">Organizations that have trusted the work</h2>
          <p className="section-description">Selected logos from previous client engagements and related delivery experience.</p>
        </div>
        {error && <p className="clients-error">{error}</p>}
        <ul className="clients-grid" aria-label="Client logos">
          {logos.map((logo) => (
            <li key={logo.name} className="client-logo">
              <img
                src={logo.src}
                alt={logo.alt}
                width={logo.width}
                height={logo.height}
                loading="lazy"
                decoding="async"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Clients;
