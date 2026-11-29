import { describe, expect, it } from 'vitest';
import { parseSearch } from '@/lib/query';
import { potentialPaperQuery, potentialPaperSort, potentialPaperVenue } from '@/lib/potentialpaper-query';

const pp = (q: string) => potentialPaperQuery(parseSearch(q).node);

describe('potentialPaperQuery', () => {
  it('keeps plain words and the fields PotentialPaper has', () => {
    expect(pp('diffusion models')).toBe('diffusion models');
    expect(pp('title:benchmark author:"de freitas"')).toBe('title:benchmark author:"de freitas"');
  });
  it('makes keywords and areas phrases, and keeps review scores', () => {
    expect(pp('keyword:"agentic ai" rating>=3')).toBe('"agentic ai" rating>=3');
    expect(pp('area:robotics presentation>=3')).toBe('"robotics" presentation>=3');
    expect(pp('diffusion soundness>2.5')).toBe('diffusion soundness>2.5');
  });
  it('keeps outcomes, and drops what only markets had', () => {
    expect(pp('outcome:withdrawn')).toBe('outcome:withdrawn');
    expect(pp('diffusion -outcome:desk_rejected')).toBe('diffusion -outcome:desk_rejected');
    expect(pp('diffusion status:settled volume>100')).toBe('diffusion');
    expect(pp('status:open')).toBeNull();
  });
  it('looks for review phrases in its reviews', () => {
    expect(pp('review:"data leakage"')).toBe('in:reviews "data leakage"');
    expect(pp('diffusion review:"data leakage"')).toBe('in:paper in:reviews diffusion "data leakage"');
  });
  it('keeps OR and negation, and drops an OR with a side it cannot say', () => {
    expect(pp('title:a OR title:b')).toBe('(title:a OR title:b)');
    expect(pp('diffusion -title:survey')).toBe('diffusion -title:survey');
    expect(pp('diffusion (title:a OR trades>3)')).toBe('diffusion');
  });
  it('cannot be broken out of by a quote', () => {
    expect(pp('review:"a \\" b"')).not.toMatch(/""/);
  });
});

describe('potentialPaperVenue', () => {
  it('names a venue as PotentialPaper does, whatever its case', () => {
    expect(potentialPaperVenue('iclr 2027')).toBe('ICLR 2027');
    expect(potentialPaperVenue('NeurIPS 2026')).toBe('NeurIPS 2026');
    expect(potentialPaperVenue(null)).toBeNull();
    expect(potentialPaperVenue('OpenAI Math')).toBeUndefined();
  });
});

describe('potentialPaperSort', () => {
  it('keeps most read and drops what it lacks', () => {
    expect(potentialPaperSort('popular')).toBe('popular');
    expect(potentialPaperSort('rating')).toBe('rating');
    expect(potentialPaperSort('accept')).toBeNull();
  });
});
