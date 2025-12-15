import { useEffect, useState } from 'react';

type LogoItem = {
  name: string;
  alt: string;
  src: string;
  width: number;
  height: number;
  aspect: number;
};

const Clients = () => {
  const [logos, setLogos] = useState<LogoItem[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch('/images/clients-logos/logos.json', {
          cache: 'no-cache'
        });
        if (!res.ok) throw new Error(`Failed to load logos manifest: ${res.status}`);
        const data = (await res.json()) as LogoItem[];
        if (active) setLogos(data);
      } catch (e: any) {
        if (active) setError(e?.message || 'Unable to load client logos');
      }
    };
    load();
    return () => { active = false; };
  }, []);

  return (
    <section id="clients" className="clients">
      <div className="container">
        <h2 className="section-title">Trusted By</h2>
        {error && (
          <p style={{ textAlign: 'center', color: '#a00', marginBottom: '1rem' }}>{error}</p>
        )}
        <div className="clients-grid" aria-label="Client Logos">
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
