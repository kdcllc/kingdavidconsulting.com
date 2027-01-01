import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import WorldMap from './WorldMap';
import { COUNTRIES } from './worldMap.data';

const NAMES: Record<string, string> = { US: 'United States', DE: 'Germany', BR: 'Brazil', IN: 'India' };
const countryName = (code: string) => NAMES[code] ?? code;
const city = (name: string, views: number, coords = '30.00|-97.00') => ({ key: `US|Texas|${name}|${coords}`, views });

const renderMap = () =>
  render(
    <WorldMap
      countries={[
        { key: 'US', views: 1000 },
        { key: 'BR', views: 30 },
        { key: 'DE', views: 1 },
        { key: 'IN', views: 0 },
      ]}
      cities={[city('Austin', 400), city('Dallas', 100), city('Waco', 1), city('Nowhere', 50, '|')]}
      countryName={countryName}
      label="World map of views"
    />,
  );

const shape = (name: string) => screen.getByRole('img', { name });
const radius = (name: string) => Number(shape(`${name}, Texas, United States — ${VIEWS[name]}`).getAttribute('r'));
const VIEWS: Record<string, string> = { Austin: '400 views', Dallas: '100 views', Waco: '1 view' };
const pathOf = (id: string) => COUNTRIES.find((c) => c.id === id)!.d;

describe('WorldMap', () => {
  it('is a labelled group whose shaded countries are focusable images', () => {
    renderMap();
    expect(screen.getByRole('group', { name: 'World map of views' }).tagName).toBe('svg');
    expect(shape('United States — 1,000 views')).toHaveAttribute('tabindex', '0');
  });

  it('separates the legend ends for screen readers and spaces the last swatch from its text', () => {
    const { container } = renderMap();
    const last = container.querySelector('.admin-legend__swatch--last')!;
    expect(last).toHaveClass('admin-map__shade-5');
    expect(last.nextSibling).toHaveTextContent('More views per country');
    expect(last.parentElement).toHaveTextContent('Fewer to More views per country (log scale)');
  });

  it('shades countries on a log scale', () => {
    renderMap();
    expect(shape('United States — 1,000 views')).toHaveClass('admin-map__shade-5');
    expect(shape('Brazil — 30 views')).toHaveClass('admin-map__shade-3');
    expect(shape('Germany — 1 view')).toHaveClass('admin-map__shade-1');
  });

  it('hides countries without views, including an explicit zero', () => {
    const { container } = renderMap();
    for (const id of ['IN', 'FR']) {
      const path = container.querySelector(`path[d="${pathOf(id)}"]`)!;
      expect(path).toHaveAttribute('aria-hidden', 'true');
      expect(path).not.toHaveAttribute('tabindex');
      expect(path.getAttribute('class')).toBe('admin-map__country');
    }
    expect(screen.queryByRole('img', { name: /^India/ })).not.toBeInTheDocument();
  });

  it('scales bubble radius with the square root of views, with a floor of 3', () => {
    renderMap();
    expect(radius('Austin')).toBe(18);
    expect(radius('Dallas')).toBe(9);
    expect(radius('Waco')).toBe(3);
  });

  it('skips a city without coordinates', () => {
    const { container } = renderMap();
    expect(container.querySelectorAll('circle')).toHaveLength(3);
    expect(screen.queryByRole('img', { name: /Nowhere/ })).not.toBeInTheDocument();
  });

  it('shows a tooltip on hover and on focus, and dismisses it', () => {
    renderMap();
    const country = shape('United States — 1,000 views');
    const bubble = shape('Austin, Texas, United States — 400 views');
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.mouseEnter(country);
    expect(screen.getByRole('tooltip')).toHaveTextContent('United States — 1,000 views');
    fireEvent.mouseLeave(country);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.focus(bubble);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Austin, Texas, United States — 400 views');
    fireEvent.blur(bubble);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();

    fireEvent.focus(bubble);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('keeps the focused city tooltip when the pointer leaves a hovered country', () => {
    renderMap();
    const country = shape('Brazil — 30 views');
    fireEvent.mouseEnter(country);
    fireEvent.focus(shape('Austin, Texas, United States — 400 views'));
    fireEvent.mouseLeave(country);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Austin, Texas, United States — 400 views');
  });

  it('prefers the hovered shape over the focused one, restores it, and Escape clears both', () => {
    renderMap();
    const other = shape('Brazil — 30 views');
    fireEvent.focus(shape('Germany — 1 view'));
    fireEvent.mouseEnter(other);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Brazil — 30 views');
    fireEvent.mouseLeave(other);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Germany — 1 view');
    fireEvent.mouseEnter(other);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('stays open while the pointer moves from a shape onto the tooltip, until it leaves both', () => {
    renderMap();
    const country = shape('Brazil — 30 views');
    fireEvent.mouseEnter(country);
    const tooltip = screen.getByRole('tooltip');
    fireEvent.mouseLeave(country, { relatedTarget: tooltip });
    expect(screen.getByRole('tooltip')).toHaveTextContent('Brazil — 30 views');
    fireEvent.mouseLeave(tooltip);
    expect(screen.queryByRole('tooltip')).not.toBeInTheDocument();
  });

  it('lets the latest interaction win when focus moves under a resting pointer', () => {
    renderMap();
    const other = shape('Brazil — 30 views');
    fireEvent.mouseEnter(shape('United States — 1,000 views'));
    fireEvent.focus(shape('Austin, Texas, United States — 400 views'));
    expect(screen.getByRole('tooltip')).toHaveTextContent('Austin, Texas, United States — 400 views');
    fireEvent.mouseEnter(other);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Brazil — 30 views');
    fireEvent.mouseLeave(other);
    expect(screen.getByRole('tooltip')).toHaveTextContent('Austin, Texas, United States — 400 views');
  });
});
