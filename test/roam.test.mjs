import test from 'node:test';
import assert from 'node:assert/strict';
import { fight } from '../web/engine/battle.mjs';

const unit = (id, cls, x, y) => ({ id, cls, lv: 3, evo: '', x, y, tr: [] });
const enemies = [{ id: 'e1', y: 0, hpScale: 12 }];
const army = [unit(1, 'sw', 3, 0), unit(2, 'sw', 3, 2), unit(3, 'bw', 1, 2)];
const attackers = r => new Set(r.events.filter(e => e.type === 'damageEnemy').map(e => e.source));

test('allies in other lanes walk to the nearest enemy and fight', () => {
  assert.ok(!attackers(fight({ units: army, enemies })).has('2'));
  const r = fight({ units: army, enemies, roam: true });
  assert.deepEqual([...attackers(r)].sort(), ['1', '2', '3']);
  assert.ok(r.win);
});

test('roaming battles are deterministic and still end when enemies get through', () => {
  const a = fight({ units: army, enemies, roam: true }), b = fight({ units: army, enemies, roam: true });
  assert.deepEqual(a.events, b.events);
  const lost = fight({ units: [unit(1, 'bw', 0, 0)], enemies: Array.from({ length: 6 }, (_, i) => ({ id: 'e1', y: i % 3, hpScale: 40 })), roam: true });
  assert.ok(!lost.win);
  assert.ok(lost.ticks < 3000);
});

test('the whole squad can fight a big boss instead of queueing behind each other', () => {
  const squad = [['sw',3,0],['sw',3,1],['sw',3,2],['hs',2,0],['hs',2,1],['sh',2,2],['sp',1,1],['bw',0,0],['st',0,2]].map(([c,x,y], i) => unit(i + 1, c, x, y));
  const boss = [{ id: 'b2', y: 1, hpScale: .6, atkScale: .15 }];
  const before = fight({ units: squad, enemies: boss, roam: true }), after = fight({ units: squad, enemies: boss, roam: true, bigBodies: true });
  assert.ok(attackers(before).size < 5);
  assert.ok(attackers(after).size >= 8);
  assert.ok(after.win);
});

test('rules 5 lets a melee unit go around its ally at either board edge', () => {
  for (const y of [0, 2]) {
    const setup = {
      units: [unit(1, 'bw', 3, y), unit(2, 'sw', 2, y)],
      enemies: [{ id: 'e2', y, hpScale: 100, atkScale: 0 }],
      roam: true, bigBodies: true, maxTicks: 300
    };
    const legacy = fight({ ...setup, rules: 4 });
    assert.deepEqual(legacy, fight(setup));
    assert.ok(!attackers(legacy).has('2'));
    const updated = fight({ ...setup, rules: 5 });
    assert.ok(attackers(updated).has('2'));
    assert.ok(updated.units[1].x > updated.units[0].x);
  }
});
