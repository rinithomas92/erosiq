import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

describe('safety notice trigger', () => {
  it('fires only for named safety answers, from the person’s own answers', async () => {
    const { safetyNoticeApplies } = await import('./couple-report');
    expect(safetyNoticeApplies([])).toBe(false);
    expect(safetyNoticeApplies([{ itemId: '13.1', value: ['repeated-lying'] }])).toBe(false);
    expect(safetyNoticeApplies([{ itemId: '13.1', value: ['repeated-lying', 'physical-violence'] }])).toBe(true);
    expect(safetyNoticeApplies([{ itemId: '5.13', value: 'doesnt-matter-to-me' }])).toBe(false);
    expect(safetyNoticeApplies([{ itemId: '5.13', value: 'non-negotiable' }])).toBe(true);
    expect(safetyNoticeApplies([{ itemId: '14.1', value: 'physical-violence' }])).toBe(false);
  });
});
