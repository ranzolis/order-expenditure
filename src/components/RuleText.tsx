import type { ComponentChildren } from 'preact';
import { navigate } from '../lib/router';

const PAGE_RE = /(\b(?:see\s+|on\s+)?page\s+)(\d{1,3})/gi;

/** Turn "…see page 39…" mentions into links to the matching rulebook page. */
export function linkify(text: string): ComponentChildren[] {
  const out: ComponentChildren[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  PAGE_RE.lastIndex = 0;
  let key = 0;
  while ((m = PAGE_RE.exec(text)) !== null) {
    if (m.index > last) out.push(text.slice(last, m.index));
    const page = Number(m[2]);
    out.push(
      <button
        key={`p${key++}`}
        class="reflink"
        onClick={(e) => {
          e.stopPropagation();
          navigate(`#/ref/page/${page}`);
        }}
      >
        {m[1]}
        {page}
      </button>,
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export function PagePill({ page, label }: { page: number; label?: string }) {
  return (
    <button class="pill page" onClick={() => navigate(`#/ref/page/${page}`)} title="Open rulebook page reference">
      {label ?? `p. ${page}`}
    </button>
  );
}

const BULLET_RE = /^(»|►|•|▪|◦|◆|- |\d+\.\s)/;

/** Render a run of text, splitting newline-separated bullet items into list items. */
export function TextBlock({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim());
  const hasBullets = lines.some((l) => BULLET_RE.test(l.trim()));
  if (!hasBullets) return <p>{linkify(text)}</p>;
  const items: string[] = [];
  for (const raw of lines) {
    const l = raw.trim();
    if (BULLET_RE.test(l)) items.push(l);
    else if (items.length > 0) items[items.length - 1] += ' ' + l;
    else items.push(l);
  }
  // if the first line is plain prose followed by bullets, show it as a paragraph
  const intro = items.length > 0 && !BULLET_RE.test(items[0]) ? items.shift() : null;
  return (
    <>
      {intro && <p>{linkify(intro)}</p>}
      <ul class="ul">
        {items.map((it, i) => (
          <li key={i}>{linkify(it.replace(/^(»|►|•|▪|◦|◆|- )\s*/, ''))}</li>
        ))}
      </ul>
    </>
  );
}
