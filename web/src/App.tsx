import { useEffect, useState } from 'react';
import { Docs } from './pages/Docs';
import { Site } from './pages/Site';
import { Studio } from './studio/Studio';

type Route =
  | { page: 'site' }
  | { page: 'studio' }
  | { page: 'docs'; section: 'overview' | 'codelab' | 'qnx' | 'method' };

function parseHash(): Route {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (hash.startsWith('studio')) return { page: 'studio' };
  if (hash.startsWith('docs')) {
    const section = hash.split('/')[1];
    if (section === 'codelab' || section === 'qnx' || section === 'method') return { page: 'docs', section };
    return { page: 'docs', section: 'overview' };
  }
  return { page: 'site' };
}

export function App() {
  const [route, setRoute] = useState<Route>(parseHash);

  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash());
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);

  if (route.page === 'studio') return <Studio />;
  if (route.page === 'docs') return <Docs section={route.section} />;
  return <Site />;
}
