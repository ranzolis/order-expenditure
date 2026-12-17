import { useEffect, useState } from 'preact/hooks';

export function navigate(hash: string) {
  if (location.hash === hash) return;
  location.hash = hash;
}

export function useRoute(): { path: string[]; query: URLSearchParams } {
  const read = () => {
    const raw = location.hash.replace(/^#\/?/, '');
    const [p, q = ''] = raw.split('?');
    const path = p.split('/').filter(Boolean);
    return { path, query: new URLSearchParams(q) };
  };
  const [route, setRoute] = useState(read);
  useEffect(() => {
    const onHash = () => {
      setRoute(read());
      const main = document.querySelector('main');
      if (main) main.scrollTop = 0;
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);
  return route;
}
