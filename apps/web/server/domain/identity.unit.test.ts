import { describe, expect, it } from 'vitest';
import { CROCKFORD, EROS_ID_PATTERN, ageOn, generateErosId, isAdult, toIsoDate, todayInIndia } from './identity';

describe('ErosIQ ID', () => {
  it('is ER- plus five Crockford base-32 characters, matching the database CHECK', () => {
    for (let i = 0; i < 500; i++) expect(generateErosId()).toMatch(EROS_ID_PATTERN);
    expect(CROCKFORD).toHaveLength(32);
    expect(CROCKFORD).not.toMatch(/[ILOU]/);
  });
  it('uses the random source for every character', () => {
    expect(generateErosId(() => 0)).toBe('ER-00000');
    expect(generateErosId(() => 31)).toBe('ER-ZZZZZ');
  });
});

describe('18+ gate (judged on the calendar date in India, D-043)', () => {
  it('counts whole years', () => {
    expect(ageOn('2008-10-18', '2026-10-17')).toBe(17);
    expect(ageOn('2008-10-18', '2026-10-18')).toBe(18);
    expect(ageOn('2008-10-19', '2026-10-18')).toBe(17);
  });
  it('treats a 29 February birthday as reached on 1 March in non-leap years', () => {
    expect(ageOn('2008-02-29', '2026-02-28')).toBe(17);
    expect(ageOn('2008-02-29', '2026-03-01')).toBe(18);
  });
  it('uses India’s date, not UTC, at the day boundary', () => {
    // 20:00 UTC on 17 Oct is 01:30 IST on 18 Oct.
    const late = new Date('2026-10-17T20:00:00Z');
    expect(todayInIndia(late)).toBe('2026-10-18');
    expect(isAdult('2008-10-18', late)).toBe(true);
    expect(isAdult('2008-10-18', new Date('2026-10-17T18:00:00Z'))).toBe(false); // 23:30 IST on 17 Oct
  });
});

describe('date of birth parsing', () => {
  it('accepts real dates and rejects impossible ones', () => {
    expect(toIsoDate(1, 4, 1995)).toBe('1995-04-01');
    expect(toIsoDate(29, 2, 2000)).toBe('2000-02-29');
    expect(toIsoDate(29, 2, 2001)).toBeNull();
    expect(toIsoDate(31, 4, 1995)).toBeNull();
    expect(toIsoDate(0, 1, 1995)).toBeNull();
  });
});
