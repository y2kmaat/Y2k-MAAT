import { useEffect, useState } from 'react';

export const ROUTES = ['/', '/transactions', '/scan', '/talk', '/savings', '/cards', '/meetings', '/settings'] as const;
export type Route = (typeof ROUTES)[number];

function read(): { route: Route; query: URLSearchParams } {
  const raw = window.location.hash.replace(/^#/, '') || '/';
  const [path, qs] = raw.split('?');
  const route = (ROUTES as readonly string[]).includes(path) ? (path as Route) : '/';
  return { route, query: new URLSearchParams(qs ?? '') };
}

export function navigate(route: Route, query?: Record<string, string>) {
  const qs = query ? '?' + new URLSearchParams(query).toString() : '';
  window.location.hash = route + qs;
}

export function useHashRoute() {
  const [state, setState] = useState(read);
  useEffect(() => {
    const on = () => {
      setState(read());
      window.scrollTo({ top: 0 });
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return state;
}
