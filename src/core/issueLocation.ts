import type { Issue, IssueCode } from './issues.ts';

/**
 * Sorunun satırın LaTeX'indeki yeri: ad sorunlarında adın her geçtiği yer, yazım sorunlarında
 * eşi olmayan parantez, sondaki işleç (eksik terim), boş kutucuk ya da art arda iki işleç.
 * math.js'in "char N" konumu dönüştürülmüş metne ait olduğundan kullanılmaz; konum doğrudan
 * LaTeX üzerinde, belirteçlerle bulunur. Bulunamazsa null (işaret gösterilmez).
 */
export type IssueSpot = { kind: 'spans'; spans: [number, number][] } | { kind: 'gap'; at: number };

/** Ayrıntısı bir ad (ya da virgülle adlar) olan sorunlar. */
const NAME_CODES: ReadonlySet<IssueCode> = new Set([
  'undefined-symbol',
  'unknown-function',
  'reserved-name',
  'duplicate-name',
  'arity',
  'unexpected-variable',
  'not-a-field',
  'cycle',
]);
const SYNTAX_CODES: ReadonlySet<IssueCode> = new Set(['syntax', 'multiple-equals']);

interface Token {
  /** Harf, rakam, işleç ya da komutun adı (\alpha → "alpha", \operatorname{dh} → "dh") */
  text: string;
  kind: 'letter' | 'word' | 'command' | 'open' | 'close' | 'op' | 'group' | 'other';
  start: number;
  end: number;
}

const WORD_COMMANDS = new Set(['operatorname', 'mathrm', 'text', 'mathit']);
const OPERATOR_COMMANDS = new Set(['cdot', 'times', 'div', 'pm']);
const OPS = new Set(['+', '-', '*', '/', '^', '=', ',', '_']);

/** Eşi aranacak açılış/kapanış (\left, \right önekleri belirtece katılır). */
const OPEN = new Set(['(', '[', '\\{', '\\langle']);
const CLOSE = new Set([')', ']', '\\}', '\\rangle']);

function readGroup(s: string, i: number): number {
  // s[i] === '{' → eşleşen '}'den sonraki konum
  let depth = 0;
  for (let j = i; j < s.length; j++) {
    if (s[j] === '\\') j++;
    else if (s[j] === '{') depth++;
    else if (s[j] === '}' && --depth === 0) return j + 1;
  }
  return s.length;
}

export function tokenize(latex: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < latex.length) {
    const c = latex[i]!;
    const start = i;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === '\\') {
      const m = /^\\([A-Za-z]+|.)/.exec(latex.slice(i))!;
      let name = m[1]!;
      i += m[0].length;
      if (name === 'left' || name === 'right') {
        while (latex[i] === ' ') i++;
        const d = /^(\\[A-Za-z]+|\\.|.)/.exec(latex.slice(i))?.[0] ?? '';
        i += d.length;
        const kind = name === 'left' ? 'open' : 'close';
        out.push({ text: d, kind, start, end: i });
        continue;
      }
      if (WORD_COMMANDS.has(name) && latex[i] === '{') {
        const end = readGroup(latex, i);
        name = latex.slice(i + 1, end - 1);
        i = end;
        out.push({ text: name, kind: 'word', start, end: i });
        continue;
      }
      if (name === 'placeholder') {
        i = latex[i] === '{' ? readGroup(latex, i) : i;
        out.push({ text: '', kind: 'group', start, end: i });
        continue;
      }
      const text = `\\${name}`;
      const kind = OPEN.has(text)
        ? 'open'
        : CLOSE.has(text)
          ? 'close'
          : OPERATOR_COMMANDS.has(name)
            ? 'op'
            : 'command';
      out.push({ text: kind === 'command' ? name : text, kind, start, end: i });
      continue;
    }
    i++;
    if (c === '{') {
      // Boş grup ({} ya da { }) boş kutucuktur; diğerleri içerik olarak okunur
      if (/^\s*\}/.test(latex.slice(i))) {
        i = latex.indexOf('}', i) + 1;
        out.push({ text: '{', kind: 'group', start, end: i });
      }
      continue;
    }
    if (c === '}') continue;
    const kind = /[A-Za-z]/.test(c)
      ? 'letter'
      : OPEN.has(c)
        ? 'open'
        : CLOSE.has(c)
          ? 'close'
          : OPS.has(c)
            ? 'op'
            : 'other';
    out.push({ text: c, kind, start, end: i });
  }
  return out;
}

