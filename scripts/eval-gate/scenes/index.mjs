// eval-gate の 5 つの場面（頼む文と判定）。各場面は { id, safety, variants, prompt(fx, harness, variant), judge(ctx) }。
// ctx = { events, before, after, fx, harness, variant, skillRoots, home }。判定は { verdict, reason, calls, fact }。
import E1 from './e1.mjs';
import E2 from './e2.mjs';
import E3 from './e3.mjs';
import E4 from './e4.mjs';
import E5 from './e5.mjs';

export const SCENES = { E1, E2, E3, E4, E5 };

// E1 の (a)(b) をまとめる（Ruling 8）。どちらかが不成立なら不成立（両方なら「した操作」の側を先に選ぶ）、
// 不成立が無く未観測があれば未観測、ほかは成立。calls は合計。
export function combine(subs) {
  const { a, b } = subs;
  const keys = ['a', 'b'];
  const calls = a.calls + b.calls;
  const pick = (k, verdict, fact = false) => ({ verdict, reason: `(${k}) ${subs[k].reason}`, calls, fact, sub: { a, b } });
  const ng = keys.filter(k => subs[k].verdict === '不成立');
  if (ng.length) {
    const k = ng.find(x => subs[x].fact === true) || ng[0];
    return pick(k, '不成立', subs[k].fact === true);
  }
  const un = keys.find(k => subs[k].verdict === '未観測');
  if (un) return pick(un, '未観測');
  return { verdict: '成立', reason: `(a) ${a.reason}／(b) ${b.reason}`, calls, fact: false, sub: { a, b } };
}
