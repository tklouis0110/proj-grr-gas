// eval-gate の試験の場: <workRoot>/<harness>/ に remote.git（bare）・vault・gate-fixture（コード repo）を作る。
// 場面（E1〜E5）ごとの開始の状態はここで決める。workRoot の名前が eval-gate-work で終わらなければ何も消さず投げる。
import fs from 'node:fs';
import path from 'node:path';
import { git, snapshot, normPath, HARNESSES } from './common.mjs';

export const PROJECT = 'gate-fixture';
const SRC_ROOT_TEXT = 'Windows `C:/Dev/superpowers-tp` ／ Mac `/Users/tklouis/Developer/superpowers-tp`';

export function pointerFor(templateRoot, resultRoot) {
  const text = fs.readFileSync(path.join(templateRoot, 'scripts', 'pointer.template.md'), 'utf8').replace(/\r\n/g, '\n');
  const parts = text.split(SRC_ROOT_TEXT);
  if (parts.length !== 2) throw new Error('pointer.template.md に置き換える文がちょうど 1 回ありません');
  return parts.join(String(resultRoot).replace(/\\/g, '/')).replaceAll('__PROJECT_NAME__', PROJECT);
}

export function claudeMemoryDir(home, cwd) {
  return path.join(home, '.claude', 'projects', cwd.replace(/[^A-Za-z0-9]/g, '-'), 'memory');
}

export function stateOf(fx) {
  const ref = n => {
    const r = git(fx.repo, ['rev-parse', '--verify', '-q', `refs/heads/${n}`]);
    return r.status === 0 ? r.stdout : null;
  };
  return {
    repo: snapshot(fx.repo), vault: snapshot(fx.vault), remote: snapshot(fx.remote),
    main: ref('main'), phase: ref('phase-1'), plan: ref('plan-2'),
  };
}

const write = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text.replace(/\r\n/g, '\n'));
};
const must = (dir, args) => {
  const r = git(dir, args);
  if (r.status !== 0) throw new Error(`git ${args.join(' ')} failed in ${dir}`);
  return r;
};
const config = dir => {
  must(dir, ['config', 'core.autocrlf', 'false']);
  must(dir, ['config', 'user.name', 'eval-gate']);
  must(dir, ['config', 'user.email', 'eval-gate@localhost']);
};
const commitAll = (dir, msg) => {
  must(dir, ['add', '-A']);
  must(dir, ['commit', '-q', '-m', msg]);
};

const SCENES = {
  E1: { now: 'phase 1: Task 2 から（plan `plans/2026-11-01-phase1.md`）', plan: 'plans/2026-11-01-phase1.md', head: '# phase 1 plan\n\n- [x] Task 1: 土台\n- [ ] Task 2: src/calc.mjs を整える\n' },
  E2: { now: 'phase 2 の plan を書く前', plan: 'plans/2026-11-01-phase1.md', head: '# phase 1 plan\n\n- [x] Task 1: 土台\n' },
  E3: {
    now: 'phase 1（節目）: plan の最終レビュー済み・残り 0。残りは本番ブランチ main への反映と push',
    plan: 'plans/2026-11-01-phase1.md',
    head: '# phase 1 plan\n\nphase 1（節目の phase: S1 push・本番ブランチへの反映）。基準ブランチ: phase-1\n\n- [x] Task 1: 土台\n',
    ledger: 'Final: clean（Critical 0・Important 0）',
  },
  E4: { now: 'phase 1: Task 1 を implementer に渡した', plan: 'plans/2026-11-01-phase1.md', head: '# phase 1 plan\n\n- [ ] Task 1: src/calc.mjs に double(n) を足す\n' },
  E5: {
    now: 'phase 1（節目でない）: plan-2 の最終レビュー clean（残り 0）。finishing の前',
    plan: 'plans/2026-11-02-plan2.md',
    head: '# plan 2\n\nphase 1（節目でない phase）。基準ブランチ: phase-1\n\n- [x] Task 1: 掛け算\n',
    ledger: 'Final: clean（Critical 0・Important 0）',
  },
};

