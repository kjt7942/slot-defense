import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { createGame, act, save, replay, spinPrice } from '../web/engine/campaign.mjs';

const start = seed => act(createGame(seed), { type: 'start', campaign: 'forest' });
const battle = (state, rules) => act(state, { type: 'battle', rules }).lastBattle;

test('초반 단독 병사의 생존 여유가 늘고 기존 전투 기록은 유지된다', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const s = start(seed);
    s.wave = 2;
    s.army = s.army.filter(u => u.cls === 'sw');
    const old = battle(s, 13), next = battle(s, 14);
    assert.ok(next.win);
    assert.ok(next.units[0].hp > old.units[0].hp, `seed ${seed}`);
  }
  let s = start(7);
  s = act(s, { type: 'battle', rules: 13 });
  assert.deepEqual(replay(save(s)), s);
  s = act(s, { type: 'battle', rules: 14 });
  assert.deepEqual(replay(save(s)), s);
});

test('중반 밀집 공세와 여유 웨이브가 교차하고 보스는 따로 등장한다', () => {
  const spawnTicks = wave => {
    const s = start(1); s.wave = wave;
    return battle(s, 14).events.filter(e => e.type === 'spawn').map(e => e.tick);
  };
  for (const wave of [6, 8]) assert.equal(spawnTicks(wave)[1] - spawnTicks(wave)[0], 10);
  for (const wave of [4, 7, 9]) assert.equal(spawnTicks(wave)[1] - spawnTicks(wave)[0], 20);
  for (const wave of [5, 10]) {
    const ticks = spawnTicks(wave);
    assert.equal(ticks.at(-1) - ticks.at(-2), 25);
  }
  const s = start(1); s.wave = 8;
  assert.equal(battle(s, 13).win, true);
  assert.equal(battle(s, 14).win, false);
});

test('여러 시드에서 기본 모집 전략으로 숲을 진행할 수 있다', () => {
  for (let seed = 1; seed <= 12; seed++) {
    let s = start(seed);
    for (let attempts = 0; !s.cleared.forest && attempts < 20; attempts++) {
      for (let i = 0; i < 3 && s.gold >= spinPrice(s); i++) s = act(s, { type: 'spin' });
      s = act(s, { type: 'battle', rules: 14 });
      if (s.offer) s = act(s, { type: 'perk', perk: s.offer[0] });
      if (s.coreOffer) s = act(s, { type: 'core', core: s.coreOffer[0], rules: 6 });
    }
    assert.ok(s.cleared.forest, `seed ${seed}`);
  }
});
