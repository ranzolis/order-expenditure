import type { Content, Data, RuleSection, Weapon } from './types';

let cache: Promise<Data> | null = null;

async function getJson<T>(name: string): Promise<T> {
  const url = `${import.meta.env.BASE_URL}data/${name}`;
  const res = await fetch(url, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`Failed to load ${name} (${res.status})`);
  return (await res.json()) as T;
}

export function loadData(): Promise<Data> {
  if (!cache) {
    cache = Promise.all([
      getJson<Content>('content.json'),
      getJson<{ sections: RuleSection[] }>('rules.json'),
      getJson<{ weapons: Weapon[] }>('tables.json'),
    ]).then(([content, rules, tables]) => ({
      content,
      rules: rules.sections,
      weapons: tables.weapons,
    }));
  }
  return cache;
}

// ---------- tiny helpers used across screens ------------------------------

export function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

/** All text of a section, for searching and snippets. */
export function sectionText(s: RuleSection): string {
  return s.blocks.map((b) => (b.k === 'callout' ? `${b.label}: ${b.text}` : b.text)).join(' ');
}

/** First rule section printed on a given page. */
export function sectionForPage(rules: RuleSection[], page: number): RuleSection | undefined {
  let best: RuleSection | undefined;
  for (const r of rules) {
    if (r.page === page && r.blocks.length > 0) {
      if (!best || r.level > best.level) best = r;
    }
  }
  return best ?? rules.find((r) => r.page === page);
}
