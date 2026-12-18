import type { Block, Data, RuleSection } from './types';

export interface ActionRule {
  section: RuleSection;
  /** Index of the first block to show (a sub-heading inside Hacking Programs, for example). */
  startBlock: number;
}

function normTitle(s: string): string {
  return s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function closestByPage<T extends { page: number }>(items: T[], page?: number): T {
  if (page == null) return items[0];
  return [...items].sort((a, b) => Math.abs(a.page - page) - Math.abs(b.page - page))[0];
}

/**
 * Find the rulebook section that describes a Skill / ARO / Equipment action.
 * Matches an exact section title first, then a heading inside a multi-program
 * section (Hacking Programs, Disco Baller, …). Returns null when there is no
 * matching text so callers can fall back to the printed page.
 */
export function findActionRule(data: Data, name: string, page?: number): ActionRule | null {
  const target = normTitle(name);
  if (!target) return null;
  const sections = data.rules.filter((s) => s.blocks.length > 0);

  const titled = sections.filter((s) => normTitle(s.title) === target);
  if (titled.length > 0) {
    return { section: closestByPage(titled, page), startBlock: 0 };
  }

  const headed: ActionRule[] = [];
  for (const section of sections) {
    const idx = section.blocks.findIndex((b) => b.k === 'sub' && normTitle(b.text) === target);
    if (idx >= 0) headed.push({ section, startBlock: idx });
  }
  if (headed.length > 0) {
    headed.sort((a, b) => {
      const da = page == null ? 0 : Math.abs(a.section.page - page);
      const db = page == null ? 0 : Math.abs(b.section.page - page);
      return da - db;
    });
    return headed[0];
  }
  return null;
}

export function ruleTarget(rule: ActionRule | null, page: number): string {
  return rule ? `#/ref/section/${rule.section.id}` : `#/ref/page/${page}`;
}

/**
 * A short readable excerpt of the matched rule: stops at the next program
 * heading and keeps the panel compact ("Read more" shows only a taste of it).
 */
export function excerptBlocks(
  section: RuleSection,
  startBlock: number,
  maxBlocks = 10,
  maxChars = 680,
): Block[] {
  const out: Block[] = [];
  let chars = 0;
  for (let i = startBlock; i < section.blocks.length; i++) {
    const b = section.blocks[i];
    // A program/skill heading in a combined section is followed by its type
    // line. Ignore a duplicated heading that matches the section title itself.
    const isOtherHeading =
      b.k === 'sub' &&
      section.blocks[i + 1]?.k === 'sub' &&
      normTitle(b.text) !== normTitle(section.title);
    if (i > startBlock && isOtherHeading) break;
    if (out.length >= maxBlocks || chars >= maxChars) break;
    const full = b.k === 'callout' ? `${b.label}: ${b.text}` : b.text;
    if (out.length > 0 && chars + full.length > maxChars) {
      const room = maxChars - chars;
      if (room < 60) break;
      out.push({ ...b, text: full.slice(0, room).trimEnd() + '…' } as Block);
      break;
    }
    out.push(b);
    chars += full.length;
  }
  return out;
}
