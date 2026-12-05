import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, replay, save } from '../web/engine/campaign.mjs';

const go = (s, campaign) => act(s, { type: 'start', campaign, resume: true, rules: 6 });

test('나뉘어 있던 골드를 한 번 합치고, 이후 전장 이동·재도전에도 유지한다', () => {
  let s = act(go(createGame(3), 'forest'), { type: 'battle', rules: 12 });
  const forest = s.gold;
  s = go(s, 'dungeon');
  s = act(s, { type: 'shareGold' });
  assert.equal(s.gold, forest + 450);
  assert.equal(act(s, { type: 'shareGold' }).gold, s.gold);
  const total = s.gold;
  assert.equal(go(s, 'forest').gold, total);
  assert.equal(go(s, 'volcano').gold, total);
  assert.equal(go(go(s, 'forest'), 'dungeon').gold, total);
  assert.deepEqual(replay(save(go(s, 'forest'))), go(s, 'forest'));
  const done = structuredClone(go(s, 'forest'));
  done.wave = 11;
  assert.equal(go(go(done, 'dungeon'), 'forest').gold, total);
});

test('다이아는 전장을 옮겨도 그대로다', () => {
  const s = go(createGame(3), 'forest');
  s.gem = 17;
  assert.equal(go(s, 'dungeon').gem, 17);
  assert.equal(go(go(s, 'dungeon'), 'forest').gem, 17);
});
