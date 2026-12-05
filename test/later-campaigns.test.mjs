import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act } from '../web/engine/campaign.mjs';
import { CAMPAIGNS } from '../web/engine/campaigns.mjs';
import { ENEMIES } from '../web/engine/data.mjs';

test('전장 10곳의 적이 모두 정의되어 있고 전투를 시작할 수 있다', () => {
  assert.equal(CAMPAIGNS.length, 10);
  for (const c of CAMPAIGNS) {
    for (const id of [...c.normals, c.mid, c.boss, c.minion].filter(Boolean)) assert.ok(ENEMIES[id], `${c.id}:${id}`);
    for (const wave of [1, 5, 10]) {
      const s = act(createGame(7), { type: 'start', campaign: c.id });
      s.wave = wave;
      assert.ok(act(s, { type: 'battle', rules: 8 }).lastBattle, `${c.id} ${wave}`);
    }
  }
});
