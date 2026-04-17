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
          setError(getErrorMessage(error));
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
          <span className="section-kicker">Trust signals</span>
          <h2 className="section-title">Client and ecosystem visibility already present on the site</h2>
          <p className="section-description">
            This logo rail is grounded in the assets already shipped with the site. It works best as a supporting signal alongside the delivery narrative and public implementation proof.
          </p>
        </div>
        {error && <p className="clients-error">{error}</p>}
        <div className="clients-grid" aria-label="Client logos">
          {logos.map((logo) => (
            <div key={logo.name} className="client-logo">
              <img
                src={logo.src}
                alt={logo.alt}
                width={logo.width}
                height={logo.height}
                loading="lazy"
                decoding="async"
              />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Clients;
