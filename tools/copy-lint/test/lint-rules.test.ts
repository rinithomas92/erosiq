import path from 'node:path';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
// @ts-expect-error -- plain ESM script without types
import { BANNED } from '../check.mjs';

const root = path.resolve(import.meta.dirname, '../../..');
const eslint = new ESLint({ cwd: root });

async function restricted(file: string, code: string) {
  const [res] = await eslint.lintText(code, { filePath: path.join(root, file) });
  return (res?.messages ?? []).filter((m) => m.ruleId === 'no-restricted-imports').map((m) => m.message);
}

describe('layer rules (ESLint import boundaries)', { timeout: 30_000 }, () => {
  it('rule 1: the engine imports nothing but its own modules', async () => {
    expect(await restricted('packages/engine/src/x.ts', "import pg from 'pg';\nexport const a = pg;\n")).toHaveLength(1);
    expect(await restricted('packages/engine/src/x.ts', "import { readFileSync } from 'node:fs';\nexport const a = readFileSync;\n")).toHaveLength(1);
    expect(await restricted('packages/engine/src/x.ts', "import { b } from './b';\nexport const a = b;\n")).toHaveLength(0);
  });

  it('rule 3: UI never touches the database, the domain or the engine', async () => {
    const ui = 'apps/web/components/x.tsx';
    expect(await restricted(ui, "import { db } from '@/server/db';\nexport const a = db;\n")).toHaveLength(1);
    expect(await restricted(ui, "import { sql } from 'drizzle-orm';\nexport const a = sql;\n")).toHaveLength(1);
    expect(await restricted(ui, "import { gate } from '@/server/domain/gate';\nexport const a = gate;\n")).toHaveLength(1);
    expect(await restricted(ui, "import { analyse } from '@erosiq/engine';\nexport const a = analyse;\n")).toHaveLength(1);
  });

  it('rules 2 and 4: tables stay in server/db; state changes stay in server/domain', async () => {
    const action = 'apps/web/server/actions/x.ts';
    expect(await restricted(action, "import { sessions } from '@/server/db/schema';\nexport const a = sessions;\n")).toHaveLength(1);
    expect(await restricted(action, "import { setState } from '@/server/db/mutations/sessions';\nexport const a = setState;\n")).toHaveLength(1);
    const domain = 'apps/web/server/domain/x.ts';
    expect(await restricted(domain, "import { setState } from '@/server/db/mutations/sessions';\nexport const a = setState;\n")).toHaveLength(0);
    expect(await restricted(domain, "import { sessions } from '@/server/db/schema';\nexport const a = sessions;\n")).toHaveLength(1);
  });
});

describe('banned-phrase copy lint', () => {
  const hit = (s: string) => (BANNED as { re: RegExp }[]).some(({ re }) => re.test(s));
  it.each([
    'ErosIQ predicts your future',
    'We guarantee results',
    'A diagnosis of your relationship',
    'Find your soulmate',
    'A perfect match',
    "It's a match!",
    'Strong match',
    'Your match score',
    '82% match',
  ])('flags %s', (s) => expect(hit(s)).toBe(true));
  it.each([
    "ErosIQ doesn't predict whether a relationship will work.",
    'Two people who already know, have matched with, or are considering each other.',
    'Turn this into a question for your matches?',
    'Descriptive, not predictive.',
  ])('allows %s', (s) => expect(hit(s)).toBe(false));
});
