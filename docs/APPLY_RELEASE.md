---
title: APPLY_RELEASE — template の改版を既存プロジェクトへ当てる
owner: Takeru
created: 2026-09-28
updated: 2026-10-14
status: active
executed_by: controller（= ARCHITECT）
scope: 1 プロジェクト × 1 版（vault の projects/<name>/ とそのコード repo）
---

# APPLY_RELEASE — template の改版を既存プロジェクトへ当てる

設計: docs/superpowers/specs/2026-09-28-apply-release-design.md §3。最初の本番（ERP の v4.0→v4.1・2026-10-04）で出た直し案 7 件を入れて `active` にした（採否: docs/APPLY_RELEASE_FEEDBACK_2026-10-04.md）。

**あなたは controller（= ARCHITECT）である。本書を上から実行する。**
起動用のプロンプトは「`C:\Dev\GitHub\project_template\docs\APPLY_RELEASE.md` に従い、このプロジェクトに v4.1 を当てよ」のように版を 1 つ書き、
プロジェクト固有の事情（進行中の作業・使うハーネス）を数行添えるだけにする。手順をプロンプトに写さない（MIGRATE_v4 と同じ）。

**当てるのは任意（DECISIONS STD-K「既存プロジェクトは追従しない」は変わらない）。** オーナーがプロジェクトごとに決める。
対象は v4 系のプロジェクト。v2 以前のプロジェクトが v4 に来る道は docs/MIGRATE_v4.md で、本書はそれを置き換えない。

**1 セッション 1 版。** 2 版以上遅れていれば古い版から順に、版ごとに新しいセッションで当て、ADR と commit を分ける。
**当て札なしの版は当てない**（そのためのセッションを持たない）。古い版から順に当てるとき、当て札なしの版は飛ばし、次に当てる版の ADR に 1 行書く（4 の 1）。

- **当て札なしの版**: CHANGELOG のその版の節の `### 既存プロジェクトへの当て札` の下が、決まった 1 行 `当て札なし（プロジェクトに届くファイルが 1 つ前の版と同じ。1 つ前の版と同じ版として扱う）` だけの版。判定はこの 1 行だけで行い、ほかの書き方から推し量らない（drift も同じ 1 行で読む）
- この 1 行を書いてよいのは、プロジェクトに届くファイル（下の当て札で当てうるファイル）が 1 つ前の版と同じときだけ（frontmatter の `template_version` の行は除いて比べる。scripts/test/drift.test.mjs が守る）。新規複製だけに効く雛形（ARCHITECTURE・PATTERNS・START_HERE など）だけを直した版は、当て札なしにできる
- **当て札で当てうるファイル**（§2.1・§2.2・§2.4 の当てる先を template のパスで）: `PROCESS.md`・`scripts/pointer.template.md`・`MASTER.md`・`DECISIONS.md`・`LEARNINGS.md`・`GLOSSARY.md`・`tasks/_LEDGER.md`・`scripts/harness-files.txt`。ほかに、その版と 1 つ前の版の `scripts/harness-files.txt` に載るパス
- 1 つ前の版 = 版のタグを版の順に並べて 1 つ前（`pre-` のタグは除く）
- **同じ版の組**: 当て札なしの版は 1 つ前の版と同じ組に入る（続けば同じ組が伸びる）。組の代表は組の中でいちばん古い版。drift は実測の最近版に組の代表を出し、括弧に「同じ組:」で組の新しい版を添える（同じ組の同点には `=` を付けない）

**版として保管したものだけを当てる。** 当てる中身は版のタグから `git show <タグ>:<パス>` で取る。未リリースの commit は当てない。
当て札（何を当て、何で確かめるか）は template の `main` の CHANGELOG の `### 既存プロジェクトへの当て札` から読む（当て札は版のタグより後に書き足されることがある）。
読んだ `main` の commit を `<src>` として ADR に残す。

本文の変数: `<template>` = template repo（`C:\Dev\GitHub\project_template`）、`<vault>` = vault、`<name>` = プロジェクト名、`<code>` = コード repo、
`<版>` = 当てる版のタグ（例 `v4.1`）、`<前の版>` = その 1 つ前の版のタグ（例 `v4.0`）、`<scratch>` = 作業用の一時フォルダ。コマンドは Git Bash 構文。

---

## 0. 可否と前提

1. template が `main` に居て作業ツリーがきれいで、`<版>` のタグがあることを確かめる（`git -C <template> status -sb`、`git -C <template> tag -l <版>`）。
   古い・タグが無ければオーナーに pull を頼む（pull は人が行う）。`main` 以外に居たら止めて聞く（drift は template の HEAD の当て札を読む）
