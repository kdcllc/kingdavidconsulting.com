import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { headTagsForRoute } from '../site/head';
import { NOT_FOUND_ROUTE, getRoute } from '../site/routes';

/**
 * Keeps document.head in sync with the site registry on client-side navigation.
 * Renders nothing (and runs no effect) during server rendering; the prerendered
 * head already carries the same tags.
 */
export const RouteHead = () => {
  const { pathname } = useLocation();
  const route = getRoute(pathname) ?? NOT_FOUND_ROUTE;

  useEffect(() => {
    const tags = headTagsForRoute(route);
    for (const stale of document.head.querySelectorAll('[data-route-head]')) stale.remove();
    for (const tag of tags) {
      if (tag.tag === 'title') {
        document.title = tag.text ?? '';
        continue;
      }
      const element = document.createElement(tag.tag);
      for (const [key, value] of Object.entries(tag.attrs)) element.setAttribute(key, value);
      if (tag.text !== undefined) element.textContent = tag.text;
      document.head.appendChild(element);
    }
  }, [route]);

  return null;
};
