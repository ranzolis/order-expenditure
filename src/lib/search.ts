import { norm, sectionText } from './data';
import type { Data } from './types';

export type ResultKind = 'rule' | 'state' | 'weapon' | 'chart' | 'gotcha';

export interface SearchResult {
  kind: ResultKind;
  id: string;
  title: string;
  sub: string;
  page: number;
  score: number;
  snippet: string;
  /** optional target screen hint */
  target?: string;
}

interface Entry {
  kind: ResultKind;
  id: string;
  title: string;
  sub: string;
  page: number;
  titleN: string;
  bodyN: string;
  body: string;
  target?: string;
}

let entries: Entry[] | null = null;

export function buildIndex(data: Data): Entry[] {
  if (entries) return entries;
  const out: Entry[] = [];
  for (const s of data.rules) {
    if (s.blocks.length === 0) continue;
    const body = sectionText(s);
    out.push({
      kind: 'rule',
      id: s.id,
      title: s.title,
      sub: s.module,
      page: s.page,
      titleN: norm(s.title),
      bodyN: norm(body),
      body,
    });
  }
  for (const st of data.content.states) {
    out.push({
      kind: 'state',
      id: st.id,
      title: `${st.name} State`,
      sub: `${st.kind} · ${st.short}`,
      page: st.page,
      titleN: norm(st.name + ' state ' + st.kind),
      bodyN: norm(st.short),
      body: st.short,
      target: `state:${st.id}`,
    });
  }
  for (const g of data.content.gotchas) {
    out.push({
      kind: 'gotcha',
      id: g.id,
      title: g.title,
      sub: 'Common mistake',
      page: g.page,
      titleN: norm(g.title),
      bodyN: norm(g.text),
      body: g.text,
      target: 'gotchas',
    });
  }
  for (const w of data.weapons) {
    const txt = `${w.category} ${w.ammo} ${w.traits} ${w.sr}`;
    out.push({
      kind: 'weapon',
      id: `${w.category}|${w.name}`,
      title: w.name,
      sub: `${w.category} · PS ${w.ps || '—'} · B ${w.b || '—'} · ${w.ammo || '—'}`,
      page: w.page,
      titleN: norm(w.name),
      bodyN: norm(txt),
      body: txt,
      target: `weapon:${w.name}`,
    });
  }
  const charts = data.content.charts;
  for (const key of Object.keys(charts) as (keyof typeof charts)[]) {
    const c = charts[key];
    out.push({
      kind: 'chart',
      id: key,
      title: c.title,
      sub: 'Chart',
      page: c.page,
      titleN: norm(c.title),
      bodyN: norm(c.rows.map((r) => r.join(' ')).join(' ')),
      body: c.rows.map((r) => r.join(' · ')).join('  |  '),
      target: `chart:${key}`,
    });
  }
  entries = out;
  return out;
}

function makeSnippet(body: string, token: string): string {
  const idx = body.toLowerCase().indexOf(token);
  if (idx < 0) return body.slice(0, 140) + (body.length > 140 ? '…' : '');
  const start = Math.max(0, idx - 55);
  const end = Math.min(body.length, idx + token.length + 100);
  return (start > 0 ? '…' : '') + body.slice(start, end).trim() + (end < body.length ? '…' : '');
}

export function search(data: Data, query: string, limit = 60): SearchResult[] {
  const idx = buildIndex(data);
  const tokens = norm(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return [];
  const results: SearchResult[] = [];
  for (const e of idx) {
    let score = 0;
    let ok = true;
    let bestTok = tokens[0];
    for (const t of tokens) {
      const inTitle = e.titleN.includes(t);
      const inBody = e.bodyN.includes(t);
      if (!inTitle && !inBody) {
        ok = false;
        break;
      }
      if (inTitle) {
        score += 12;
        if (e.titleN.startsWith(t) || e.titleN.includes(' ' + t)) score += 6;
        if (e.titleN === tokens.join(' ')) score += 25;
      }
      if (inBody) {
        score += 3;
        if (inBody) bestTok = t;
      }
    }
    if (!ok) continue;
    if (e.kind === 'rule') score += 2;
    if (e.kind === 'state' || e.kind === 'gotcha') score += 1;
    results.push({
      kind: e.kind,
      id: e.id,
      title: e.title,
      sub: e.sub,
      page: e.page,
      score,
      snippet: e.kind === 'rule' ? makeSnippet(e.body, bestTok) : e.body,
      target: e.target,
    });
  }
  results.sort((a, b) => b.score - a.score || a.page - b.page);
  return results.slice(0, limit);
}

export type { Entry };
