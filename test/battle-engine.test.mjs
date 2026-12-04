import { test } from 'node:test';
import { deepStrictEqual, strictEqual, ok } from 'node:assert';
import { fight } from '../web/engine/battle.mjs';

test('전투는 결정적이고 근접은 자기 줄만 공격한다', () => {
  const config = { units:[{ id:1, cls:'sw', lv:1, x:3, y:0 }], enemies:[{ id:'e1', y:1 }], maxTicks:400 };
  const a = fight(config), b = fight(config);
  deepStrictEqual(a,b);
  strictEqual(a.events.some(e => e.type === 'damageEnemy'),false);
  strictEqual(a.win,false);
});

test('원거리는 이웃 줄을 공격하고 적은 가장 앞 병사를 공격한다', () => {
  const config = { units:[{id:1,cls:'bw',lv:1,x:3,y:0},{id:2,cls:'sh',lv:1,x:3,y:1},{id:3,cls:'sh',lv:1,x:2,y:1}], enemies:[{id:'e3',y:1}], maxTicks:1000 };
  const result = fight(config);
  ok(result.events.some(e => e.type === 'damageEnemy' && e.source === '1'));
  strictEqual(result.events.find(e => e.type === 'damageUnit').id,2);
});

test('전투 프레임은 매 틱 실제 위치와 체력을 기록한다', () => {
  const result = fight({ units:[{id:1,cls:'bw',lv:1,x:3,y:0}], enemies:[{id:'e1',y:0}], maxTicks:400 });
  const frames = result.events.filter(event => event.type === 'frame');
  strictEqual(frames.length, result.ticks);
  strictEqual(frames[0].tick, 1);
  const last = frames.at(-1);
  strictEqual(last.units[0].x, result.units[0].x);
  strictEqual(last.units[0].hp, result.units[0].hp);
  strictEqual(last.enemies[0].hp, result.enemies[0].hp);
  ok(frames.some(frame => frame.enemies[0].x !== frames[0].enemies[0].x));
});
