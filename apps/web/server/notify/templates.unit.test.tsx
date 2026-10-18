import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

describe('email templates (React Email)', () => {
  it('renders the sign-in code and a status email with only a neutral line and a link', async () => {
    const { OtpEmail, StatusEmail, renderEmail } = await import('./templates');
    const otp = await renderEmail(<OtpEmail otp="123456" />);
    expect(otp.html).toContain('123456');
    expect(otp.text).toContain('123456');
    const st = await renderEmail(<StatusEmail line="Your shared Compatibility Map is ready to view." link="http://localhost:3000/c/x" />);
    expect(st.html).toContain('href="http://localhost:3000/c/x"');
    expect(st.text).toContain('Compatibility Map is ready');
    expect(st.text).not.toMatch(/\d\s?%/);
  });
});
