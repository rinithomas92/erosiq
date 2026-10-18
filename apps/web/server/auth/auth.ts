import 'server-only';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP } from 'better-auth/plugins';
import { after } from 'next/server';
import { authAdapter } from '@/server/db/auth-adapter';
import { consumeQuota } from '@/server/db/queries/rate-limit';
import { sendOtpEmail } from '@/server/notify/email';
import { e2eTestMode } from '@/server/test-mode';

// Better Auth (technical architecture - mvp.md, "Authentication and identity").
// Beta: Google + email OTP (D-013). Phone OTP arrives at public launch:
// TODO(technical architecture §Authentication "Phone OTP"; public launch): phone-number plugin with
// signUpOnVerification and MSG91 after DLT registration.

const OTP_SENDS_PER_HOUR = 5;
const HOUR_MS = 60 * 60 * 1000;

/** The request's Origin when it is this computer (any port), else nothing. Development only. */
export function loopbackOrigin(request?: Request): string | null {
  const origin = request?.headers.get('origin');
  if (!origin) return null;
  try {
    const u = new URL(origin);
    return u.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname) ? u.origin : null;
  } catch {
    return null;
  }
}

function build() {
  const google =
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
      ? { google: { clientId: process.env.GOOGLE_CLIENT_ID, clientSecret: process.env.GOOGLE_CLIENT_SECRET, prompt: 'select_account' as const } }
      : undefined;

  return betterAuth({
    appName: 'ErosIQ',
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    // Production trusts BETTER_AUTH_URL only. Locally the app is also opened as 127.0.0.1 or on another port,
    // and Better Auth would answer every signed-in POST from there (sign-out included) with 403 Invalid origin.
    trustedOrigins: (request) => (process.env.NODE_ENV === 'production' ? [] : [loopbackOrigin(request)]),
    database: authAdapter(),
    socialProviders: google,
    user: {
      additionalFields: { role: { type: 'string', input: false, defaultValue: 'user' } },
    },
    account: {
      // Google and email OTP for the same verified address are one person, not two accounts.
      accountLinking: { enabled: true, trustedProviders: ['google', 'email-otp'] },
    },
    session: {
      // Expires after 30 days of inactivity; refreshed at most daily.
      expiresIn: 60 * 60 * 24 * 30,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: {
      // Off only in end-to-end test mode (never on a deployment; server/test-mode.ts).
      enabled: !e2eTestMode(),
      storage: 'database',
      customRules: {
        '/email-otp/send-verification-otp': { window: 3600, max: OTP_SENDS_PER_HOUR },
        '/sign-in/email-otp': { window: 300, max: 10 },
      },
    },
    advanced: {
      useSecureCookies: process.env.NODE_ENV === 'production',
      defaultCookieAttributes: { sameSite: 'lax', httpOnly: true },
    },
    hooks: {
      // 5 code sends per email address per hour, on top of the per-IP limit above.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== '/email-otp/send-verification-otp') return;
        const email = String((ctx.body as { email?: unknown } | undefined)?.email ?? '');
        if (email && !(await consumeQuota('otp-email', email, OTP_SENDS_PER_HOUR, HOUR_MS))) {
          throw new APIError('TOO_MANY_REQUESTS', { message: 'Too many codes requested. Try again in an hour.' });
        }
      }),
    },
    plugins: [
      emailOTP({
        otpLength: 6,
        expiresIn: 300, // codes expire in 5 minutes
        allowedAttempts: 3, // 3 attempts per code
        storeOTP: 'hashed',
        // Sent after the response returns, so timing never reveals whether an account exists.
        sendVerificationOTP: async ({ email, otp }) => {
          after(() => sendOtpEmail(email, otp));
        },
      }),
      nextCookies(),
    ],
  });
}

let instance: ReturnType<typeof build> | undefined;
/** Built lazily so `next build` never needs database credentials. */
export function getAuth() {
  instance ??= build();
  return instance;
}

export const googleEnabled = () => Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET);
