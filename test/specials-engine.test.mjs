import { test } from 'node:test';
import { deepStrictEqual, strictEqual, ok } from 'node:assert';
import { fight } from '../web/engine/battle.mjs';
import { act, createGame } from '../web/engine/campaign.mjs';

const soldier = (id,x,y) => ({id,cls:'sh',lv:8,evo:'b',x,y});
const event = (r,type,source) => r.events.filter(e=>e.type===type && (!source || e.source===source));

test('수풀 피해 감소와 해당 퍽', () => {
  const config={units:[soldier(1,3,0)],enemies:[{id:'e2',y:0,hpScale:20,atkScale:10}],maxTicks:200};
  const terrain = Array.from({length:8}, (_,x) => ({type:'bush',x,y:0}));
  const base = fight(config);
  const bush = fight({...config, terrain});
  const perk = fight({...config, terrain, perks:['bush']});
  ok(event(base,'damageUnit','e2')[0].amount>event(bush,'damageUnit','e2')[0].amount);
  ok(event(bush,'damageUnit','e2')[0].amount>event(perk,'damageUnit','e2')[0].amount);
});

test('가시 함정은 1초 전 예고하며 면역과 적 피해 퍽을 적용한다', () => {
  const config={units:[soldier(1,3,0)],enemies:[{id:'e1',y:0,hpScale:50}],terrain:Array.from({length:8},(_,x)=>({type:'trap',x,y:0})),maxTicks:80};
  const base=fight(config), perk=fight({...config,perks:['trapImmune','trapEnemies']});
  ok(event(base,'damageUnit','trap').length); strictEqual(event(perk,'damageUnit','trap').length,0);
  ok(event(perk,'damageEnemy','trap').length);
  strictEqual(base.events.find(e=>e.type==='telegraph' && e.kind==='trap').at - base.events.find(e=>e.type==='telegraph' && e.kind==='trap').tick,10);
});

test('용암은 지속 피해와 공격 증가를 주고 각 퍽이 이를 바꾼다', () => {
  const config={units:[soldier(1,3,0)],enemies:[{id:'e1',y:0,hpScale:50}],terrain:Array.from({length:8},(_,x)=>({type:'lava',x,y:0})),maxTicks:500};
  const base=fight(config), perk=fight({...config,perks:['lavaImmune','lavaAttack']});
  ok(event(base,'damageUnit','lava').length); strictEqual(event(perk,'damageUnit','lava').length,0);
  ok(event(perk,'damageEnemy','1')[0].amount > event(base,'damageEnemy','1')[0].amount);
});

for (const [id,kind] of [['j1','smash'],['b1','line'],['j2','charge'],['b2','fireball'],['x3m','area'],['x3k','area']]) test(`보스 ${id}의 ${kind} 패턴`, () => {
  const result=fight({units:[soldier(1,3,0),soldier(2,2,0),soldier(3,3,1)],enemies:[{id,y:0,hpScale:10,atkScale:.1}],maxTicks:1800});
  const hit=result.events.find(e=>e.type==='bossAttack' && e.enemy===id && e.kind===kind);
  ok(hit,`${id} 패턴 실행`);
  strictEqual(hit.source, id);
  ok(hit.targets.length > 0);
  const damage = event(result, 'damageUnit', id).filter(e => e.tick === hit.tick);
  deepStrictEqual(hit.targets.map(u => u.id), damage.map(e => e.id));
  const frame = result.events.find(e => e.type === 'frame' && e.tick === hit.tick);
  for (const target of hit.targets) {
    const unit = frame.units.find(u => u.id === target.id);
    deepStrictEqual(target, { id: unit.id, x: unit.x + (kind === 'charge' ? 100 : 0), y: unit.y });
  }
  if (kind === 'line' || kind === 'area') {
    const warning = result.events.find(e => e.type === 'telegraph' && e.enemy === id);
    strictEqual(warning.at - warning.tick, 10);
    const area = kind === 'line' ? { kind, y: warning.y } : { kind, x: warning.x, y: warning.y, width: 2, height: 2 };
    deepStrictEqual(hit.area, area);
  } else {
    strictEqual(hit.area, undefined);
  }
});

for (const id of ['x3m', 'x3k']) test(`규칙 5의 ${id}는 전장 오른쪽의 아군도 맞힌다`, () => {
  const setup = {
    units: [{ id: 1, cls: 'sh', x: 3, y: 1 }],
    enemies: [{ id, y: 1, hpScale: .336, atkScale: 1.68 }],
    roam: true, bigBodies: true, maxTicks: 200
  };
  const legacy = fight({ ...setup, rules: 4 });
  const updated = fight({ ...setup, rules: 5 });
  deepStrictEqual(event(legacy, 'bossAttack', id)[0].targets, []);
  strictEqual(event(legacy, 'damageUnit', id).length, 0);
  const hit = event(updated, 'bossAttack', id)[0];
  strictEqual(hit.targets[0].id, 1);
  ok(hit.targets[0].x >= 500);
  ok(hit.area.x + hit.area.width > Math.floor(hit.targets[0].x / 100));
  strictEqual(event(updated, 'damageUnit', id)[0].tick, hit.tick);
});

test('흡수 할인 퍽은 다음 스핀에만 적용된다', () => {
  let s=act(createGame(8),{type:'start',campaign:'forest'}); s.perks.push('absorbDiscount');
  s=act(s,{type:'absorb',source:1,target:2}); const gold=s.gold;
  s=act(s,{type:'spin'}); strictEqual(gold-s.gold,13); strictEqual(s.discount,false);
});

test('첫 꽝 환급은 한 웨이브에 한 번이고 연쇄 당첨은 추가 소환한다', () => {
  let miss, hit;
  for (let seed=1;seed<100 && (!miss || !hit);seed++) {
    const s=act(createGame(seed),{type:'start',campaign:'forest'});
    const trial=act(act(s,{type:'spin'}),{type:'resolve'});
    if(trial.army.length===s.army.length && !miss) miss=s;
    if(trial.army.length>s.army.length && !hit) hit={s,trial};
  }
  ok(miss && hit); miss.perks.push('refund');
  const refunded=act(act(miss,{type:'spin'}),{type:'resolve'}); strictEqual(refunded.gold,miss.gold); strictEqual(refunded.refunded,true);
  hit.s.perks.push('chain'); hit.s.lastWin=hit.trial.army[hit.s.army.length].cls;
  const chained=act(act(hit.s,{type:'spin'}),{type:'resolve'}); strictEqual(chained.army.length,hit.trial.army.length+1);
});