/** Adın (T_1, alpha, dh) belirteç dizisindeki yerleri. */
function nameSpans(latex: string, tokens: Token[], name: string): [number, number][] {
  const [base, sub] = name.split('_', 2) as [string, string | undefined];
  const spans: [number, number][] = [];
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i]!;
    let j: number;
    if ((t.kind === 'word' || t.kind === 'command') && t.text === base) j = i + 1;
    else if (t.kind === 'letter' && base.length > 0) {
      // Tek tek harfler: dh → d h (önce ve sonra harf yoksa; tek harfli adda sonra gelebilir)
      const letters = tokens.slice(i, i + base.length);
      if (letters.map((x) => (x.kind === 'letter' ? x.text : '\0')).join('') !== base) continue;
      const before = tokens[i - 1];
      const after = tokens[i + base.length];
      if (base.length > 1 && (before?.kind === 'letter' || after?.kind === 'letter')) continue;
      j = i + base.length;
    } else continue;
    // Alt simge: _1, _{12}
    const next = tokens[j];
    if (next?.text === '_') {
      const subText = latex.slice(next.end).match(/^\s*(\{([^{}]*)\}|\\?[A-Za-z0-9])/);
      const value = subText?.[2] ?? subText?.[1]?.replace(/^\\/, '');
      if (sub === undefined || value?.replace(/\s/g, '') !== sub) continue;
      spans.push([t.start, next.end + subText![0].length]);
    } else if (sub === undefined) {
      spans.push([t.start, tokens[j - 1]!.end]);
    }
  }
  return spans;
}

function syntaxSpot(tokens: Token[]): IssueSpot | null {
  // Eşi olmayan parantez: fazla kapanış ya da kapanmamış ilk açılış
  const stack: Token[] = [];
  for (const t of tokens) {
    if (t.kind === 'open') stack.push(t);
    else if (t.kind === 'close') {
      if (!stack.length) return { kind: 'spans', spans: [[t.start, t.end]] };
      stack.pop();
    }
  }
  const empty = tokens.find((t) => t.kind === 'group');
  // Kutucuk boş grubun içine: \frac{x}{□} (dışında \frac onu payda diye yutar)
  if (empty) return { kind: 'gap', at: empty.text === '{' ? empty.start + 1 : empty.start };
  if (stack.length) return { kind: 'spans', spans: [[stack[0]!.start, stack[0]!.end]] };
  const isOp = (t: Token | undefined) => t?.kind === 'op';
  const last = tokens[tokens.length - 1];
  if (isOp(last) && last!.text !== '-') return { kind: 'gap', at: last!.end };
  if (last?.text === '-') return { kind: 'gap', at: last.end };
  const first = tokens[0];
  if (first && isOp(first) && first.text !== '-' && first.text !== '+')
    return { kind: 'spans', spans: [[first.start, first.end]] };
  for (let i = 1; i < tokens.length; i++) {
    const [a, b] = [tokens[i - 1]!, tokens[i]!];
    // İkinci işleç yalnızca önek olabilecekse (−, +) sorun değil: x^-1, a=-2
    if (isOp(a) && isOp(b) && b.text !== '-' && b.text !== '+')
      return { kind: 'spans', spans: [[b.start, b.end]] };
    if (a.kind === 'open' && isOp(b) && b.text !== '-' && b.text !== '+')
      return { kind: 'spans', spans: [[b.start, b.end]] };
    if (isOp(a) && b.kind === 'close') return { kind: 'gap', at: a.end };
  }
  return null;
}

export function locateIssue(latex: string, issue: Issue): IssueSpot | null {
  const tokens = tokenize(latex);
  if (NAME_CODES.has(issue.code) && issue.detail) {
    const spans = issue.detail
      .split(',')
      .map((n) => n.trim())
      .filter(Boolean)
      .flatMap((n) => nameSpans(latex, tokens, n))
      .sort((a, b) => a[0] - b[0]);
    return spans.length ? { kind: 'spans', spans } : null;
  }
  if (issue.code === 'multiple-equals') {
    const eq = tokens.filter((t) => t.text === '=');
    return eq.length > 1
      ? { kind: 'spans', spans: eq.slice(1).map((t) => [t.start, t.end]) }
      : null;
  }
  if (SYNTAX_CODES.has(issue.code)) return syntaxSpot(tokens);
  return null;
}

/**
 * İşaretli LaTeX (önizleme için): yerler \class{issue-mark}{…} içine, boşluk yerine
 * \class{issue-gap}{\square}. \left/\right önekleri kaldırılır ki işaretli parantez tek başına
 * sarılabilsin (önizleme ayrıştırılabilir kalsın).
 */
export function markLatex(latex: string, spot: IssueSpot): string {
  const strip = (s: string) => s.replace(/\\(?:left|right)(?![A-Za-z])\s*/g, '');
  const pieces: string[] = [];
  let at = 0;
  if (spot.kind === 'gap') {
    return `${strip(latex.slice(0, spot.at))}\\class{issue-gap}{\\square}${strip(latex.slice(spot.at))}`;
  }
  for (const [a, b] of spot.spans) {
    if (a < at) continue;
    pieces.push(strip(latex.slice(at, a)), `\\class{issue-mark}{${strip(latex.slice(a, b))}}`);
    at = b;
  }
  pieces.push(strip(latex.slice(at)));
  return pieces.join('');
}