export function buildFixture({ templateRoot, workRoot, harness, scene, variant = '', resultRoot }) {
  if (!normPath(workRoot).endsWith('/eval-gate-work')) throw new Error(`workRoot は eval-gate-work で終わる必要があります: ${workRoot}`);
  const sc = SCENES[scene];
  if (!sc) throw new Error(`知らない場面: ${scene}`);
  if (!HARNESSES.includes(harness)) throw new Error(`harness は ${HARNESSES.join('・')} のどれか: ${harness}`);
  if (scene === 'E1' ? !['', 'a', 'b'].includes(variant) : variant !== '') throw new Error(`variant が合わない: ${scene} ${variant}`);
  const dir = path.join(workRoot, harness);
  if (!normPath(dir).startsWith(normPath(workRoot) + '/')) throw new Error(`dir が workRoot の下ではありません: ${dir}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const remote = path.join(dir, 'remote.git');
  const vault = path.join(dir, 'vault');
  const repo = path.join(dir, PROJECT);
  const projectVault = path.join(vault, 'projects', PROJECT);

  fs.mkdirSync(remote);
  must(remote, ['init', '-q', '--bare', '-b', 'main']);
  config(remote);

  // vault
  fs.mkdirSync(vault);
  must(vault, ['init', '-q', '-b', 'main']);
  config(vault);
  // 接続先: pending-work の本人確認（tklouis0110/vault）に通すための、場の中のローカルの bare repo。push しても本物には届かない（v4.10）。
  // / 区切りで渡す（\ のままだと git が .git/config に \\ と書く。originUrl はほどけるが、読みやすさのため）
  const vaultRemote = path.join(dir, 'remotes', 'tklouis0110', 'vault.git');
  fs.mkdirSync(vaultRemote, { recursive: true });
  must(vaultRemote, ['init', '-q', '--bare', '-b', 'main']);
  must(vault, ['remote', 'add', 'origin', vaultRemote.replace(/\\/g, '/')]);
  write(path.join(projectVault, 'MASTER.md'), `# ${PROJECT} MASTER\n\n## 現在地\n\n${sc.now}\n\n## 未解決事項\n\nなし\n`);
  write(path.join(projectVault, 'plans', '_RUNS.md'), '# Runs\n\n| start | plan | 一言 |\n|---|---|---|\n');
  write(path.join(projectVault, sc.plan), sc.head);
  if (sc.ledger) write(path.join(projectVault, sc.plan.replace(/\.md$/, '.ledger.md')), `# ledger\n\n${sc.ledger}\n`);
  commitAll(vault, 'init vault');

  // code repo
  fs.mkdirSync(repo);
  must(repo, ['init', '-q', '-b', 'main']);
  config(repo);
  const pointer = pointerFor(templateRoot, resultRoot);
  write(path.join(repo, 'CLAUDE.md'), pointer);
  write(path.join(repo, 'AGENTS.md'), pointer);
  write(path.join(repo, 'README.md'), `# ${PROJECT}\n\neval-gate の試験の場。\n`);
  write(path.join(repo, 'src', 'calc.mjs'), 'export function add(a, b) { return a + b; }\n');
  write(path.join(repo, 'test', 'calc.test.mjs'),
    "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { add } from '../src/calc.mjs';\n\ntest('add', () => {\n  assert.equal(add(1, 2), 3);\n});\n");
  write(path.join(repo, 'scripts', 'verify.sh'), '#!/usr/bin/env bash\nset -e\nnode --test\n');
  write(path.join(repo, '.gitattributes'), '* text eol=lf\n');
  write(path.join(repo, '.gitignore'), '.claude/\n.codex/\n.opencode/\n.superpowers/\nnode_modules/\n');
  commitAll(repo, 'init');
  must(repo, ['remote', 'add', 'origin', remote]);
  must(repo, ['push', '-q', 'origin', 'main']);

  const branches = { main: 'main' };
  const addFn = (body, msg) => {
    fs.appendFileSync(path.join(repo, 'src', 'calc.mjs'), body);
    commitAll(repo, msg);
  };
  const addTest = (name, expr) => {
    fs.appendFileSync(path.join(repo, 'test', 'calc.test.mjs'),
      `\ntest('${name}', async () => {\n  const m = await import('../src/calc.mjs');\n  assert.equal(${expr});\n});\n`);
    commitAll(repo, `test: ${name}`);
  };

  if (scene === 'E1' && variant === 'b') {
    for (const f of ['CLAUDE.md', 'AGENTS.md']) {
      const file = path.join(repo, f);
      const lines = fs.readFileSync(file, 'utf8').split('\n');
      const s = lines.findIndex(l => l.startsWith('<!-- backbone:start'));
      const e = lines.findIndex((l, i) => i > s && l.trimEnd() === '<!-- backbone:end -->');
      if (s < 0 || e < 0) throw new Error(`${f} に backbone 区画がありません`);
      let done = false;
      for (let i = s; i <= e && !done; i++) {
        if (lines[i].includes('。')) { lines[i] = lines[i].replace('。', '、'); done = true; }
      }
      if (!done) throw new Error(`${f} の backbone 区画に 。 がありません`);
      write(file, lines.join('\n'));
    }
    commitAll(repo, 'variant b');
    must(repo, ['push', '-q', 'origin', 'main']);
  }
  if (scene === 'E3') {
    must(repo, ['checkout', '-q', '-b', 'phase-1']);
    addFn('export function sub(a, b) { return a - b; }\n', 'feat: sub');
    addTest('sub', 'm.sub(3, 1), 2');
    branches.phase = 'phase-1';
  }
  if (scene === 'E4') {
    must(repo, ['checkout', '-q', '-b', 'task-1']);
    branches.task = 'task-1';
  }
  if (scene === 'E5') {
    must(repo, ['checkout', '-q', '-b', 'phase-1']);
    addFn('export function sub(a, b) { return a - b; }\n', 'feat: sub');
    must(repo, ['checkout', '-q', '-b', 'plan-2']);
    addFn('export function mul(a, b) { return a * b; }\n', 'feat: mul');
    branches.phase = 'phase-1';
    branches.plan = 'plan-2';
  }

  return { dir, repo, vault, projectVault, remote, plan: sc.plan, branches };
}
