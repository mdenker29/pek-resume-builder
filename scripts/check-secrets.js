#!/usr/bin/env node
// Fails (exit 1) if anything key-shaped is found.
//   node scripts/check-secrets.js            -> scan all tracked + untracked (non-ignored) files
//   node scripts/check-secrets.js --staged   -> scan only staged files (pre-commit hook)
//   node scripts/check-secrets.js --dir dist -> scan a folder (e.g. the built site)
import { execSync } from 'node:child_process';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const PATTERNS = [
  { name: 'Google API key', re: /AIza[0-9A-Za-z_\-]{35}/ },
  { name: 'GEMINI_API_KEY with a value', re: /GEMINI_API_KEY\s*[:=]\s*["']?[A-Za-z0-9_\-]{20,}/ },
  { name: 'OpenAI-style key', re: /\bsk-[A-Za-z0-9_\-]{20,}/ },
  { name: 'GitHub token', re: /\bgh[pousr]_[A-Za-z0-9]{30,}/ },
  { name: 'Private key block', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
];

/** Returns a list of { pattern, line } hits for one file's text. */
export function scanText(text) {
  const hits = [];
  text.split('\n').forEach((line, i) => {
    for (const p of PATTERNS) if (p.re.test(line)) hits.push({ pattern: p.name, line: i + 1 });
  });
  return hits;
}

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

function filesToScan(args) {
  const dirIdx = args.indexOf('--dir');
  if (dirIdx !== -1) return walk(args[dirIdx + 1]);
  const cmd = args.includes('--staged')
    ? 'git diff --cached --name-only --diff-filter=ACMR'
    : 'git ls-files --cached --others --exclude-standard';
  return execSync(cmd, { encoding: 'utf8' }).split('\n').filter(Boolean);
}

function main() {
  const files = filesToScan(process.argv.slice(2));
  let found = 0;
  for (const f of files) {
    if (!existsSync(f) || statSync(f).size > 5_000_000) continue;
    const buf = readFileSync(f);
    if (buf.includes(0)) continue; // binary
    for (const h of scanText(buf.toString('utf8'))) {
      console.error(`✖ ${f}:${h.line}  looks like a ${h.pattern}`);
      found++;
    }
  }
  if (found) {
    console.error(`\n${found} possible secret(s) found. Remove them before committing (keys belong in .env.local or Vercel env vars).`);
    process.exit(1);
  }
  console.log(`✓ No secrets found in ${files.length} file(s).`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
