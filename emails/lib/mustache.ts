/**
 * The placeholder syntax the backend's template registry fills in: a small Mustache subset.
 *   {{name}}               a value (HTML-escaped when rendering HTML)
 *   {{#name}}…{{/name}}    a section: repeated for each item of a list, shown once if truthy
 *   {{^name}}…{{/name}}    an inverted section: shown when the value is missing, false or []
 * Names are flat (no dots). Inside a list, the item's fields win over the outer ones.
 * Money and times arrive already formatted by the backend (Rs 1,250 / 7:30 pm, Sri Lanka time).
 */
export type Ctx = { [k: string]: string | number | boolean | null | undefined | Ctx[] };

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

const TAG = /\{\{([#^/]?)\s*([a-zA-Z][a-zA-Z0-9_]*)\s*\}\}/g;

function lookup(stack: Ctx[], name: string) {
  for (let i = stack.length - 1; i >= 0; i--) if (name in stack[i]!) return stack[i]![name];
  return undefined;
}

/** Find the matching close tag for a section opened just before `from`. */
function findClose(tpl: string, name: string, from: number): { start: number; end: number } {
  let depth = 1;
  const re = new RegExp(TAG.source, 'g');
  re.lastIndex = from;
  for (let m = re.exec(tpl); m; m = re.exec(tpl)) {
    if (m[2] !== name) continue;
    if (m[1] === '#' || m[1] === '^') depth++;
    else if (m[1] === '/' && --depth === 0) return { start: m.index, end: m.index + m[0].length };
  }
  throw new Error(`Unclosed section {{#${name}}}`);
}

function renderWith(tpl: string, stack: Ctx[], html: boolean): string {
  let out = '';
  let i = 0;
  const re = new RegExp(TAG.source, 'g');
  for (let m = re.exec(tpl); m; m = re.exec(tpl)) {
    out += tpl.slice(i, m.index);
    const [whole, kind, name] = m as unknown as [string, string, string];
    if (kind === '/') throw new Error(`Unexpected {{/${name}}}`);
    if (kind === '') {
      const v = lookup(stack, name);
      const s = v === undefined || v === null || v === false ? '' : String(v);
      out += html ? esc(s) : s;
      i = m.index + whole.length;
      continue;
    }
    const close = findClose(tpl, name, m.index + whole.length);
    const inner = tpl.slice(m.index + whole.length, close.start);
    const v = lookup(stack, name);
    const empty = v === undefined || v === null || v === false || v === '' || (Array.isArray(v) && v.length === 0);
    if (kind === '^') out += empty ? renderWith(inner, stack, html) : '';
    else if (!empty) out += Array.isArray(v) ? v.map((item) => renderWith(inner, [...stack, item], html)).join('') : renderWith(inner, stack, html);
    i = close.end;
    re.lastIndex = close.end;
  }
  return out + tpl.slice(i);
}

export const fill = (tpl: string, data: Ctx, opts: { html?: boolean } = {}) => renderWith(tpl, [data], opts.html ?? false);

/** Every placeholder name a template uses, values and sections alike, sorted. */
export function placeholdersOf(tpl: string): string[] {
  const names = new Set<string>();
  for (const m of tpl.matchAll(TAG)) names.add(m[2]!);
  return [...names].sort();
}
