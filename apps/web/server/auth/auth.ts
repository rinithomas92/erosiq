import 'server-only';
import { betterAuth } from 'better-auth';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP, phoneNumber } from 'better-auth/plugins';
import { normalizePhone, PASSWORD_MAX, PASSWORD_MIN } from '@/lib/auth-identifiers';
import { after } from 'next/server';
import { authAdapter } from '@/server/db/auth-adapter';
import { consumeQuota } from '@/server/db/queries/rate-limit';
import { sendOtpEmail, sendResetEmail } from '@/server/notify/email';
import { e2eTestMode } from '@/server/test-mode';

// Better Auth (technical architecture - mvp.md, "Authentication and identity"), D-090: Google, email +
// password and phone number + password. Sign-up never waits for a code.
// TODO(verification): email verification (emailAndPassword.requireEmailVerification + sendVerificationEmail)
// and phone verification (phoneNumber plugin sendOTP via MSG91 after DLT registration, requireVerification)
// are not switched on yet. Until they are, an email address or phone number is not proven to belong to the
// person who typed it, so nothing may trust it as verified.
// The email-OTP plugin stays registered only for the end-to-end test helpers; the UI no longer uses codes.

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
    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      autoSignIn: true,
      requireEmailVerification: false,
      resetPasswordTokenExpiresIn: 60 * 60,
      // Sent after the response returns, so timing never reveals whether an account exists.
      sendResetPassword: async ({ user, url }) => {
        after(() => sendResetEmail(user.email, url));
      },
    },
    user: {
      additionalFields: {
        role: { type: 'string', input: false, defaultValue: 'user' },
        theme: { type: 'string', required: false, input: false },
        decor: { type: 'string', required: false, input: false },
      },
    },
    account: {
      // Google is not auto-linked to an existing password account: that account's email is unverified, and
      // linking would hand a Google user's sign-in to whoever created the password account first.
      accountLinking: { enabled: true, trustedProviders: ['email-otp'] },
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
        '/sign-in/email': { window: 300, max: 20 },
        '/sign-in/phone-number': { window: 300, max: 20 },
        '/sign-up/email': { window: 3600, max: 20 },
      },
    },
    advanced: {
      // The login failure (D-090): Better Auth couldn't resolve a client IP, so every visitor shared one
      // rate-limit bucket and after 5 code requests in an hour nobody could sign in. Vercel sets these headers
      // itself (a client can't spoof them there); locally they are absent and all requests share one bucket.
      ipAddress: { ipAddressHeaders: ['x-real-ip', 'x-forwarded-for'] },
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
      phoneNumber({
        // Password sign-in only for now: no codes are sent (see the TODO at the top).
        sendOTP: () => {
          throw new APIError('NOT_IMPLEMENTED', { message: 'Phone verification is not available yet.' });
        },
        phoneNumberValidator: (p) => normalizePhone(p) === p,
        requireVerification: false,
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
