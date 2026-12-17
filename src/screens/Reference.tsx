import { useMemo, useRef, useState } from 'preact/hooks';
import type { Data, RuleSection, Weapon } from '../lib/types';
import { navigate } from '../lib/router';
import { search, type ResultKind } from '../lib/search';
import { linkify, PagePill, TextBlock } from '../components/RuleText';
import { sectionForPage } from '../lib/data';

// ---------------------------------------------------------------------------
// Rule section rendering
// ---------------------------------------------------------------------------

const CALLOUT_CLASS: Record<string, string> = {
  remember: 'remember',
  example: 'example',
  examples: 'example',
  'sibylla explains': 'example',
};

export function SectionBody({ section }: { section: RuleSection }) {
  return (
    <div class="rule-body">
      {section.blocks.map((b, i) => {
        if (b.k === 'sub') return <div class="sub" key={i}>{b.text}</div>;
        if (b.k === 'callout') {
          const cls = CALLOUT_CLASS[b.label.toLowerCase()] ?? '';
          return (
            <div class={`callout ${cls}`} key={i}>
              <span class="lbl">{b.label}</span>
              {b.text
                .split('\n')
                .filter((t) => t.trim())
                .map((t, j) => (
                  <p key={j}>{linkifyParagraph(t)}</p>
                ))}
            </div>
          );
        }
        return <TextBlock key={i} text={b.text} />;
      })}
    </div>
  );
}

const linkifyParagraph = linkify;

