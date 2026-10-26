// The two PDF routes: who gets a file, who gets a 404 (never a 403), who is asked to pay. The loaders, the flag
// and the renderer are replaced, so this checks the access rules and headers only.
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

const state = { user: true as boolean, flag: true, access: 'open' as 'none' | 'locked' | 'open', couple: true, priv: true };
vi.mock('@/server/auth/session', () => ({ getCurrentUser: async () => (state.user ? { id: 'u1' } : null) }));
vi.mock('@/server/flags', () => ({ coupleReportV2: () => state.flag }));
vi.mock('@/server/loaders/couple-report', () => ({
  coupleReportAccess: async () => state.access,
  loadCoupleReport: async () => (state.couple ? { payload: { names: { A: 'Alex', B: 'Jamie' } }, generatedAt: new Date('2026-10-26T00:00:00Z') } : null),
  loadPrivateReport: async () => (state.priv ? { payload: { viewer: 'A' } } : null),
}));
vi.mock('@/server/loaders/report', () => ({ getMyReport: async () => null }));
vi.mock('@/server/pdf/report-pdf', () => ({ ReportPdf: () => null }));
vi.mock('@/server/pdf/render', async () => ({
  attachment: (n: string) => `attachment; filename="${n}.pdf"`,
  coupleReportPdf: async () => ({ bytes: new Uint8Array([37, 80, 68, 70]), name: 'ErosIQ-Alex-and-Jamie-ABCD1234' }),
  privateReportPdf: async () => ({ bytes: new Uint8Array([37, 80, 68, 70]), name: 'ErosIQ-Alex-private-ABCD1234' }),
}));

const ID = '00000000-0000-4000-8000-000000000001';
const ctx = (id = ID) => ({ params: Promise.resolve({ sessionId: id }) });

beforeEach(() => Object.assign(state, { user: true, flag: true, access: 'open', couple: true, priv: true }));

describe('GET /api/reports/[sessionId]/pdf (Together)', () => {
  it('serves the file with a private, no-store, named download', async () => {
    const { GET } = await import('../../app/api/reports/[sessionId]/pdf/route');
    const r = await GET(new Request('http://x'), ctx());
    expect(r.status).toBe(200);
    expect(r.headers.get('content-type')).toBe('application/pdf');
    expect(r.headers.get('cache-control')).toBe('private, no-store');
    expect(r.headers.get('content-disposition')).toContain('ErosIQ-Alex-and-Jamie-ABCD1234.pdf');
  });
  it('404 for a stranger or a bad id, 402 when unpaid, 401 when signed out', async () => {
    const { GET } = await import('../../app/api/reports/[sessionId]/pdf/route');
    state.access = 'none';
    expect((await GET(new Request('http://x'), ctx())).status).toBe(404);
    state.access = 'locked';
    expect((await GET(new Request('http://x'), ctx())).status).toBe(402);
    state.access = 'open';
    expect((await GET(new Request('http://x'), ctx('not-a-uuid'))).status).toBe(404);
    state.user = false;
    expect((await GET(new Request('http://x'), ctx())).status).toBe(401);
  });
});

describe('GET /api/reports/[sessionId]/pdf/private (owner only)', () => {
  it('serves the owner their own pages', async () => {
    const { GET } = await import('../../app/api/reports/[sessionId]/pdf/private/route');
    const r = await GET(new Request('http://x'), ctx());
    expect(r.status).toBe(200);
    expect(r.headers.get('content-disposition')).toContain('ErosIQ-Alex-private-ABCD1234.pdf');
    expect(r.headers.get('cache-control')).toBe('private, no-store');
  });
  it('404 for anyone else (no private row), for a stranger, with the flag off, or a bad id', async () => {
    const { GET } = await import('../../app/api/reports/[sessionId]/pdf/private/route');
    state.priv = false;
    expect((await GET(new Request('http://x'), ctx())).status).toBe(404);
    state.priv = true;
    state.access = 'none';
    expect((await GET(new Request('http://x'), ctx())).status).toBe(404);
    state.access = 'locked';
    expect((await GET(new Request('http://x'), ctx())).status).toBe(402);
    state.access = 'open';
    state.flag = false;
    expect((await GET(new Request('http://x'), ctx())).status).toBe(404);
    state.flag = true;
    expect((await GET(new Request('http://x'), ctx('nope'))).status).toBe(404);
    state.user = false;
    expect((await GET(new Request('http://x'), ctx())).status).toBe(401);
  });
});
