import test from 'node:test';
import assert from 'node:assert/strict';
import { fight } from '../web/engine/battle.mjs';
import { EVO_SKILLS, EVO } from '../web/engine/data.mjs';

const unit = (cls, evo, extra = {}) => ({ id: 1, cls, evo, lv: 8, x: 3, y: 1, tr: [], ...extra });
const go = (units, enemies, rules) => fight({ units, enemies, roam: true, bigBodies: true, prismSkills: true, rules, maxTicks: 900 });
const crowd = ids => ids.map((id, i) => ({ id, y: i % 3, hpScale: 3, atkScale: 3 }));

test('every evolution has its own skill and it changes the fight only from rules 8', () => {
  const keys = Object.entries(EVO).flatMap(([c, v]) => Object.keys(v).map(k => `${c}_${k}`));
  assert.deepEqual(Object.keys(EVO_SKILLS).sort(), keys.sort());
  const foes = crowd(['j1', 'e3', 'e4', 'e5', 'e8']);
  for (const key of keys) {
    const [cls, evo] = key.split('_');
    // 곁에서 다치는 전열 동료가 있어야 치료·보호 스킬이 드러난다.
    const squad = [unit(cls, evo), unit('sw', '', { id: 2, x: 3, y: 1.6, hpx: 60 })];
    assert.deepEqual(go(squad, foes, 7).events, go(squad, foes, 6).events, key);
    assert.notDeepEqual(go(squad, foes, 8).events, go(squad, foes, 7).events, key);
  }
});

test('burn damages over time', () => {
  assert.ok(go([unit('st', 'a')], crowd(['e8']), 8).events.some(e => e.type === 'damageEnemy' && e.source === 'burn'));
});
