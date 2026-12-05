import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act } from '../web/engine/campaign.mjs';

const clear = (wave, rules) => {
  let s = act(createGame(5), { type: 'start', campaign: 'forest' });
  s.wave = wave;
  for (const k in s.training) s.training[k] = 30;
  s.army = s.army.map((u, i) => ({ ...u, lv: 8, x: 3, y: i }));
  return act(s, { type: 'battle', rules });
};

test('rules 9: 보스를 잡으면 골드·다이아·넛지를 더 준다', () => {
  const old = clear(5, 8), now = clear(5, 9);
  assert.ok(now.lastBattle.win);
  const bonus = now.lastBattle.bossReward;
  assert.equal(now.gold - old.gold, bonus.gold);
  assert.equal(now.gem - old.gem, 5);
  assert.equal(now.nudges - old.nudges, 2);
  assert.equal(old.lastBattle.bossReward, undefined);
  assert.equal(clear(4, 9).lastBattle.bossReward, undefined);
});
