import { describe, it, expect } from 'vitest';
import { execSync } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { scanText } from '../../scripts/check-secrets.js';

// Built at runtime so this test file itself never contains a key-shaped string.
const fakeKey = 'AI' + 'za' + 'Sy' + 'X'.repeat(33);

describe('secret scanner', () => {
  it('catches a Gemini/Google API key', () => {
    expect(scanText(`const k = "${fakeKey}";`)).toHaveLength(1);
    expect(scanText(`GEMINI_API_KEY=${'abc123'.repeat(5)}`).length).toBeGreaterThan(0);
  });
  it('allows the empty placeholder', () => {
    expect(scanText('GEMINI_API_KEY=\nGEMINI_MODEL=gemini-3.5-flash-lite')).toHaveLength(0);
  });
  it('finds no secrets in the repo right now', () => {
    expect(() => execSync('node scripts/check-secrets.js', { stdio: 'pipe' })).not.toThrow();
  });
  it('.env.local is git-ignored', () => {
    expect(readFileSync('.gitignore', 'utf8')).toMatch(/^\.env\.local$/m);
    expect(execSync('git check-ignore .env.local', { encoding: 'utf8' }).trim()).toBe('.env.local');
  });
  it('the key is never exposed to the browser bundle (no VITE_ prefix anywhere)', () => {
    const src = execSync('git ls-files --cached --others --exclude-standard src', { encoding: 'utf8' }).split('\n').filter(Boolean);
    for (const f of src.filter(existsSync)) expect(readFileSync(f, 'utf8')).not.toMatch(/VITE_GEMINI|import\.meta\.env\.GEMINI/);
  });
});
