import { getLanguage } from './languages.js';
import type { Language } from './languages.js';

export type TokenType = 'keyword' | 'type' | 'string' | 'comment' | 'number' | 'ident' | 'op' | 'space';
export interface Token { type: TokenType; text: string }

/** Lossless tokenizer: concatenating token texts always reproduces the input. */
export function tokenize(lang: Language | string, code: string): Token[] {
  const l = typeof lang === 'string' ? getLanguage(lang) : lang; if (!l) throw new Error('unknown language ' + lang);
  const fold = (s: string) => (l.caseInsensitive ? s.toLowerCase() : s);
  const kw = new Set(l.keywords.map(fold)), ty = new Set((l.types ?? []).map(fold));
  const out: Token[] = []; let i = 0;
  const startsWith = (s: string) => (l.caseInsensitive ? code.slice(i, i + s.length).toLowerCase() === s.toLowerCase() : code.startsWith(s, i));
  const push = (type: TokenType, text: string) => { out.push({ type, text }); i += text.length; };
  while (i < code.length) {
    const c = code[i]!;
    const bc = l.block?.find(([a]) => startsWith(a));
    if (bc) { const end = code.indexOf(bc[1], i + bc[0].length); push('comment', code.slice(i, end < 0 ? code.length : end + bc[1].length)); continue; }
    if (l.line?.some(m => startsWith(m))) { const end = code.indexOf('\n', i); push('comment', code.slice(i, end < 0 ? code.length : end)); continue; }
    if (l.quotes.includes(c)) {
      let j = i + 1; while (j < code.length && code[j] !== c && code[j] !== '\n') j += code[j] === '\\' ? 2 : 1;
      push('string', code.slice(i, Math.min(code.length, code[j] === c ? j + 1 : j))); continue;
    }
    if (/\s/.test(c)) { const m = /^\s+/.exec(code.slice(i))![0]; push('space', m); continue; }
    if (/[0-9]/.test(c)) { push('number', /^(0x[0-9a-fA-F]+|\d+(\.\d+)?([eE][+-]?\d+)?)/.exec(code.slice(i))![0]); continue; }
    if (/[A-Za-z_@#$]/.test(c)) {
      const w = /^[@#$]?[A-Za-z_][A-Za-z0-9_-]*/.exec(code.slice(i))?.[0] ?? c; const f = fold(w);
      push(kw.has(f) ? 'keyword' : ty.has(f) ? 'type' : 'ident', w); continue;
    }
    push('op', c);
  }
  return out;
}
/** HTML for the in-game terminal; the text is escaped so code can never inject markup. */
export function highlightHtml(lang: Language | string, code: string): string {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return tokenize(lang, code).map(t => (t.type === 'space' || t.type === 'op' ? esc(t.text) : `<span class="tok-${t.type}">${esc(t.text)}</span>`)).join('');
}
/** Completion: keywords, types and snippets whose names start with the typed prefix, plus identifiers already in the file. */
export function complete(lang: Language | string, code: string, prefix: string, limit = 8): { label: string; kind: 'keyword' | 'type' | 'snippet' | 'local'; insert: string }[] {
  const l = typeof lang === 'string' ? getLanguage(lang) : lang; if (!l || !prefix) return [];
  const p = l.caseInsensitive ? prefix.toLowerCase() : prefix; const has = (s: string) => (l.caseInsensitive ? s.toLowerCase() : s).startsWith(p);
  const out: { label: string; kind: 'keyword' | 'type' | 'snippet' | 'local'; insert: string }[] = [];
  for (const [k, body] of Object.entries(l.snippets ?? {})) if (has(k)) out.push({ label: k, kind: 'snippet', insert: body });
  for (const k of l.keywords) if (has(k)) out.push({ label: k, kind: 'keyword', insert: k });
  for (const k of l.types ?? []) if (has(k)) out.push({ label: k, kind: 'type', insert: k });
  const seen = new Set(out.map(o => o.label));
  for (const t of tokenize(l, code)) if (t.type === 'ident' && t.text !== prefix && has(t.text) && !seen.has(t.text)) { seen.add(t.text); out.push({ label: t.text, kind: 'local', insert: t.text }); }
  return out.slice(0, limit);
}