2. **今の版を決める。** `node <template>/scripts/drift.mjs --vault <vault>` を走らせ（どこからでもよい。`--out` を付けない。画面に出すだけで vault に書かない）、このプロジェクトの行を読む。
   今の版は「当てた版」、それが `—` なら「実測の最近版」（括弧の中は除く）。**実測の最近版に `=` が付いていたら止めてオーナーに聞く**（組の違う版のタグが同じ PROCESS で 2 つあり、実測では版が決まらない。同じ版の組の同点には `=` が付かない）。
   **今の版が `<前の版>` と同じ版の組（冒頭の定義）でなければ当てない**（古ければ先に古い版を当てる。新しければ当てる物が無い。`<前の版>` が当て札なしの版なら、その組のいちばん古い版のプロジェクトにも当てる）。三方向マージの base は `<前の版>` のまま（組の中は当て札で当てうるファイルが同じ）
3. その行の「食い違い」が ⚠ なら（frontmatter の版と今の版が、版の組で比べて違う）、止めて報告する（形式は MIGRATE_v4 §0.4）。
   当てた ADR を実測より優先するのは、採らない項目が多いと、当てた後も実測の最近版が前の版のまま残りうるため。
   「現在地（字）」「未解決（件）」の列の ⚠ は上限の警告で、ここでは見ない（止めるのは「食い違い」の列の ⚠ だけ）。
4. vault とコード repo の `git status --short`・`git log -3 --oneline` を見る。このプロジェクトのパスに未コミットの変更があれば、誰のものかをオーナーに確かめるまで進まない。
   **当てる間は、このプロジェクトのほかのセッションを止める**（入口と PROCESS が途中で変わる）。当てる前に開いていたセッションは、終わった後に再開せず新しく始める。
   止めたか（ほかの PC を含む）と、vault の pull が要るかは AI からは確かめられないので、**ここでオーナーに 1 つの問いで聞く**。答えは 4 の 1 の ADR に書く
5. `<src>` を控える: `git -C <template> rev-parse --short main`
6. コード repo で `bash scripts/verify.sh` を 1 回走らせ、PASS の行と終了コードを控える（3 の 3 で比べる）:
   `bash scripts/verify.sh > <scratch>/verify0.log 2>&1; echo "exit $?"`。
   長くかかるなら（ERP は 10 分を超え、ツールの前景の上限に当たった）バックグラウンドで走らせ、1・2 と並行してよい。
   並行する前に `grep -nE 'CLAUDE|AGENTS|PROCESS|\.codex|\.opencode|\.claude/agents' scripts/verify.sh` が何も出さないこと（当てる先を読む検査があれば並行しない）

## 1. 採否

1. `<src>` の CHANGELOG の `<版>` の節の当て札の表を読む（`git -C <template> show <src>:CHANGELOG.md`）
2. 各行について、次の 2 つを添えてオーナーに出す（表 1 枚にまとめてよい）
   - その行の差分: `git -C <template> diff <前の版> <版> -- <template のパス>` の該当 hunk。template のパスは、`vault:X` なら `X`、`code:CLAUDE.md`・`code:AGENTS.md` なら `scripts/pointer.template.md`
   - 現物での確かめる行の件数: `grep -cF -- '<確かめる行>' <現物>`。表のセルの中の `\|` は `|` に戻してから渡す（drift と同じ読み方。例 v4.1-7 は `| specs/ |`）。現物は、`vault:X` なら `<vault>/projects/<name>/X`、`code:X` なら `<code>/X`。当てる先のファイルごとに数え、1 件以上なら当たった行も `grep -nF` で添える
3. 状態は 3 つ。決めるのはオーナー
   - **採る**
   - **既に在る** — 現物に確かめる行が既に 1 件以上ある（そのプロジェクトが出どころの項目など）。触らない。
     件数は部分一致なので（例: ERP の入口の `erp-local:start` も `local:start` に当たる）、当たった行が hunk と同じ意味かをオーナーが見て決める
   - **採らない** — 理由を書いてもらう
4. 答えが空欄・プレースホルダ・本文の無い参照なら、書かずに聞き直す（MIGRATE_v4 §0.7）

## 2. 当てる

対象は当て札の「当てる先」に出るファイルと、APPLY_RELEASE §2.4 の一覧のパスだけ（GLOSSARY は §2.2 の §7 の用語のときだけ）。作業用の関数を先に用意する（BOM と CRLF をそろえる。git-bash の `sed` は CR を落とすので使わない）:

