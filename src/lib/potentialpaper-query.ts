import type { SearchNode } from './query';

/**
 * This site's search (`lib/query.ts`) as PotentialPaper's, for the visitors the split test sends there
 * (`lib/split.ts`). PotentialPaper has `title:`, `author:` and `venue:` too; a keyword or an area becomes a phrase
 * in its papers; `review:` a phrase looked for in its reviews (`in:reviews`, which scopes every word of the query,
 * so words are then also looked for in its papers, `in:paper`). What it has no field for (scores, status, outcome)
 * is dropped. Pure, so `proxy.ts` and the pages share it.
 */

/** A phrase or a field's value, quoted when it has to be, with no quote inside to break out of. */
function quoted(value: string): string {
  const v = value.replace(/"/g, ' ').replace(/\s+/g, ' ').trim();
  return /[\s():]/.test(v) ? `"${v}"` : v;
}

interface Scope {
  paper: boolean;
  reviews: boolean;
}

function serialize(node: SearchNode, scope: Scope, top: boolean): string | null {
  switch (node.kind) {
    case 'and': {
      const parts = node.items.map((n) => serialize(n, scope, false)).filter((p): p is string => !!p);
      if (parts.length === 0) return null;
      return parts.length === 1 || top ? parts.join(' ') : `(${parts.join(' ')})`;
    }
    case 'or': {
      const parts = node.items.map((n) => serialize(n, scope, false)).filter((p): p is string => !!p);
      // An OR with a side dropped would narrow nothing: `a OR <anything>` is not `a`. Drop it whole.
      if (parts.length < node.items.length || parts.length === 0) return null;
      return parts.length === 1 ? parts[0] : `(${parts.join(' OR ')})`;
    }
    case 'not': {
      const inner = serialize(node.item, scope, false);
      return inner ? `-${inner}` : null;
    }
    case 'text': {
      if (node.include.length + node.exclude.length === 0) return null;
      scope.paper = true;
      return [...node.include, ...node.exclude.map((e) => `-${e}`)].join(' ');
    }
    case 'match': {
      if (node.field === 'keyword' || node.field === 'area') {
        if (node.op !== '=') return null;
        scope.paper = true;
        return `"${node.value.replace(/"/g, ' ').trim()}"`;
      }
      return `${node.op === '!=' ? '-' : ''}${node.field}:${quoted(node.value)}`;
    }
    case 'review': {
      if (node.op !== '=') return null;
      scope.reviews = true;
      return `"${node.value.replace(/"/g, ' ').trim()}"`;
    }
    default:
      return null;
  }
}

/** The query for PotentialPaper's search, or null when nothing of it carries over. */
export function potentialPaperQuery(node: SearchNode | null): string | null {
  if (!node) return null;
  const scope: Scope = { paper: false, reviews: false };
  const q = serialize(node, scope, true);
  if (!q) return null;
  if (!scope.reviews) return q;
  return `${scope.paper ? 'in:paper ' : ''}in:reviews ${q}`;
}

/** The venues PotentialPaper lists, as it names them. */
const VENUES = ['ICLR 2027', 'NeurIPS 2026'] as const;

/**
 * A venue here as PotentialPaper names it (`?kind=iclr 2027` is ICLR 2027), `null` for every venue, or `undefined`
 * when PotentialPaper doesn't list it, so its visitors stay.
 */
export function potentialPaperVenue(kind: string | null): string | null | undefined {
  if (kind === null) return null;
  return VENUES.find((v) => v.toLowerCase() === kind.trim().toLowerCase());
}

/** This site's sorts as PotentialPaper's; one it has no match for is left to its default. */
export function potentialPaperSort(sort: string | null | undefined): string | null {
  switch (sort) {
    case 'relevance':
    case 'rating':
    case 'newest':
    case 'recommended':
      return sort;
    case 'popular':
      return 'activity';
    default:
      return null;
  }
}
