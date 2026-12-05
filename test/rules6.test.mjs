import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, replay, save } from '../web/engine/campaign.mjs';

const start = (s, campaign) => act(s, { type: 'start', campaign, resume: true, rules: 6 });
// 병사를 모두 대기석으로 돌리고 약한 검병만 세워 지게 만든다.
function weak(wave) {
  const s = start(createGame(5), 'forest');
  s.army = [{ ...s.army[0], x: 0, y: 0 }];
  s.wave = wave;
  return s;
}

test('a defeat costs at most three hearts and an empty castle restarts at wave 1', () => {
  let s = act(weak(10), { type: 'battle', rules: 6 });
  assert.equal(s.lastBattle.win, false);
  assert.ok(s.lastBattle.castleDamage >= 1 && s.lastBattle.castleDamage <= 3);
  assert.equal(s.castle, 5 - s.lastBattle.castleDamage);
  assert.equal(s.wave, 10);
  s.castle = 1; s.blastUsed = true;
  s = act(s, { type: 'battle', rules: 6 });
  assert.equal(s.lastBattle.collapsed, true);
  assert.deepEqual([s.wave, s.castle, s.gold, s.army.length, s.blastUsed], [1, 5, 450, 1, false]);
});

test('older battle records keep the old castle rule', () => {
  const before = weak(10); before.castle = 1;
  const s = act(before, { type: 'battle', rules: 5 });
  assert.deepEqual([s.wave, s.castle], [10, 5]);
});

test('the core chosen after the last wave moves to the next campaign', () => {
  let s = start(createGame(5), 'forest');
  s.wave = 11; s.coreOffer = ['hourglass']; s.cleared.forest = true;
  s = act(s, { type: 'core', core: 'hourglass', rules: 6 });
  s = start(s, 'dungeon');
  assert.deepEqual(s.cores, ['hourglass']);
  assert.equal(s.nudges, 2);
  assert.equal(s.carryCore, undefined);
  s = start(s, 'forest');
  assert.deepEqual(s.cores, []);
  s = start(s, 'dungeon');
  assert.deepEqual(s.cores, ['hourglass']);
  const real = start(createGame(5), 'forest');
  assert.deepEqual(replay(save(real)), real);
});
