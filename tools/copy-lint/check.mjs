#!/usr/bin/env node
// Banned-phrase lint over all user-facing copy (technical architecture - mvp.md, Controls "Output":
// "banned-phrase lint ... over all copy"). Results describe; they never predict.
// A line may opt out only with an explicit `copy-lint-allow` marker and a reason.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const SCAN = ['apps/web/app', 'apps/web/components', 'apps/web/lib', 'packages/content/src', 'packages/content/copy', 'packages/content/generated'];
const EXT = /\.(tsx?|mdx?|json|txt|sql)$/;

export const BANNED = [
  { re: /\bpredicts\b/i, why: '"predicts" (results describe, never predict)' },
  { re: /\bguarantee[sd]?\b/i, why: '"guarantees"' },
  { re: /\bdiagnos(?:is|es|e|ed|tic)\b/i, why: '"diagnosis" (no clinical language)' },
  { re: /\bsoul\s?-?mates?\b/i, why: '"soulmate"' },
  { re: /\bperfect\s+match(?:es)?\b/i, why: '"perfect match"' },
  {
    re: /\b(?:it'?s\s+a|you'?re\s+a|a\s+(?:great|good|strong|true|real)|great|good|strong|ideal|best|true|top|high|low|weak|poor|bad|compatible)\s+match\b/i,
    why: '"match" used as a verdict',
  },
  { re: /\bmatch\s+(?:score|rate|percentage|result|level)\b/i, why: '"match" used as a verdict' },
  { re: /\d+\s?%\s+(?:match|compatib)/i, why: 'a percentage verdict' },
];

function* walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const e of entries) {
    const p = path.join(dir, e);
    if (statSync(p).isDirectory()) yield* walk(p);
    else if (EXT.test(e)) yield p;
  }
}

let problems = 0;
for (const rel of SCAN) {
  for (const file of walk(path.join(root, rel))) {
    readFileSync(file, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        if (line.includes('copy-lint-allow')) return;
        for (const { re, why } of BANNED) {
          const m = re.exec(line);
          if (m) {
            problems++;
            console.error(`${path.relative(root, file)}:${i + 1}  banned phrase ${why}: "${m[0]}"`);
          }
        }
      });
  }
}
if (problems) {
  console.error(`\ncopy-lint: ${problems} problem(s). Rephrase to describe, not predict.`);
  process.exit(1);
}
console.log('copy-lint: no banned phrases');