```bash
# BOM と CR を落とす（frontmatter は残す）
lf() { node -e 'const s=require("fs").readFileSync(0,"utf8");process.stdout.write(s.replace(/^\uFEFF/,"").replace(/\r\n/g,"\n"))'; }
# さらに frontmatter を落とす（独自の量を数えるとき。drift と同じ数え方）
body() { lf | node -e 'const s=require("fs").readFileSync(0,"utf8");process.stdout.write(s.replace(/^---\n[\s\S]*?\n---(?:\n|$)/,""))'; }
# pointer の __PROJECT_NAME__ をプロジェクト名にする（new-project.mjs と同じく、すべての出現を文字どおりに置き換える）
named() { lf | node -e 'const s=require("fs").readFileSync(0,"utf8");process.stdout.write(s.replaceAll("__PROJECT_NAME__",process.argv[1]))' "$1"; }
# $1 の中身を $2 に書き戻す。$2 が CRLF なら CRLF に、BOM があれば BOM を付ける
put() { node -e 'const fs=require("fs");const [src,dst]=process.argv.slice(1);const o=fs.readFileSync(dst,"utf8");let s=fs.readFileSync(src,"utf8");if(o.includes("\r\n"))s=s.replace(/\n/g,"\r\n");if(o.startsWith("\uFEFF"))s="\uFEFF"+s;fs.writeFileSync(dst,s)' "$1" "$2"; }
# $2（merged）の frontmatter を $1（ours）の frontmatter に置き換える（2.1。衝突を数える前に）
keepfm() { node -e 'const fs=require("fs");const [o,m]=process.argv.slice(1);const f=s=>s.match(/^---\n[\s\S]*?\n---\n/)[0];const a=fs.readFileSync(o,"utf8"),b=fs.readFileSync(m,"utf8");fs.writeFileSync(m,f(a)+b.slice(f(b).length))' "$1" "$2"; }
# $1（merged）の衝突を上から順に $3 の規則（カンマ区切り）で解いて $2 に書く。規則: ours | theirs | theirs+ours:N（theirs の後に、ours の N+1 行目以降）
pick() { node -e 'const fs=require("fs");const [i,o,r]=process.argv.slice(1);const R=r.split(",");const L=fs.readFileSync(i,"utf8").split("\n");const out=[];let k=0;for(let n=0;n<L.length;n++){if(!L[n].startsWith("<<<<<<< ")){out.push(L[n]);continue}const a=[],b=[];for(n++;L[n]!=="=======";n++)a.push(L[n]);for(n++;!L[n].startsWith(">>>>>>> ");n++)b.push(L[n]);const x=R[k++]||"";const m=x.match(/^theirs\+ours:(\d+)$/);if(x==="ours")out.push(...a);else if(x==="theirs")out.push(...b);else if(m)out.push(...b,...a.slice(+m[1]));else throw new Error("rule "+k+": "+x)}if(k!==R.length)throw new Error("conflicts "+k+" rules "+R.length);fs.writeFileSync(o,out.join("\n"));console.error("解いた衝突 "+k)' "$1" "$2" "$3"; }
# $1（当てる前の MASTER）の行が、$2 以降（当てた後の MASTER と MASTER_archive）に残っているかを数える（重複も数える）。入力は lf を通したもの
kept() { node -e 'const fs=require("fs");const r=f=>fs.existsSync(f)?fs.readFileSync(f,"utf8").split("\n"):[];const [o,...rest]=process.argv.slice(1);const have=new Map();for(const l of rest.flatMap(r))have.set(l,(have.get(l)??0)+1);let miss=0;for(const l of r(o)){const n=have.get(l)??0;if(n>0)have.set(l,n-1);else miss++}console.log("欠け "+miss);process.exit(miss?1:0)' "$@"; }
```

