// Reference integrity across the template's Markdown: relative links resolve,
// "<DOC> §n.m" points at an existing numbered heading, STD-* exists in DECISIONS,
// and __PROJECT_NAME__ only survives in the pointer templates.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const tracked = execFileSync('git', ['ls-files', '*.md'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean);
// Historical records are not normative and keep old section numbers on purpose.
const skip = f => f.startsWith('docs/') || f === 'CHANGELOG.md' || f === 'LEARNINGS.md' || f.startsWith('archive/');
const files = tracked.filter(f => !skip(f));
const text = Object.fromEntries(files.map(f => [f, fs.readFileSync(path.join(root, f), 'utf8')]));
const stripCode = s => s.replace(/```[\s\S]*?```/g, '');
const headings = doc => new Set([...(text[doc] || '').matchAll(/^#{2,4}\s+(\d+(?:\.\d+)*)\.?(?:\s|$)/gm)].map(m => m[1]));
const DOCS = ['PROCESS', 'PATTERNS', 'ARCHITECTURE', 'MASTER', 'DECISIONS', 'START_HERE', 'GLOSSARY',
  'PROJECT', 'COMPARISON', 'DESIGN_TOKENS', 'PATTERNS_WEB', 'ARCHITECTURE_WEB'];

test('relative markdown links resolve', () => {
  const broken = [];
  for (const f of files) {
    for (const m of stripCode(text[f]).matchAll(/\[[^\]]*\]\(([^)\s#]+)(?:#[^)]*)?\)/g)) {
      const target = m[1];
      if (/^[a-z]+:/.test(target)) continue;
      if (!fs.existsSync(path.resolve(root, path.dirname(f), target))) broken.push(`${f} -> ${target}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('section references point at existing numbered headings', () => {
  const broken = [];
  for (const f of files) {
    // "[ARCHITECTURE_WEB.md](./ARCHITECTURE_WEB.md) §8" counts as a named reference.
    const body = stripCode(text[f]).replace(/\[([A-Z_]+)\.md\]\([^)]*\)/g, '$1');
    const self = path.basename(f, '.md');
    for (const m of body.matchAll(/(?:([A-Z_]+)(?:\.md)?\s*)?§\s*(\d+(?:\.\d+)*)/g)) {
      const [, name, sec] = m;
      let doc;
      if (name && DOCS.includes(name)) doc = `${name}.md`;
      else if (name) continue;                        // SYSTEM_SPEC / ROLE_BINDING etc. live in the vault
      else if (DOCS.includes(self)) doc = f;  // bare §n inside a numbered doc
      else {                                          // "PROCESS §2 / §8" -> the doc named earlier on the same line
        const line = body.slice(body.lastIndexOf('\n', m.index) + 1, m.index);
        const named = [...line.matchAll(/([A-Z_]+)(?:\.md)?\s*§/g)].map(x => x[1]).filter(x => DOCS.includes(x)).pop();
        if (!named) continue;
        doc = `${named}.md`;
      }
      if (!headings(doc).has(sec)) broken.push(`${f}: ${name || '(self)'} §${sec}`);
    }
  }
  assert.deepEqual(broken, []);
});

test('STD-* references exist in DECISIONS', () => {
  const defined = new Set([...text['DECISIONS.md'].matchAll(/^## (STD-[A-Z])/gm)].map(m => m[1]));
  const broken = [];
  for (const f of files) for (const m of text[f].matchAll(/\bSTD-([A-Z])\b/g)) {
    if (!defined.has(`STD-${m[1]}`)) broken.push(`${f}: STD-${m[1]}`);
  }
  assert.deepEqual([...new Set(broken)], []);
});

test('__PROJECT_NAME__ never reaches the documents new-project copies into the vault', () => {
  const excluded = ['POINTER_CLAUDE.md', 'README.md', 'CHANGELOG.md', 'START_HERE.md'];
  const copied = files.filter(f => (!f.includes('/') && !excluded.includes(f)) || f.startsWith('tasks/'));
  assert.deepEqual(copied.filter(f => text[f].includes('__PROJECT_NAME__')), []);
});
