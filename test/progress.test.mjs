import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, replay, save } from '../web/engine/campaign.mjs';

const start = (s, campaign, resume = true) => act(s, { type: 'start', campaign, resume });
// 승리하는 전투 두 번으로 가을 숲을 3웨이브까지 진행한다.
function advanced() {
  let s = start(createGame(3), 'forest');
  s.cleared.forest = true;
  s = act(s, { type: 'battle', rules: 4 });
  s = act(s, { type: 'battle', rules: 4 });
  return s;
}
const run = s => ({ wave: s.wave, gold: s.gold, castle: s.castle, perks: s.perks, cores: s.cores, offer: s.offer, grid: s.grid, terrain: s.terrain, shop: s.shop });

test('each campaign keeps its own progress while the army is shared', () => {
  const forest = advanced();
  assert.equal(forest.wave, 3);
  let s = forest;
  const left = run(s);
  s = start(s, 'dungeon');
  assert.equal(s.wave, 1);
  assert.equal(s.gold, 450);
  assert.deepEqual(s.army, forest.army);
  s = act(s, { type: 'battle', rules: 4 });
  const dungeonWave = s.wave;
  s = start(s, 'forest');
  assert.deepEqual(run(s), left);
  s = start(s, 'dungeon');
  assert.equal(s.wave, dungeonWave);
});

test('a finished campaign restarts at wave 1, and old saves replay with the old rule', () => {
  let s = start(createGame(3), 'forest');
  s.wave = 11;
  s = start(s, 'dungeon');
  assert.equal(s.progress.forest, undefined);
  let old = act(createGame(3), { type: 'start', campaign: 'forest' });
  old = act(old, { type: 'battle' });
  old = act(old, { type: 'start', campaign: 'forest' });
  assert.equal(old.wave, 1);
  assert.equal(old.progress, undefined);
  const again = start(start(act(start(createGame(3), 'forest'), { type: 'battle', rules: 4 }), 'forest'), 'forest');
  assert.deepEqual(replay(save(again)), again);
});
