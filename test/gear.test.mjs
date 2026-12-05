import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, act, replay, save } from '../web/engine/campaign.mjs';
import { GEAR, GEAR_IDS, gearFree, fits, autoPlan, misfits } from '../web/engine/gear.mjs';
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

test('병종 제한: 장신구는 누구나, 모든 병종은 부위마다 일반 장비가 있다', () => {
  for (const cls of ['sw','bw','sh','st','sp','hs']) for (const slot of ['weapon','armor','tome','skill'])
    assert.ok(GEAR_IDS.some(id => GEAR[id].slot === slot && GEAR[id].grade === 'common' && fits({ cls }, id)), cls + slot);
  for (const id of GEAR_IDS) assert.equal(!GEAR[id].cls, GEAR[id].slot === 'accessory', id);
  assert.ok(fits({ cls:'pr', fused:['sw','sh','st'] }, 'crystal_staff') && !fits({ cls:'bw' }, 'void_sword'));
});

test('옛 착용 기록은 재생하되 refit으로 돌려놓고, 자동 장착은 맞는 빈 칸만 채운다', () => {
  let s = act(createGame(5), { type: 'start', campaign: 'forest' });
  s.bag = { void_sword: 1, maple_bow: 1, rusty_sword: 1, copper_ring: 3 };
  const [sw, bw] = s.army;
  assert.throws(() => act(s, { type: 'equip', id: bw.id, gear: 'void_sword', rules: 11 }), /wrong class/);
  const old = act(s, { type: 'equip', id: bw.id, gear: 'void_sword' });
  assert.ok(misfits(old));
  assert.equal(gearFree(act(old, { type: 'refit' }), 'void_sword'), 1);
  for (const p of autoPlan(s)) s = act(s, { type: 'equip', ...p, rules: 11 });
  assert.deepEqual(s.army.find(u => u.id === sw.id).gear, { weapon: 'void_sword', accessory: 'copper_ring' });
  assert.deepEqual(s.army.find(u => u.id === bw.id).gear, { weapon: 'maple_bow', accessory: 'copper_ring' });
  assert.deepEqual(autoPlan(s), []);
});

test('rules 12: 장비 전력만큼 뒤 전장의 적이 강해지고 가을 숲은 그대로다', () => {
  const firstHp = (campaign, rules) => {
    const s = act(createGame(7), { type: 'start', campaign });
    const frame = act(s, { type: 'battle', rules }).lastBattle.events.find(e => e.type === 'frame');
    return frame.enemies[0].mhp;
  };
  assert.equal(firstHp('forest', 12), firstHp('forest', 11));
  assert.ok(Math.abs(firstHp('void', 12) / firstHp('void', 11) - 1.7) < .02);
});

test('rules 13: 뒤 전장일수록 더 강해지고 가을 숲은 그대로다', () => {
  const firstHp = (campaign, rules) => {
    const s = act(createGame(7), { type: 'start', campaign });
    return act(s, { type: 'battle', rules }).lastBattle.events.find(e => e.type === 'frame').enemies[0].mhp;
  };
  assert.equal(firstHp('forest', 13), firstHp('forest', 12));
  assert.ok(Math.abs(firstHp('void', 13) / firstHp('void', 12) - 3) < .02);
});
