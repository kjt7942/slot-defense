import test from 'node:test';
import assert from 'node:assert/strict';
import { fight } from '../web/engine/battle.mjs';

const unit = (kind, extra = {}) => ({ id: 1, cls: 'pr', kind, fused: ['sw', 'bw', 'st'], lv: 5, evo: '', x: 1, y: 0, tr: [], fusionPower: { hp: 800, atk: 40 }, ...extra });
const enemies = [{ id: 'e1', y: 0, hpScale: 8 }, { id: 'e1', y: 0, hpScale: 8 }];
const run = (units, prismSkills) => fight({ units, enemies, prismSkills, maxTicks: 600 });

test('prism saint heals the whole squad only under the new rules', () => {
  const squad = [unit('saint'), unit('guardian', { id: 2, x: 3, hpx: 40 })];
  assert.ok(run(squad, true).events.some(e => e.type === 'heal' && e.id === 2));
  assert.ok(!run(squad, false).events.some(e => e.type === 'heal'));
});

test('prism movement and attack skills change the fight; old saves keep the old rules', () => {
  for (const kind of ['ranger', 'archmage', 'dragoon', 'guardian']) {
    const before = run([unit(kind)], false), after = run([unit(kind)], true);
    assert.notDeepEqual(after.events, before.events, kind);
    assert.deepEqual(run([unit(kind)], undefined).events, before.events, kind);
  }
});

test('rules 7 adds inherited splash and pierce on top of prism skills; rules 6 replays as before', () => {
  const crowd = Array.from({ length: 6 }, () => ({ id: 'e1', y: 0, hpScale: 8 }));
  const go = (kind, tr, rules) => fight({ units: [unit(kind, { tr })], enemies: crowd, prismSkills: true, roam: true, bigBodies: true, rules, maxTicks: 600 });
  for (const [kind, trait] of [['ranger', 'splash'], ['dragoon', 'splash'], ['archmage', 'pierce']]) {
    assert.deepEqual(go(kind, [trait], 6).events, go(kind, [], 6).events, kind);
    assert.notDeepEqual(go(kind, [trait], 7).events, go(kind, [], 7).events, kind);
  }
});
