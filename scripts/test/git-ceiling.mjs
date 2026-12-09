// scripts/test/git-ceiling.mjs
// 試験の git が、一時フォルダより上にある git の repo を見つけないようにする（v4.10 Task 1b）。
// この PC はホームの C:/Users/Lenovo が git の repo で、os.tmpdir() はその中にある。一時の repo の .git が負荷の中で一瞬
// 見えないと、git が上へたどってホームの repo に書いた（2026-11-23。controller が戻した）。git は GIT_CEILING_DIRECTORIES の
// フォルダの中へは上がらない。子のプロセスは process.env を受け継ぐ。一時フォルダで git を回す試験のファイルは、最初にこれを import する。
import fs from 'node:fs';
import os from 'node:os';

process.env.GIT_CEILING_DIRECTORIES = fs.realpathSync.native(os.tmpdir());
