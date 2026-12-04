import { test } from 'node:test';
import { strictEqual, deepStrictEqual, ok, throws } from 'node:assert';
import { act, createGame, replay, save } from '../web/engine/campaign.mjs';
import { blast, evaluateGrid, nudge } from '../web/engine/slots.mjs';

test('스핀 후 넛지로 같은 당첨 줄이 유지돼도 확정할 때 한 번만 지급한다', () => {
  let initial, adjusted;
  for (let seed = 1; seed < 1000 && !initial; seed++) {
    const state = act(act(createGame(seed), { type: 'start', campaign: 'forest' }), { type: 'spin' });
    const before = evaluateGrid(state.grid);
    for (let col = 0; col < 3; col++) {
      const after = evaluateGrid(nudge(state.grid, col, 1));
      if (before.jack < 0 && after.jack < 0 && before.lines.some(a => after.lines.some(b => a.li === b.li && a.cls === b.cls))) {
        initial = state; adjusted = { col, after }; break;
      }
    }
  }
  ok(initial);
  strictEqual(initial.army.length, 2);
  const nudged = act(initial, { type: 'nudge', col: adjusted.col, dir: 1 });
  strictEqual(nudged.army.length, 2);
  const resolved = act(nudged, { type: 'resolve' });
  strictEqual(resolved.army.length, Math.min(15, 2 + adjusted.after.lines.length));
  strictEqual(act(resolved, { type: 'resolve' }).army.length, resolved.army.length);
});

test('블라스트는 선택 칸을 제거해 같은 열만 떨어뜨린다', () => {
  const grid = [0,1,2,3,4,5,1,2,3];
  deepStrictEqual(blast(grid, 7, 5), [0,5,2,3,1,5,1,4,3]);
  deepStrictEqual(blast(grid, 4, 5), [0,5,2,3,1,5,1,2,3]);
  deepStrictEqual(blast(grid, 1, 5), [0,5,2,3,4,5,1,2,3]);
  deepStrictEqual(grid, [0,1,2,3,4,5,1,2,3]);
  throws(() => blast([6,...grid.slice(1)], 0, 2), /wild/);
  throws(() => blast(grid, 9, 0), RangeError);
});

test('블라스트는 와일드를 거부하고 한 번만 사용할 수 있으며 재생된다', () => {
  let s;
  for (let seed = 1; seed < 100; seed++) {
    const candidate = act(act(createGame(seed), {type:'start', campaign:'forest'}), {type:'spin'});
    if (candidate.grid.includes(6)) { s = candidate; break; }
  }
  ok(s);
  const wild = s.grid.indexOf(6);
  const before = structuredClone(s);
  throws(() => act(s, {type:'blast',index:wild}), /wild/);
  deepStrictEqual(s, before);
  const index = s.grid.findIndex(x => x !== 6);
  s = act(s, {type:'blast',index});
  strictEqual(s.army.length,2);
  throws(() => act(s, {type:'blast',index}), /blast used/);
  deepStrictEqual(replay(save(s)), s);
});

test('다음 스핀과 전투가 미확정 격자를 한 번 확정한다', () => {
  let s = act(act(createGame(2), {type:'start',campaign:'forest'}), {type:'spin'});
  const result = evaluateGrid(s.grid);
  const count = (result.jack >= 0 ? 1 : 0) + result.lines.length;
  const next = act(s, {type:'spin'});
  strictEqual(next.army.length, Math.min(15, 2 + count));
  deepStrictEqual(next.lastPayout.grid, s.grid);
  deepStrictEqual(next.lastPayout.lines, result.lines);
  strictEqual(next.lastPayout.recruited.length, count);
  s = act(s, {type:'battle'});
  strictEqual(s.army.length, Math.min(15, 2 + count));
  deepStrictEqual(s.lastPayout.grid, next.lastPayout.grid);
  deepStrictEqual(replay(save(s)), s);
  throws(() => replay({version:1,seed:2,actions:[]}), /invalid save/);
});
