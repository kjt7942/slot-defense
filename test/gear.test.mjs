import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, replay, save } from '../web/engine/campaign.mjs';
import { GEAR, GEAR_IDS, gearFree } from '../web/engine/gear.mjs';
import { CAMPAIGNS } from '../web/engine/campaigns.mjs';
import { EVO_SKILLS } from '../web/engine/data.mjs';
import { buildUnit, fight } from '../web/engine/battle.mjs';

const clear = (wave, rules) => {
  const s = act(createGame(5), { type: 'start', campaign: 'forest' });
  s.wave = wave;
  for (const k in s.training) s.training[k] = 30;
  s.army = s.army.map((u, i) => ({ ...u, lv: 8, x: 3, y: i }));
  return act(s, { type: 'battle', rules });
};
const grades = s => s.lastBattle.loot.map(l => GEAR[l.id].grade);

test('모든 전장에 레어 3개와 보물 1개가 있고 스킬 이름이 유효하다', () => {
  for (const c of CAMPAIGNS) {
    const own = GEAR_IDS.filter(id => GEAR[id].from === c.id).map(id => GEAR[id].grade).sort();
    assert.deepEqual(own, ['rare', 'rare', 'rare', 'treasure'], c.id);
  }
  for (const id of GEAR_IDS) if (GEAR[id].skill) assert.ok(EVO_SKILLS[GEAR[id].skill], id);
});

test('rules 10: 웨이브는 일반, 보스는 레어, 최종 보스는 보물을 준다', () => {
  assert.deepEqual(grades(clear(1, 10)), ['common']);
  assert.deepEqual(grades(clear(5, 10)), ['rare', 'common']);
  const last = clear(10, 10);
  assert.ok(last.lastBattle.win);
  assert.deepEqual(grades(last), ['treasure', 'rare', 'common']);
  assert.equal(last.bag.demon_crown, 1);
  assert.equal(clear(5, 9).bag, undefined);
});

test('장착은 보유 수량만큼만 되고, 흡수한 병사의 장비는 돌아오며 저장을 재생한다', () => {
  let s = act(createGame(5), { type: 'start', campaign: 'forest' });
  s = act(s, { type: 'battle', rules: 10 });
  const id = s.lastBattle.loot[0].id, slot = GEAR[id].slot, [a, b] = s.army;
  s = act(s, { type: 'equip', id: a.id, gear: id });
  assert.equal(gearFree(s, id), 0);
  assert.throws(() => act(s, { type: 'equip', id: b.id, gear: id }), /no gear/);
  assert.deepEqual(replay(save(s)), s);
  assert.equal(gearFree(act(s, { type: 'absorb', source: a.id, target: b.id }), id), 1);
  assert.equal(gearFree(act(s, { type: 'unequip', id: a.id, slot }), id), 1);
});

test('장비는 능력치와 스킬에 반영된다', () => {
  const unit = { id: 1, cls: 'sw', lv: 1, x: 3, y: 0 };
  const worn = { ...unit, gear: { weapon: 'void_sword', armor: 'dragon_scale' } };
  const plain = buildUnit(unit), geared = buildUnit(worn);
  assert.ok(geared.atk > plain.atk && geared.mhp > plain.mhp && geared.def > plain.def);
  assert.deepEqual(geared.skills, ['sw_a']);
  const hit = u => fight({ units: [u], enemies: [{ id: 'e5', y: 0 }], roam: true, rules: 10 });
  assert.ok(hit(worn).ticks < hit(unit).ticks);
});
