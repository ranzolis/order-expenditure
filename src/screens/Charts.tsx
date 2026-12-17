import type { Data } from '../lib/types';
import { navigate } from '../lib/router';
import { PagePill } from '../components/RuleText';

function ChartTable({ title, page, columns, rows, note }: { title: string; page: number; columns: string[]; rows: (string | number)[][]; note?: string }) {
  return (
    <div>
      <h1>{title}</h1>
      <div class="row wrap small muted" style="gap:6px;margin-bottom:10px">
        <span>Quick Reference Charts</span>
        <PagePill page={page} />
      </div>
      <div class="card" style="padding:8px 10px">
        <div class="table-wrap">
          <table class="data">
            <thead>
              <tr>
                {columns.map((c) => (
                  <th key={c}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  {r.map((cell, j) => (
                    <td key={j} class={j === 0 || (columns.length > 3 && j < 3) ? 'num' : ''}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {note && <div class="tiny muted" style="padding:8px 4px 2px">{note}</div>}
      </div>
    </div>
  );
}

const CHART_KEYS = ['skills', 'ammo', 'hacking', 'hackingDevices', 'retreat', 'fireteams'] as const;
type ChartKey = (typeof CHART_KEYS)[number];

const DESCRIPTIONS: Record<ChartKey, string> = {
  skills: 'Basic Short, Short and Long Skills, plus every ARO option, with rulebook pages.',
  ammo: 'Saving Roll attribute, number of Saving Rolls and special effect for each ammunition type.',
  hacking: 'Attack/Opponent MODs, PS, Burst, target, skill type and special effect.',
  hackingDevices: 'Which programs each Hacking Device loads by default.',
  retreat: 'When an army enters the Retreat! situation.',
  fireteams: 'Bonus gained at each Fireteam Level and its requirement.',
};

export function Charts({ data, path }: { data: Data; path: string[] }) {
  const key = path[1] as ChartKey | undefined;
  const charts = data.content.charts;

  if (!key) {
    return (
      <div>
        <h1>Charts</h1>
        <p class="muted small">Curated quick-reference charts from the rulebook's Quick Reference section (p. 191–195).</p>
        {CHART_KEYS.map((k) => {
          const meta = k === 'skills' ? data.content.skills : charts[k];
          return (
            <button class="result" key={k} onClick={() => navigate(`#/charts/${k}`)}>
              <div class="t">
                <span>{meta.title}</span>
                <span class="pill page">p. {meta.page}</span>
              </div>
              <div class="s">{DESCRIPTIONS[k]}</div>
            </button>
          );
        })}
        <div class="section-label">Other tables</div>
        <div class="cols-2">
          <button class="result" onClick={() => navigate('#/ref/weapons')}>
            <div class="t"><span>Weapons Chart</span><span class="pill page">p. 176</span></div>
            <div class="s">{data.weapons.length} weapons with Range MODs, PS, Burst, Ammo, Saving Roll and Traits.</div>
          </button>
          <button class="result" onClick={() => navigate('#/ref/states')}>
            <div class="t"><span>Game States</span><span class="pill page">p. 157</span></div>
            <div class="s">All {data.content.states.length} States with a one-line summary and the full rule text.</div>
          </button>
        </div>
      </div>
    );
  }

  if (key === 'skills') {
    const sk = data.content.skills;
    return (
      <div>
        <button class="ghost sm back-btn" onClick={() => navigate('#/charts')}>← Charts</button>
        <ChartTable
          title={sk.title}
          page={sk.page}
          columns={['Name', 'Type', 'Page']}
          rows={[]}
        />
        {sk.groups.map((g) => (
          <div class="card" key={g.name}>
            <h2>{g.name}</h2>
            <div class="muted small" style="margin-bottom:8px">{g.note}</div>
            <div class="table-wrap">
              <table class="data">
                <tbody>
                  {g.items.map(([name, type, page]) => (
                    <tr key={name}>
                      <td style="font-weight:650">{name}</td>
                      <td class="muted">{type}</td>
                      <td style="text-align:right">
                        <PagePill page={page} label={`p. ${page}`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    );
  }

  const chart = charts[key];
  if (!chart) {
    return (
      <div class="card">
        Chart not found. <button class="sm" onClick={() => navigate('#/charts')}>All charts</button>
      </div>
    );
  }
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => navigate('#/charts')}>← Charts</button>
      <ChartTable title={chart.title} page={chart.page} columns={chart.columns} rows={chart.rows} note={chart.note} />
    </div>
  );
}
