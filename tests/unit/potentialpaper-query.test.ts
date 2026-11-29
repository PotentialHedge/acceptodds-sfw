import { describe, expect, it } from 'vitest';
import { parseSearch } from '@/lib/query';
import { potentialPaperQuery, potentialPaperSort, potentialPaperVenue } from '@/lib/potentialpaper-query';

const pp = (q: string) => potentialPaperQuery(parseSearch(q).node);

describe('potentialPaperQuery', () => {
  it('keeps plain words and the fields PotentialPaper has', () => {
    expect(pp('diffusion models')).toBe('diffusion models');
    expect(pp('title:benchmark author:"de freitas"')).toBe('title:benchmark author:"de freitas"');
  });
  it('makes keywords and areas phrases, and drops scores', () => {
    expect(pp('keyword:"agentic ai" rating>=3')).toBe('"agentic ai"');
    expect(pp('area:robotics rating>=3')).toBe('"robotics"');
    expect(pp('diffusion rating>=3')).toBe('diffusion');
    expect(pp('rating>=3')).toBeNull();
  });
  it('looks for review phrases in its reviews', () => {
    expect(pp('review:"data leakage"')).toBe('in:reviews "data leakage"');
    expect(pp('diffusion review:"data leakage"')).toBe('in:paper in:reviews diffusion "data leakage"');
  });
  it('keeps OR and negation, and drops an OR with a side it cannot say', () => {
    expect(pp('title:a OR title:b')).toBe('(title:a OR title:b)');
    expect(pp('diffusion -title:survey')).toBe('diffusion -title:survey');
    expect(pp('diffusion (title:a OR rating>3)')).toBe('diffusion');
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
  it('maps most read to activity and drops what it lacks', () => {
    expect(potentialPaperSort('popular')).toBe('activity');
    expect(potentialPaperSort('rating')).toBe('rating');
    expect(potentialPaperSort('accept')).toBeNull();
  });
});
