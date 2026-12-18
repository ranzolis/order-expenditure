import type { ActionCategory, ActionItem, ActionSection, Data } from '../lib/types';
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

function ActionSections({ sections }: { sections: ActionSection[] }) {
  return (
    <>
      {sections.map((s) => (
        <div class="action-sec" key={s.title}>
          <div class="action-h">{s.title}</div>
          <ul class="action-list">
            {s.items.map((t, i) => (
              <li key={i}>{t}</li>
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

function ActionItemCard({ item }: { item: ActionItem }) {
  return (
    <div class="card action-card">
      <div class="row wrap action-title">
        <h2>{item.name}</h2>
        {item.page ? <PagePill page={item.page} /> : null}
        {item.tag ? <span class="pill accent">{item.tag}</span> : null}
      </div>
      {item.summary && <p class="muted small action-sum">{item.summary}</p>}
      <ActionSections sections={item.sections} />
    </div>
  );
}

/** Build the group-activation cards from the activation briefing data, so both stay in sync. */
function groupActivationItems(data: Data): ActionItem[] {
  const kinds = data.content.activations.kinds;
  return (['coordinated', 'fireteam', 'impetuous'] as const).map((k) => {
    const kind = kinds[k];
    const sections: ActionSection[] = [];
    const how: string[] = [];
    if (kind.cost) how.push(kind.cost);
    if (kind.requirements) how.push(...kind.requirements);
    if (how.length > 0) sections.push({ title: 'Cost & requirements', items: how });
    if (kind.effects && kind.effects.length > 0) sections.push({ title: 'Effects', items: kind.effects });
    if (kind.aro) sections.push({ title: 'How the enemy reacts (AROs)', items: [kind.aro.summary, ...kind.aro.rules] });
    return { name: kind.title ?? kind.label, tag: kind.short, page: kind.page, summary: kind.summary, sections };
  });
}

function LongSkillsTable({ data }: { data: Data }) {
  const sk = data.content.skills;
  const group = sk.groups.find((g) => g.name === 'Long Skills');
  if (!group) return null;
  return (
    <div class="card action-card">
      <div class="row wrap action-title">
        <h2>Every Long Skill</h2>
        <PagePill page={sk.page} />
      </div>
      <div class="muted small" style="margin-bottom:8px">{group.note}</div>
      <div class="table-wrap">
        <table class="data">
          <thead>
            <tr>
              <th>Name</th>
              <th>Type</th>
              <th style="text-align:right">Page</th>
            </tr>
          </thead>
          <tbody>
            {group.items.map(([name, type, page]) => (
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
  );
}

function ActionsHome({ data }: { data: Data }) {
  const actions = data.content.actions;
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => navigate('#/charts')}>← Charts</button>
      <h1>{actions.title}</h1>
      <p class="muted small" style="margin:0 2px 12px">{actions.intro}</p>
      {actions.categories.map((c) => (
        <button class="result full" key={c.id} onClick={() => navigate(`#/charts/actions/${c.id}`)}>
          <div class="t">
            <span>{c.title}</span>
            <span class="pill accent">{c.tag}</span>
            <span class="pill">p. {c.page}</span>
          </div>
          <div class="s">{c.summary}</div>
        </button>
      ))}
    </div>
  );
}

function ActionCategoryPage({ data, category }: { data: Data; category: ActionCategory }) {
  const items = [
    ...(category.items ?? []),
    ...(category.source === 'activations' ? groupActivationItems(data) : []),
  ];
  return (
    <div>
      <button class="ghost sm back-btn" onClick={() => navigate('#/charts/actions')}>← Action Categories</button>
      <h1>{category.title}</h1>
      <div class="row wrap action-meta">
        <span class="pill accent">{category.tag}</span>
        <PagePill page={category.page} />
      </div>
      <p class="action-lead">{category.summary}</p>
      {category.sections && category.sections.length > 0 && (
        <div class="card action-card">
          <ActionSections sections={category.sections} />
        </div>
      )}
      {category.source === 'longSkills' && <LongSkillsTable data={data} />}
      {items.map((item) => (
        <ActionItemCard item={item} key={item.name} />
      ))}
    </div>
  );
}

export function Charts({ data, path }: { data: Data; path: string[] }) {
  const key = path[1];
  const charts = data.content.charts;

  if (!key) {
    return (
      <div>
        <h1>Charts</h1>
        <p class="muted small">Curated quick-reference tables and step-by-step breakdowns of the actions that work differently from the rest of the game.</p>
        <div class="section-label">Action Categories</div>
        {data.content.actions ? (
          <button class="result feature" onClick={() => navigate('#/charts/actions')}>
            <div class="t">
              <span>Action Categories</span>
              <span class="pill accent">{data.content.actions.categories.length} categories</span>
            </div>
            <div class="s">
              Speculative &amp; Intuitive Attacks, Template Weapons, Close Combat, Berserk, Long Skills and group activations — how they bend the
              normal rules and how affected Troopers react.
            </div>
          </button>
        ) : (
          <div class="card tight small muted">
            Action Categories are not in this cached copy of the data.{' '}
            <button class="sm ghost" onClick={() => location.reload()}>Reload to update</button>
          </div>
        )}
        <div class="section-label">Quick Reference Charts</div>
        <div class="tiny muted" style="margin:-4px 2px 8px">From the rulebook's Quick Reference section (p. 191–195).</div>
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

  if (key === 'actions') {
    const actions = data.content.actions;
    if (!actions) {
      return (
        <div>
          <button class="ghost sm back-btn" onClick={() => navigate('#/charts')}>← Charts</button>
          <div class="card">
            <p style="margin:0 0 8px">
              Action Categories are not in this cached copy of the data. A service worker update may have just arrived — reload to fetch the new
              reference.
            </p>
            <button class="sm primary" onClick={() => location.reload()}>Reload app</button>
          </div>
        </div>
      );
    }
    const catId = path[2];
    if (!catId) return <ActionsHome data={data} />;
    const category = actions.categories.find((c) => c.id === catId);
    if (!category) {
      return (
        <div>
          <button class="ghost sm back-btn" onClick={() => navigate('#/charts/actions')}>← Action Categories</button>
          <div class="card">
            Action category not found. <button class="sm" onClick={() => navigate('#/charts/actions')}>All categories</button>
          </div>
        </div>
      );
    }
    return <ActionCategoryPage data={data} category={category} />;
  }

  if (key === 'skills') {
    const sk = data.content.skills;
    return (
      <div>
        <button class="ghost sm back-btn" onClick={() => navigate('#/charts')}>← Charts</button>
        <h1>{sk.title}</h1>
        <div class="row wrap small muted" style="gap:6px;margin-bottom:10px">
          <span>Quick Reference Charts</span>
          <PagePill page={sk.page} />
        </div>
        <button class="result feature" onClick={() => navigate('#/charts/actions')}>
          <div class="t">
            <span>Action Categories</span>
            <span class="pill accent">Long Skills &amp; special actions</span>
          </div>
          <div class="s">
            Long Skills use a whole Order. See how Speculative &amp; Intuitive Attacks, Template Weapons, Close Combat, Berserk and group
            activations change declaration and AROs.
          </div>
        </button>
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

  const chart = charts[key as Exclude<ChartKey, 'skills'>];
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
