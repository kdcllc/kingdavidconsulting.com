export type ClientLogo = {
  name: string;
  alt: string;
  src: string;
  width: number;
  height: number;
};

// Same entries as public/images/clients-logos/logos.json (pinned by clientLogos.test.ts).
export const clientLogos: readonly ClientLogo[] = [
  { name: 'amerisourcebergen', alt: 'AmerisourceBergen logo', src: '/images/clients-logos/amerisourcebergen.webp', width: 200, height: 60 },
  { name: 'cocacola', alt: 'Coca-Cola logo', src: '/images/clients-logos/cocacola.webp', width: 200, height: 60 },
  { name: 'emporos', alt: 'Emporos logo', src: '/images/clients-logos/emporos.webp', width: 200, height: 60 },
  { name: 'fox-entertainment', alt: 'Fox Entertainment logo', src: '/images/clients-logos/fox-entertainment.webp', width: 200, height: 60 },
  { name: 'microsoft', alt: 'Microsoft logo', src: '/images/clients-logos/microsoft.webp', width: 200, height: 60 },
];
