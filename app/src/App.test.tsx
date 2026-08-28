import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import App from './App';
import appSource from './App.tsx?raw';

const canonicalPageSourceLoaders = import.meta.glob<{ default: string }>('./pages/*.tsx', {
  query: '?raw',
});
const northCarolinaIdentifier = /\b(?:north[ _-]?carolina|charlotte|raleigh|durham|greensboro|winston-salem|fayetteville|cary|wilmington|high point|concord|asheville|gastonia|jacksonville|chapel hill|huntersville|apex|burlington|kannapolis|rocky mount|wake forest)\b/i;
const readCanonicalPageSources = async () => ({
  './App.tsx': appSource.replace('/azure-consulting-north-carolina', ''),
  ...Object.fromEntries(
    await Promise.all(
      Object.entries(canonicalPageSourceLoaders).map(async ([filePath, loadSource]) => [
        filePath,
        (await loadSource()).default,
      ]),
    ),
  ),
});

const LocationProbe = () => {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
};

describe('App routes', () => {
  it('redirects the legacy Azure URL to the generic migration and modernization route', async () => {
    render(
      <MemoryRouter initialEntries={['/azure-consulting-north-carolina']}>
        <App />
        <LocationProbe />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('location')).toHaveTextContent('/azure-migration-modernization');
    });
  });

  it('does not retain North Carolina identifiers in canonical page source modules', async () => {
    const canonicalPageSources = await readCanonicalPageSources();

    for (const [filePath, rawSource] of Object.entries(canonicalPageSources)) {
      expect(filePath).not.toMatch(northCarolinaIdentifier);
      expect(rawSource).not.toMatch(northCarolinaIdentifier);
    }
  });
});