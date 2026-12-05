import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act } from '../web/engine/campaign.mjs';

const paid = grid => {
  let s = act(createGame(7), { type: 'start', campaign: 'forest', resume: true, rules: 6 });
  s = act(s, { type: 'spin' });
  s.grid = grid;
  return act(s, { type: 'resolve' });
};

test('rules 8: a paid result can still be nudged and only newly matched lines pay', () => {
  const s = paid([0, 0, 0, 1, 2, 1, 2, 1, 1]);
  assert.throws(() => act(s, { type: 'nudge', col: 2, dir: 1 }), /no pending spin/);
  // 셋째 열을 내리면 가운데 줄은 1,2,0, 아랫줄은 2,1,1, 윗줄은 0,0,1: 새 줄이 없다.
  const miss = act(s, { type: 'nudge', col: 2, dir: 1, rules: 8 });
  assert.equal(miss.nudges, s.nudges - 1);
  assert.equal(miss.army.length, s.army.length);
  assert.deepEqual(miss.lastPayout.lines, []);
  assert.throws(() => act(miss, { type: 'nudge', col: 2, dir: 1, rules: 8 }), /no nudge/);

  // 첫 열을 내리면 윗줄(3,3,3)은 깨지고 가운데 줄이 새로 맞는다.
  const next = act(paid([1, 3, 3, 3, 3, 4, 2, 0, 5]), { type: 'nudge', col: 0, dir: 1, rules: 8 });
  assert.ok(next.lastPayout.lines.length >= 1);
});

test('a result cannot be nudged again after a battle', () => {
  let s = paid([0, 0, 0, 1, 2, 1, 2, 1, 1]);
  const u = s.army[0];
  s = act(s, { type: 'move', id: u.id, x: 0, y: 0 });
  s = act(s, { type: 'battle', rules: 8 });
  if (s.offer || s.coreOffer) return;
  assert.throws(() => act(s, { type: 'nudge', col: 0, dir: 1, rules: 8 }), /no pending spin/);
});
