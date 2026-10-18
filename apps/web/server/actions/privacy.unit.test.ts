// The privacy rule in code (technical architecture - mvp.md, "API surface"): no action returns another
// participant's responses, priorities, boundary declarations, custom or section 17 answers, or any
// directional score. Every Server Action's result type is checked here at compile time, and a runtime
// sample is checked too. Add each new action to ACTIONS.
import { describe, expect, it, vi } from 'vitest';
import type { SaveProfileResult } from './profile';

/** Field names that must never appear in any action payload. */
const FORBIDDEN = [
  'answers', 'responses', 'value', 'priorities', 'boundaries', 'boundaryDeclarations', 'customAnswers',
  'section17', 'engineResult', 'directions', 'O', 'seO', 'facets', 'dateOfBirth', 'orientation', 'email',
] as const;
type Forbidden = (typeof FORBIDDEN)[number];

/** Recursively true when T (or anything inside it) has a forbidden key. */
type HasForbidden<T> = T extends readonly (infer U)[]
  ? HasForbidden<U>
  : T extends object
    ? Extract<keyof T, Forbidden> extends never
      ? true extends { [K in keyof T]: HasForbidden<T[K]> }[keyof T]
        ? true
        : false
      : true
    : false;
type AssertClean<T> = HasForbidden<T> extends true ? ['forbidden field in an action result', T] : true;

// Compile-time: a forbidden key in any action's result type fails typecheck.
const ACTIONS: { saveProfile: AssertClean<SaveProfileResult> } = { saveProfile: true };

vi.mock('server-only', () => ({}));
vi.mock('@/server/auth/session', () => ({ getCurrentUser: async () => null }));

function keysDeep(o: unknown, out = new Set<string>()): Set<string> {
  if (o && typeof o === 'object') {
    for (const [k, v] of Object.entries(o)) {
      out.add(k);
      keysDeep(v, out);
    }
  }
  return out;
}

describe('action payload privacy', () => {
  it('every registered action result type is free of forbidden fields', () => {
    expect(Object.values(ACTIONS).every((v) => v === true)).toBe(true);
  });

  it('saveProfile returns no forbidden field at runtime', async () => {
    const { saveProfile } = await import('./profile');
    const r = await saveProfile({ firstName: 'Alex', day: 1, month: 1, year: 1990, gender: null, orientation: null, intention: null, avatarKey: 'avatar-01' });
    for (const k of keysDeep(r)) expect(FORBIDDEN as readonly string[]).not.toContain(k);
  });
});
