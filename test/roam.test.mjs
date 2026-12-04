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