この block は手で写さず、本書から抜いて `<scratch>/fns.sh` に保存する（heredoc・`echo` で書くとバックスラッシュが潰れ、Write ツールで写すと 4 桁の `u` のエスケープが文字そのものに化ける。ERP の v4.1 で実測）:
`node -e 'const fs=require("fs");fs.writeFileSync(process.argv[2],fs.readFileSync(process.argv[1],"utf8").match(/```bash\n(# BOM と CR を落とす[\s\S]*?)```/)[1])' <template>/docs/APPLY_RELEASE.md <scratch>/fns.sh`。
以下の各 block の先頭で `source <scratch>/fns.sh` する
（Claude Code などは Bash の呼び出しごとにシェルが新しくなり、関数が残らない）。

### 2.1 規約の文書（`vault:PROCESS.md`、`code:CLAUDE.md`・`code:AGENTS.md`）は三方向マージ

base = `<前の版>` の template のファイル、theirs = `<版>` の template のファイル、ours = 現物。

```bash
source <scratch>/fns.sh
git -C <template> show <前の版>:PROCESS.md | lf > <scratch>/base.md
git -C <template> show <版>:PROCESS.md | lf > <scratch>/theirs.md
lf < <vault>/projects/<name>/PROCESS.md > <scratch>/ours.md
git merge-file -p <scratch>/ours.md <scratch>/base.md <scratch>/theirs.md > <scratch>/merged.md; echo "衝突 $?"
git -C <template> show <前の版>:scripts/pointer.template.md | named <name> > <scratch>/p-base.md
git -C <template> show <版>:scripts/pointer.template.md | named <name> > <scratch>/p-theirs.md
lf < <code>/CLAUDE.md > <scratch>/p-ours.md
git merge-file -p <scratch>/p-ours.md <scratch>/p-base.md <scratch>/p-theirs.md > <scratch>/p-merged.md; echo "衝突 $?"
```

- **frontmatter は theirs を採らない**（衝突が無くても。template 自身の `status: template` などが入り、theirs 側だけの変更は衝突にならずに黙って入る）。
  プロジェクトが `updated` などを書き換えていれば、frontmatter は毎回衝突になる（`衝突 N` の 1 件。ERP の v4.1 で実測）。異常ではない。
  **衝突を数えて解く前に** `keepfm <scratch>/ours.md <scratch>/merged.md` で先頭の `---`〜`---` を ours の同じ部分に置き換え、残りの衝突を `grep -c '^<<<<<<< ' <scratch>/merged.md` で数え直す。
  版は 4 で PROCESS の `template_version`・`updated` だけを上げる
- 衝突（`<<<<<<<`〜`>>>>>>>`）を解いてから書き戻す。**衝突の中身は手で編集しない**。1 件ずつ種類と規則を決め、`pick <scratch>/merged.md <scratch>/merged2.md <規則,…>` で解く
  （ours 側が数百行になることがある。ERP の v4.1 では §10 の末尾の衝突の ours 側が、独自の §11〜13 を含む約 290 行だった）:
  - **位置の衝突**（独自の節がマージの位置の後ろにある、固有の欄の印の名前が違う）→ theirs の文を同じ意味の位置に置き、**ours 側の独自の節は残す**。
    衝突の片側を丸ごと採らない（ERP の試験で、§10 の末尾の衝突を theirs で解くと独自の §11〜13 が消えた）。
    ours 側の先頭 N 行だけが theirs の書き換えた行なら、規則は `theirs+ours:N`（ERP の v4.1 の §10 は N=1）。解き方を 1 件ずつ ADR に 1 行
  - **隣接の衝突**（採る項目と既に在る項目の行が隣り合い、1 つの衝突になる。ERP の v4.1 の §7 の表）→ ours 側の各行が base.md か theirs.md に同じ行として在れば（`grep -cxF -- '<行>' <scratch>/base.md <scratch>/theirs.md`）、規則は `theirs`。
    1 行でもどちらにも無ければ、プロジェクトが書き換えた行なので意味の衝突として扱う。解き方を ADR に 1 行
  - **意味の衝突**（プロジェクトが同じ行を書き換えていた）→ 止めて報告する（MIGRATE_v4 §0.4）
- 入口も同じく `pick` で p-merged2.md を作る（入口には frontmatter が無いので `keepfm` は使わない）。以下の merged.md・p-merged.md は merged2.md・p-merged2.md と読み替える
- **採らない行**は、merged.md のその hunk を ours の文に戻す。1 つの hunk に採る項目と採らない項目が入っているとき（例: v4.1-1 と v4.1-2 は pointer の同じ 1 行）は、
  hunk ごと戻さず採らない項目の文だけを外す（3 の 1 で採る項目の件数が 1 以上のままであること）。**既に在る行**は触らない（マージが同じ文を二重に入れたら、ours の 1 つに戻す）
- ここまで済んだら、`grep -c '^<<<<<<< \|^=======$\|^>>>>>>> '` が 0 で、`diff <scratch>/ours.md <scratch>/merged.md`（入口も同じ）に採る項目の行だけが出ることを見る
- 書き戻す: `put <scratch>/merged.md <vault>/projects/<name>/PROCESS.md`、`put <scratch>/p-merged.md <code>/CLAUDE.md`
- `AGENTS.md` は `CLAUDE.md` と同じ本文にする: `cp <code>/CLAUDE.md <code>/AGENTS.md` の後、`cmp <code>/CLAUDE.md <code>/AGENTS.md` が何も出さないこと

### 2.2 書き直す文書（`vault:MASTER.md`）と LEARNINGS の規約（`vault:LEARNINGS.md`）はマージしない

当て札の内容を、プロジェクトの表や節の形に合わせて手で入れる（MASTER はプロジェクトが書き直しているので、マージすると衝突になる）。
LEARNINGS はログの部分に触らず、冒頭の規約の節（「書く価値があるもの」「使い方」）と付録の本文だけを直す。
LEARNINGS は全文を読み込まない（ERP は 1 MB を超える）。直す行は `grep -n` で場所を出し、node でその行だけを置き換えて `put` で書き戻す。
DECISIONS の STD-*（v4.4-11 など）と `tasks/_LEDGER.md` の冒頭の規約（v4.4-9 など）も、LEARNINGS の規約と同じく手で直す。ADR・G-*・台帳の行には触らない（追記の文書）。
MASTER から節や項目を外す当て札（v4.3-1 など）は、外す行を要約せず行ごと `MASTER_archive.md`（無ければ作る）へ移す。
§7「用語」を外すときは、その行のうち GLOSSARY.md に無いものを GLOSSARY に足す。

MASTER から行を外したら、**規約の行を書き換える前に**、外した行が残ったかを数える（規約の行の書き換えは当て札の内容なので、その後に数えると欠けに出る）。`欠け 0` でなければ先に進まない:

```bash
source <scratch>/fns.sh
git -C <vault> show HEAD:projects/<name>/MASTER.md | lf > <scratch>/m0.md
lf < <vault>/projects/<name>/MASTER.md > <scratch>/m1.md
lf < <vault>/projects/<name>/MASTER_archive.md > <scratch>/a1.md
kept <scratch>/m0.md <scratch>/m1.md <scratch>/a1.md
```

### 2.3 frontmatter の版

上げるのは PROCESS の `template_version`・`updated` だけ（4 の 2）。**他の文書（手で直した MASTER を含む）の `template_version` は触らない**
（文書ごとに違ってよい。状態は PROCESS の版だけ。MIGRATE_v4 S0 と同じ）。

### 2.4 ハーネスの配布物（v4.4.1 以降）

コード repo に template の版を写して置くハーネスのファイルを、一覧 `scripts/harness-files.txt` から当てる（spec 2026-10-14 の §2.3）。
当て札にはしない（版の間で中身が変わらないファイルは、確かめる行の決まり〔前の版に 0 件〕に合わない）。v4.4 を当てたプロジェクトは、次のセッションで続けて v4.4.1 を当て、配布物はそこで入る。
§2.1〜§2.3 の後に行う。

1. `git -C <template> show "<版>:scripts/harness-files.txt"` で一覧を読む（`#` の行と空行は読まない）
2. 各パスを、コード repo の今のファイルを `lf` に通して分ける（下の block。書かずに分けて表示するだけ。一覧のパスの数と同じ行数が出なければ止める）:
   - **足す**: 無い
   - **同じ**: `<版>` と同じ。書かない
   - **置き換える**: template の `<版>` までの履歴のどれかの版と同じ（template の古い版の写し）
   - **残す**: どの版とも違い、template の `<前の版>` と `<版>` でそのパスが同じ（プロジェクトの差。MIGRATE_v4 S3 の 4 の verify の差など）。ADR に「プロジェクトの版を残す」と 1 行
   - **止める**: どの版とも違い、template が `<前の版>` から `<版>` でそのパスを変えた（または `<前の版>` の template にそのパスが無かった）。§2.1 の「意味の衝突」と同じく止めて報告し、オーナーの答え（template の版で置き換える／プロジェクトの版を残す）で続け、ADR に 1 行書く。`.claude/settings.json` だけは 3 つ目の答えとして「template の `hooks.PreToolUse` の要素と `extraKnownMarketplaces`・`enabledPlugins` のキーをプロジェクトの版に足す」も出す

   ```bash
   # ハーネスの配布物を分ける（書かない。行ごとに「<分類> <パス>」を出す）
   source <scratch>/fns.sh || exit 1
   for p in $(git -C <template> show "<版>:scripts/harness-files.txt" | lf | grep -v '^#' | grep -v '^$'); do
     if [ ! -f "<code>/$p" ]; then echo "足す $p"; continue; fi
     lf < "<code>/$p" > <scratch>/h-ours
     git -C <template> show "<版>:$p" | lf > <scratch>/h-new
     if cmp -s <scratch>/h-ours <scratch>/h-new; then echo "同じ $p"; continue; fi
     hit=
     for c in $(git -C <template> log --full-history --format=%H <版> -- "$p"); do
       if git -C <template> show "$c:$p" 2>/dev/null | lf | cmp -s - <scratch>/h-ours; then hit=1; break; fi
     done
     if [ -n "$hit" ]; then echo "置き換える $p"; continue; fi
     if git -C <template> show "<前の版>:$p" 2>/dev/null | lf | cmp -s - <scratch>/h-new; then echo "残す $p"; else echo "止める $p"; fi
   done
   ```

3. 足す・置き換えるは、`mkdir -p "$(dirname "<code>/<path>")" && git -C <template> show "<版>:<path>" > "<code>/<path>"` で、git の出力をそのまま書く（`put` は使わない。書き先が無いファイルでも書けるように。`sed` を通さない）。改行は git の出力のまま（`.ps1` は pwsh で動くので LF でよい）
4. 足したパスは、commit の前に `git -C <code> add -- <path>` を流す（未追跡のパスは commit のパスに書いても入らない。4 の 3 の `MASTER_archive.md` と同じ）。
   commit の後、足した・置き換えたパスごとに、`git -C <code> status --porcelain -- <path>` が空（commit から漏れていない）で、`git -C <code> rev-parse "HEAD:<path>"` が `git -C <template> rev-parse "<版>:<path>"` と同じ（3 で git の出力をそのまま書いたので blob が一致する。関数を使わないので `source` を忘れても黙って通らない）かを確かめる（作業ツリーでなく commit を読む）
5. ADR（4 の 1）に、足した・置き換えた・残した・止めたパスを 1 行ずつ書く
6. **Codex の ④ はオーナーが確かめる**: `.codex/hooks.json` か `.codex/hooks/subagent-turn-cap.ps1` を足した・置き換えた repo では（ps1 を書き換えると、ハッシュで信頼を登録するマシンでは信頼が黙って外れる）、オーナーが scripts/README「ハーネスの SDD 適用条件」の ④ のとおりに確かめる（その repo の直下で Codex を起動し、フォルダを信頼し、`/hooks` で PreToolUse の hook が Trusted か、子を 1 本出してシェルのコマンドを 1 回打たせ、`%TEMP%\codex-subagent-cap\a-<agent_id>` が増えるか）。
   確かめるまで、その repo では Codex で SDD を使わない。MASTER「未解決事項」（継続セッションが読む）・ADR・停止の報告に「Codex の ④ の確認: 未」と書き、確かめたらオーナーの答えで閉じる

## 3. 確かめる

1. **確かめる行の件数**: 採る・既に在る行は 1 件以上、採らない行は 0 件。当てる先のファイルごとに、1 の 2 と同じ `grep -cF` で数える
2. **独自の量**: 三方向マージした文書ごとに（PROCESS と入口）、frontmatter を除いて、当てる前の差の行（L0 行）と当てた後の差の行（L1 行）を出す。
   差は最小の差分で数える（`diff --minimal`。drift と同じ数え方）

   ```bash
   # PROCESS。入口は ours を <code> の HEAD と作業ツリーの CLAUDE.md に、base・theirs を named <name> を通した pointer に替えて同じことをする
   source <scratch>/fns.sh
   git -C <vault> show HEAD:projects/<name>/PROCESS.md | body > <scratch>/ours0.md
   git -C <template> show <前の版>:PROCESS.md | body > <scratch>/base0.md
   body < <vault>/projects/<name>/PROCESS.md > <scratch>/ours1.md
   git -C <template> show <版>:PROCESS.md | body > <scratch>/theirs1.md
   diff --minimal <scratch>/ours0.md <scratch>/base0.md | grep '^[<>]' | LC_ALL=C sort > <scratch>/L0.txt
   diff --minimal <scratch>/ours1.md <scratch>/theirs1.md | grep '^[<>]' | LC_ALL=C sort > <scratch>/L1.txt
   wc -l < <scratch>/L0.txt; wc -l < <scratch>/L1.txt
   LC_ALL=C comm -3 <scratch>/L0.txt <scratch>/L1.txt
   ```

   `<` は現物の行、`>` は template の行。`comm -3` の左の列は消えた行、右の列（タブ 1 つ下げ）は増えた行。
   **出た行のすべてを「採らない項目」「既に在る項目」「衝突の解き方（2.1 の位置・隣接）」のどれかに 1 行ずつ帰属させる。帰属しない行が 1 行でもあれば先に進まない**（2 に戻って直す）。
   既に在る項目は、プロジェクトの文言が theirs と同じなら差が減り（ERP の PROCESS の v4.1-5: 315→313）、違えば theirs の行の分だけ増える（ERP の入口の v4.1-6: 7→8）ので、
   L0・L1 の数の式では判定しない。独自の節を衝突の片側ごと捨てると、帰属しない行が大量に出る（ERP の試験で 315→24）
3. コード repo で `bash scripts/verify.sh` を、0 の 6 と同じ条件でもう 1 回走らせ（出力は `<scratch>/verify1.log`）、PASS の行と終了コードが同じことを確かめる（入口と §2.4 の配布物だけの変更なので変わらないはず。verify.sh は配布物を読まない）。
   行の比較は目で見ず、`diff <(grep -E '^(PASS|FAIL|SKIP)' <scratch>/verify0.log) <(grep -E '^(PASS|FAIL|SKIP)' <scratch>/verify1.log)` が何も出さないことで確かめる
4. MASTER から行を外したときは、§2.2 の `kept` が `欠け 0` だったことを ADR に 1 行書く

## 4. 記録

1. DECISIONS に ADR を 1 本足す。DECISIONS は複数のトラックが採番することがあるので、0 の 4 の答えで pull を済ませ、ほかのセッション（ほかの PC を含む）を止めていれば、書く直前の最大の番号の次を取る。
   止めていないものがあれば、書く直前にもう一度オーナーに pull を頼む（pull は人が行う。0 の 1 と同じ）。
   追記は現物の改行に合わせる（vault の作業ツリーが CRLF なら CRLF で足す。`put` と同じ考え方。git は index で正規化するが、作業ツリーで改行が混ざる）。
   見出しは次の形に固定する（drift がこの形で「当てた版」を読む）:

   ```
   ADR-<番号>: template <版> を当てる（採る <ID…>／既に在る <ID…>／採らない <ID…>）（<日付>）
   ```

   `<ID…>` は当て札の ID を空白区切りで並べる（無ければ `なし`）。見出しの深さは DECISIONS のほかの ADR に合わせる。
   本文に `<src>`、飛ばした当て札なしの版（1 版 1 行。例「<当て札なしの版> は当て札なしのため飛ばした」）、0 の 4 の答え（ほかのセッションを止めたか・pull）、各行の状態と採らない理由、衝突の解き方（1 件 1 行）、L0・L1、verify.sh の前後、§2.4 の配布物（足した・置き換えた・残した・止めたパスと Codex の ④ の確認）を書く
2. PROCESS の frontmatter の `template_version` を `<版>` に、`updated` を当日に上げる
3. commit する。vault はこのプロジェクトの、実際に変えたファイルだけをパスで指定する（ほかのセッションの変更を巻き込まない）。
   MASTER は、当て札で手で直したとき（2.2）と、現在地に 1 行書いたときと、§2.4 の 6 で未解決事項に 1 行書いたときだけ含める。現在地に書くなら、工程の節（例: ERP の「v4 移行」）に
   当てた版・ADR・まだ当てていない版・push の状態の 1 行にする（ERP の v4.1 は当て札が「既に在る」だけで、この 1 行のために含めた）:

   ```bash
   git -C <vault> commit -m "<name>: template <版> を当てる（ADR-<番号>）" -- projects/<name>/PROCESS.md projects/<name>/DECISIONS.md projects/<name>/MASTER.md
   # 当て札で直したときだけ足す: projects/<name>/LEARNINGS.md projects/<name>/MASTER_archive.md projects/<name>/GLOSSARY.md projects/<name>/tasks/_LEDGER.md
   git -C <code> commit -m "entry: template <版> を当てる（vault ADR-<番号>）" -- CLAUDE.md AGENTS.md <§2.4 で足した・置き換えたパス>
   # §2.4 で足したパスは、先に git -C <code> add -- <path>
   # commit の後、§2.4 の 4 の確かめ（status と rev-parse）を行う
   ```

   `MASTER_archive.md` を新しく作ったときは、commit の前に `git -C <vault> add -- projects/<name>/MASTER_archive.md` を流す（未追跡のパスは commit のパスに書いても入らず、commit ごと失敗する）。§2.4 で足したパスも同じく、commit の前に `git -C <code> add -- <path>` を流す。

   **push はオーナーに聞いてから。**
4. もう 1 回 `node <template>/scripts/drift.mjs --vault <vault>`（画面だけ）を走らせ、このプロジェクトの行の「当てた版」が `<版>`、「食い違い」が空になったことを確かめる

## 戻し方

当てた commit が触った工程の層のパス（当てる先のファイル。追記の文書（DECISIONS・LEARNINGS・MASTER_archive・tasks/_LEDGER）を除く）だけを、当てる前の commit から checkout する。
タグや commit へ丸ごと戻さない（並行トラックの commit も消える。MIGRATE_v4 の戻し方と同じ考え方）。`<vc>`・`<cc>` は vault とコード repo の当てた commit。

1. 当てた commit が触ったパスを出し、そこに当てた後の commit が乗っていないかを見る（ここではまだ何も戻さない）:

   ```bash
   git -C <vault> show --name-only --format= <vc>
   git -C <code> show --name-status --format= <cc>   # A（足した）は 2 で checkout から外して git rm、M は checkout
   git -C <vault> log --oneline <vc>..HEAD -- <1 行目で出た vault のパス（追記の文書（DECISIONS・LEARNINGS・MASTER_archive・tasks/_LEDGER）を除く）>
   git -C <code> log --oneline <cc>..HEAD -- <2 行目で出たパス>
   ```

   `log` に commit が出たら、戻した後に当て直すかを先に決める
2. 1 で出たパスだけを戻す（当てた commit が MASTER を触っていなければ MASTER は戻さない。締めのたびに書き直される現在地が消える）:

   ```bash
   git -C <vault> checkout <vc>^ -- <1 で出た vault のパス（追記の文書（DECISIONS・LEARNINGS・MASTER_archive・tasks/_LEDGER）を除く）>
   git -C <code> checkout <cc>^ -- <1 で出たコード repo のパス>
   # §2.4 で足したパス（当てる前に無かったもの）は checkout できないので、上の checkout のパスから外し、git -C <code> rm -- <path> で消す
   ```

   追記の文書は checkout で戻さない（当てた後の追記が消える）。LEARNINGS の規約の節、DECISIONS の STD-*、`tasks/_LEDGER.md` の冒頭の規約は手で戻す。MASTER は 2 の checkout で当てる前に戻り、`MASTER_archive.md` へ移した行も MASTER に戻る（archive の写しは消さない。同じ行が両方にあってよい）。

- ADR は消さず（追記の文書から行を消さない）、次の見出しの ADR を 1 本足す。drift はこの見出しがあると、その版を「当てた版」から外す:

  ```
  ADR-<番号>: template <版> の当て込みを戻す（<日付>）
  ```

- PROCESS の `template_version` は checkout で `<前の版>` に戻る。戻っていなければ手で戻す
- commit はパスを指定する（4 の 3 と同じ）

## 中断・再開

commit の前に止まったら、restore の前に、0 の 4 でオーナーが残してよいとした未コミットの変更があれば退避する。`git -C <vault> restore -- projects/<name>/PROCESS.md projects/<name>/MASTER.md projects/<name>/DECISIONS.md projects/<name>/LEARNINGS.md projects/<name>/tasks/_LEDGER.md` と `git -C <code> restore -- CLAUDE.md AGENTS.md` で戻す。
`MASTER_archive.md` を新しく作っていたらこのように消す（`rm <vault>/projects/<name>/MASTER_archive.md`。未追跡なので restore では消えない）。既に追跡されている `MASTER_archive.md` に追記していたら、restore のパスに `projects/<name>/MASTER_archive.md` を足す。GLOSSARY を直していたら restore のパスに `projects/<name>/GLOSSARY.md` を足す。その後 0 からやり直し、退避した変更を戻す。
§2.4 で足したパスは未追跡なので `rm <code>/<path>` で消し（4 の `git add` の後に止まったときは `git -C <code> rm -f -- <path>`）、置き換えたパスは `git -C <code> restore --staged --worktree -- <path>` で戻す。
vault だけ commit 済みなら（drift の行は当たったように見える）、`git -C <code> status --short -- CLAUDE.md AGENTS.md <§2.4 で足した・置き換えたパス>` を見て、4 の 3 のコード repo の commit から続ける。
両方 commit 済みなら、4 の 4（drift の行）で当たったかを確かめ、当たっていればやり直さない。
