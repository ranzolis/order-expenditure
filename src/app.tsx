import type { ComponentChildren } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { loadData } from './lib/data';
import type { Data } from './lib/types';
import { navigate, useRoute } from './lib/router';
import { Play, Setup } from './screens/Play';
import { Reference } from './screens/Reference';
import { Charts } from './screens/Charts';

export function App() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { path, query } = useRoute();
  const tab = path[0] ?? 'play';

  useEffect(() => {
    let alive = true;
    loadData()
      .then((d) => alive && setData(d))
      .catch((e: unknown) => alive && setError(e instanceof Error ? e.message : String(e)));
    return () => {
      alive = false;
    };
  }, []);

  let screen: ComponentChildren;
  if (error) {
    screen = (
      <div class="splash">
        <div>
          <h2>Could not load the rules data</h2>
          <p class="muted small">{error}</p>
          <button onClick={() => location.reload()}>Retry</button>
        </div>
      </div>
    );
  } else if (!data) {
    screen = (
      <div class="splash">
        <div>
          <div class="brand" style="justify-content:center;font-size:1.3rem;margin-bottom:8px">
            <img class="brand-logo" src="./icons/logo.png" alt="" width="34" height="34" />
            Tactical Awareness
          </div>
          <div class="small">Loading rules…</div>
        </div>
      </div>
    );
  } else if (tab === 'ref') {
    screen = <Reference data={data} path={path} query={query} />;
  } else if (tab === 'charts') {
    screen = <Charts data={data} path={path} />;
  } else if (tab === 'setup') {
    screen = <Setup data={data} />;
  } else {
    screen = <Play data={data} />;
  }

  const playTab = tab === 'play' || tab === 'setup' || !['ref', 'charts'].includes(tab);

  return (
    <div class="shell">
      <header class="topbar">
        <div class="brand">
          <img class="brand-logo" src="./icons/logo.png" alt="" width="30" height="30" />
          <span class="brand-name">
            Tactical Awareness
            <small>Infinity N5 play aid</small>
          </span>
        </div>
        <nav class="tabs" aria-label="Main">
          <button class={playTab ? 'on' : ''} onClick={() => navigate('#/play')}>
            Play
          </button>
          <button class={tab === 'ref' ? 'on' : ''} onClick={() => navigate('#/ref')}>
            Rules
          </button>
          <button class={tab === 'charts' ? 'on' : ''} onClick={() => navigate('#/charts')}>
            Charts
          </button>
        </nav>
      </header>
      <main>{screen}</main>
    </div>
  );
}