export function SectionView({ data, section }: { data: Data; section: RuleSection }) {
  const idx = data.rules.findIndex((r) => r.id === section.id);
  const prev = idx > 0 ? data.rules[idx - 1] : undefined;
  const next = idx >= 0 && idx < data.rules.length - 1 ? data.rules[idx + 1] : undefined;
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => history.length > 1 ? history.back() : navigate('#/ref')}>
        ← Back
      </button>
      <div class="row wrap small muted" style="margin-bottom:6px;gap:6px">
        <span>{section.module}</span>
        <PagePill page={section.page} />
      </div>
      <h1>{section.title}</h1>
      <div class="card" style="margin-top:12px">
        <SectionBody section={section} />
      </div>
      <div class="row spread" style="margin-top:10px">
        {prev && prev.level > 1 ? (
          <button class="ghost sm" style="text-align:left;min-height:44px;max-width:48%" onClick={() => navigate(`#/ref/section/${prev.id}`)}>
            ← {prev.title.slice(0, 28)}
          </button>
        ) : (
          <span />
        )}
        {next && next.level > 1 ? (
          <button class="ghost sm" style="text-align:right;min-height:44px;max-width:48%" onClick={() => navigate(`#/ref/section/${next.id}`)}>
            {next.title.slice(0, 28)} →
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Search / browse
// ---------------------------------------------------------------------------

const KIND_LABEL: Record<ResultKind, string> = {
  rule: 'Rule',
  state: 'State',
  weapon: 'Weapon',
  chart: 'Chart',
  gotcha: 'Mistake',
};

const KIND_CLASS: Record<ResultKind, string> = {
  rule: '',
  state: 'violet',
  weapon: 'accent',
  chart: 'blue',
  gotcha: 'bad',
};

function openResult(r: { kind: ResultKind; id: string; target?: string; title: string }) {
  if (r.kind === 'rule') navigate(`#/ref/section/${r.id}`);
  else if (r.kind === 'state') navigate(`#/ref/state/${r.id}`);
  else if (r.kind === 'gotcha') navigate('#/ref/gotchas');
  else if (r.kind === 'weapon') navigate(`#/ref/weapons?w=${encodeURIComponent(r.title)}`);
  else navigate(`#/charts/${r.id}`);
}

function SearchView({ data }: { data: Data }) {
  const [q, setQ] = useState('');
  const [kind, setKind] = useState<ResultKind | 'all'>('all');
  const [openModule, setOpenModule] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const results = useMemo(() => (q.trim().length >= 2 ? search(data, q, 80) : []), [data, q]);
  const filtered = useMemo(
    () => (kind === 'all' ? results : results.filter((r) => r.kind === kind)),
    [results, kind],
  );

  const modules = useMemo(() => {
    const map = new Map<string, RuleSection[]>();
    for (const s of data.rules) {
      if (s.blocks.length === 0) continue;
      if (s.level < 2) continue;
      const key = s.module;
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(s);
    }
    return [...map.entries()];
  }, [data]);

  const counts = useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of results) c[r.kind] = (c[r.kind] ?? 0) + 1;
    return c;
  }, [results]);

  return (
    <div>
      <div class="searchbox">
        <span class="ico">⌕</span>
        <input
          ref={inputRef}
          type="search"
          inputMode="search"
          enterKeyHint="search"
          placeholder="Search rules, states, weapons…"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          aria-label="Search rules"
        />
        {q && (
          <button class="clear" onClick={() => { setQ(''); inputRef.current?.focus(); }} aria-label="Clear search">
            ✕
          </button>
        )}
      </div>

      {q.trim().length >= 2 ? (
        <>
          <div class="chips">
            {(['all', 'rule', 'state', 'weapon', 'chart', 'gotcha'] as const).map((k) => {
              const n = k === 'all' ? results.length : counts[k] ?? 0;
              if (k !== 'all' && n === 0) return null;
              return (
                <button key={k} class={kind === k ? 'on' : ''} onClick={() => setKind(k)}>
                  {k === 'all' ? 'All' : KIND_LABEL[k] + 's'} {n}
                </button>
              );
            })}
          </div>
          {filtered.length === 0 && (
            <div class="card muted center">
              No matches. Try another spelling, or browse the index below.
              <div style="margin-top:10px">
                <button class="sm" onClick={() => setQ('')}>Clear search</button>
              </div>
            </div>
          )}
          {filtered.map((r) => (
            <button class="result" key={`${r.kind}:${r.id}`} onClick={() => openResult(r)}>
              <div class="t">
                <span class={`pill ${KIND_CLASS[r.kind]}`}>{KIND_LABEL[r.kind]}</span>
                <span>{r.title}</span>
                <span class="pill page">p. {r.page}</span>
              </div>
              <div class="s">{r.snippet}</div>
            </button>
          ))}
          {filtered.length >= 80 && <div class="muted small center">Showing the 80 best matches — refine your search.</div>}
        </>
      ) : (
        <>
          <div class="section-label">Quick access</div>
          <div class="cols-2">
            <button class="result" onClick={() => navigate('#/ref/states')}>
              <div class="t">
                <span class="pill violet">23</span>
                <span>Game States</span>
              </div>
              <div class="s">Camouflaged, Engaged, Isolated, Prone, Suppressive Fire, Unconscious…</div>
            </button>
            <button class="result" onClick={() => navigate('#/ref/weapons')}>
              <div class="t">
                <span class="pill accent">{data.weapons.length}</span>
                <span>Weapons Chart</span>
              </div>
              <div class="s">Ranges &amp; MODs, PS, Burst, Ammunition, Saving Roll, Traits</div>
            </button>
            <button class="result" onClick={() => navigate('#/charts')}>
              <div class="t">
                <span class="pill blue">6</span>
                <span>Reference Charts</span>
              </div>
              <div class="s">Ammo, Hacking programs, Retreat!, Fireteams, Orders &amp; AROs</div>
            </button>
            <button class="result" onClick={() => navigate('#/ref/gotchas')}>
              <div class="t">
                <span class="pill bad">{data.content.gotchas.length}</span>
                <span>Common Mistakes</span>
              </div>
              <div class="s">The rules people forget mid-game</div>
            </button>
          </div>

          <div class="section-label">Browse by chapter</div>
          {modules.map(([mod, secs]) => {
            const isOpen = openModule === mod;
            return (
              <div class="card tight" key={mod}>
                <button
                  class="row spread"
                  style="width:100%;background:none;border:none;padding:6px 2px;text-align:left;min-height:44px"
                  onClick={() => setOpenModule(isOpen ? null : mod)}
                >
                  <span style="font-weight:700">{mod}</span>
                  <span class="muted small">{secs.length} · {isOpen ? '▾' : '▸'}</span>
                </button>
                {isOpen && (
                  <div style="padding:4px 2px 6px">
                    {secs.map((s) => (
                      <button
                        class="row spread"
                        key={s.id}
                        style="width:100%;background:none;border:none;border-top:1px solid var(--border);padding:8px 2px;text-align:left;min-height:42px;font-weight:500"
                        onClick={() => navigate(`#/ref/section/${s.id}`)}
                      >
                        <span style={s.level === 3 ? 'padding-left:12px;font-size:0.92rem' : 'font-weight:700;font-size:0.92rem'}>{s.title}</span>
                        <span class="muted tiny">p. {s.page}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// States
// ---------------------------------------------------------------------------

function StatesListView({ data }: { data: Data }) {
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => navigate('#/ref')}>← Reference</button>
      <h1>Game States</h1>
      <p class="muted small">Tap a State for its quick summary and the full rulebook entry.</p>
      {data.content.states.map((st) => (
        <button class="result" key={st.id} onClick={() => navigate(`#/ref/state/${st.id}`)}>
          <div class="t">
            <span>{st.name}</span>
            <span class={`pill ${st.kind === 'Null' ? 'bad' : st.kind === 'Marker' ? 'violet' : 'blue'}`}>{st.kind}</span>
            <span class="pill page">p. {st.page}</span>
          </div>
          <div class="s">{st.short}</div>
        </button>
      ))}
    </div>
  );
}

function StateView({ data, id }: { data: Data; id: string }) {
  const st = data.content.states.find((s) => s.id === id);
  if (!st) {
    return (
      <div class="card">
        State not found. <button class="sm" onClick={() => navigate('#/ref/states')}>All states</button>
      </div>
    );
  }
  const section = data.rules.find((s) => s.id === st.section);
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => navigate('#/ref/states')}>← States</button>
      <div class="row wrap small muted" style="margin-bottom:6px;gap:6px">
        <span class={`pill ${st.kind === 'Null' ? 'bad' : st.kind === 'Marker' ? 'violet' : 'blue'}`}>{st.kind}</span>
        <PagePill page={st.page} />
      </div>
      <h1>{st.name}</h1>
      <div class="card" style="margin-top:12px">
        <div class="section-label" style="margin-top:0">In short</div>
        <div>{st.short}</div>
      </div>
      {section && (
        <>
          <div class="section-label">Full rulebook entry</div>
          <div class="card">
            <SectionBody section={section} />
          </div>
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Page lookup
// ---------------------------------------------------------------------------

function PageView({ data, page }: { data: Data; page: number }) {
  const onPage = data.rules.filter((s) => s.page === page && s.blocks.length > 0);
  const section = sectionForPage(data.rules, page);
  if (!section || !section.blocks.length) {
    return (
      <div>
        <button class="ghost sm back-btn" onClick={() => history.back()}>← Back</button>
        <div class="card">
          <h2>Page {page}</h2>
          <p class="muted">This page is not part of the searchable rule text (it may be an illustration, table or divider).</p>
          {onPage.length > 0 && (
            <ul class="plain">
              {onPage.map((s) => (
                <li key={s.id}>
                  <button class="reflink" onClick={() => navigate(`#/ref/section/${s.id}`)}>{s.title}</button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    );
  }
  const others = onPage.filter((s) => s.id !== section.id);
  return (
    <div>
      <div class="banner">Rulebook page {page}</div>
      <SectionView data={data} section={section} />
      {others.length > 0 && (
        <div class="card tight" style="margin-top:12px">
          <div class="section-label" style="margin-top:0">Also on page {page}</div>
          {others.map((s) => (
            <button class="reflink" style="display:block;margin:4px 0" key={s.id} onClick={() => navigate(`#/ref/section/${s.id}`)}>
              {s.title}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Weapons chart
// ---------------------------------------------------------------------------

export function RangeBar({ weapon }: { weapon: Weapon }) {
  if (!weapon.ranges) return null;
  const entries = Object.entries(weapon.ranges).filter(([, v]) => v);
  if (entries.length === 0) return null;
  return (
    <div class="rangebar">
      {entries.map(([band, v]) => {
        const num = v ? parseInt(v, 10) : 0;
        return (
          <div class={`rb ${num > 0 ? 'pos' : num < 0 ? 'neg' : ''}`} key={band}>
            <b>{v}</b>
            <span>{band}</span>
          </div>
        );
      })}
    </div>
  );
}

export function WeaponCard({ w, open }: { w: Weapon; open?: boolean }) {
  return (
    <div class="weapon-card" style={open ? 'border-color:var(--accent)' : ''}>
      <div class="wname">
        <span>{w.name}</span>
        <small>{w.category}</small>
      </div>
      {w.profile ? (
        <div class="small" style="margin-top:6px">
          <span class="pill blue">Deployable</span> <b>{w.profile}</b>
        </div>
      ) : (
        <div class="statgrid">
          <div class="stat"><b>{w.ps || '—'}</b><span>PS</span></div>
          <div class="stat"><b>{w.b || '—'}</b><span>Burst</span></div>
          <div class="stat"><b>{w.ammo || '—'}</b><span>Ammo</span></div>
          <div class="stat"><b>{w.sr || '—'}</b><span>Save attr.</span></div>
          <div class="stat"><b>{w.nsr || '—'}</b><span>SR no.</span></div>
        </div>
      )}
      <RangeBar weapon={w} />
      {w.traits && <div class="traits">{w.traits}</div>}
      <div class="row spread" style="margin-top:8px">
        <span class="tiny muted">Weapons Chart</span>
        <PagePill page={w.page} />
      </div>
    </div>
  );
}

function WeaponBrowser({ data, initialQuery }: { data: Data; initialQuery: string }) {
  const [q, setQ] = useState(initialQuery);
  const [cat, setCat] = useState<string>('All');
  const cats = useMemo(() => ['All', ...Array.from(new Set(data.weapons.map((w) => w.category)))], [data]);
  const lower = q.trim().toLowerCase();
  const list = useMemo(() => {
    let l = data.weapons;
    if (cat !== 'All') l = l.filter((w) => w.category === cat);
    if (lower) l = l.filter((w) => (w.name + ' ' + w.ammo + ' ' + w.traits + ' ' + w.sr).toLowerCase().includes(lower));
    return l;
  }, [data, cat, lower]);

  const matched = lower ? data.weapons.find((w) => w.name.toLowerCase() === lower) : undefined;

  let lastCat = cat === 'All' ? '' : cat;
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => navigate('#/ref')}>← Reference</button>
      <h1>Weapons Chart</h1>
      <p class="muted small">Range MODs, PS, Burst, Ammunition, Saving Roll and Traits — rebuilt from the Quick Reference Charts (p. 176–188).</p>
      <div class="searchbox">
        <span class="ico">⌕</span>
        <input
          type="search"
          placeholder="Filter weapons…"
          value={q}
          onInput={(e) => setQ((e.target as HTMLInputElement).value)}
          aria-label="Filter weapons"
        />
        {q && <button class="clear" onClick={() => setQ('')} aria-label="Clear filter">✕</button>}
      </div>
      <div class="chips" style="flex-wrap:nowrap;overflow-x:auto;padding-bottom:4px;-webkit-overflow-scrolling:touch">
        {cats.map((c) => (
          <button key={c} class={cat === c ? 'on' : ''} style="flex:0 0 auto" onClick={() => setCat(c)}>
            {c === 'All' ? `All (${data.weapons.length})` : c.replace('PHEROWARE TACTICS (PT)', 'PheroWare')}
          </button>
        ))}
      </div>
      {matched && !(cat === 'All' || cat === matched.category) && (
        <div class="banner">
          “{matched.name}” is in <b>{matched.category}</b>.{' '}
          <button class="reflink" onClick={() => { setCat(matched.category); setQ(''); }}>Show it</button>
        </div>
      )}
      {list.length === 0 && <div class="card muted center">No weapon matches “{q}”.</div>}
      {list.map((w) => {
        const header = cat === 'All' && w.category !== lastCat ? w.category : null;
        lastCat = w.category;
        return (
          <div key={w.category + '|' + w.name + '|' + w.page}>
            {header && <div class="section-label">{header}</div>}
            <WeaponCard w={w} open={matched?.name === w.name} />
          </div>
        );
      })}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Common mistakes
// ---------------------------------------------------------------------------

function GotchasView({ data }: { data: Data }) {
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => navigate('#/ref')}>← Reference</button>
      <h1>Common Mistakes</h1>
      <p class="muted small">Quick checks that are easy to forget mid-game.</p>
      {data.content.gotchas.map((g) => (
        <div class="card" key={g.id}>
          <div class="row spread" style="align-items:flex-start">
            <h3 style="margin:0">{g.title}</h3>
            <PagePill page={g.page} />
          </div>
          <div class="small" style="margin-top:6px">{linkify(g.text)}</div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Route dispatcher
// ---------------------------------------------------------------------------

export function Reference({ data, path, query }: { data: Data; path: string[]; query: URLSearchParams }) {
  const sub = path[1];
  if (sub === 'section') {
    const sec = data.rules.find((s) => s.id === path[2]);
    return sec ? <SectionView data={data} section={sec} /> : <div class="card">Section not found.</div>;
  }
  if (sub === 'state' && path[2]) return <StateView data={data} id={path[2]} />;
  if (sub === 'states') return <StatesListView data={data} />;
  if (sub === 'page' && path[2]) return <PageView data={data} page={Number(path[2])} />;
  if (sub === 'weapons') return <WeaponBrowser data={data} initialQuery={query.get('w') ?? ''} />;
  if (sub === 'gotchas') return <GotchasView data={data} />;
  return <SearchView data={data} />;
}
