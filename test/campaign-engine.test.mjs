import { test } from 'node:test';
import { deepStrictEqual, strictEqual, throws, ok } from 'node:assert';
import { createGame, act, save, replay } from '../web/engine/campaign.mjs';

test('행동 기록만으로 같은 상태를 재생하고 잘못된 행동은 원본을 바꾸지 않는다', () => {
  let s=createGame(42); s=act(s,{type:'start',campaign:'forest'}); s=act(s,{type:'spin'});
  const index = s.grid.findIndex(symbol => symbol !== 6);
  s=act(s,{type:'blast',index});
  throws(()=>act(s,{type:'blast',index}));
  s=act(s,{type:'battle'}); deepStrictEqual(replay(save(s)),s);
  strictEqual(save(s).actions.length,4);
  ok(!('enemies' in s));
});

test('structuredClone 없는 환경에서 진행·저장·재생 및 전투 복제가 가능하다', t => {
  const start = { type: 'start', campaign: 'forest', resume: true };
  const battle = { type: 'battle', rules: 5 };
  const expected = act(act(createGame(2), start), battle);
  const record = JSON.parse(JSON.stringify(save(expected)));

  t.mock.method(globalThis, 'structuredClone', () => {});
  globalThis.structuredClone = undefined;
  const result = replay(record);
  deepStrictEqual(result, expected);
  deepStrictEqual(save(result), record);
  const next = act(result, { type: 'spin', optional: undefined });
  next.lastBattle.events[0].tick++;
  strictEqual(result.lastBattle.events[0].tick, expected.lastBattle.events[0].tick);
  deepStrictEqual(next.history.at(-1), { type: 'spin', optional: undefined });
});

test('새 캠페인은 병사를 유지하고 골드와 성 체력과 퍽을 초기화한다', () => {
  let s=act(createGame(1),{type:'start',campaign:'forest'}); s=act(s,{type:'spin'}); s=act(s,{type:'resolve'});
  const army=structuredClone(s.army); s=act(s,{type:'start',campaign:'dungeon'});
  deepStrictEqual(s.army,army); strictEqual(s.gold,450); strictEqual(s.castle,5); deepStrictEqual(s.perks,[]);
});

test('패배는 같은 웨이브를 재시도하고 재도전 보상은 절반이다', () => {
  let failed=act(createGame(1),{type:'start',campaign:'volcano'});
  for (const u of failed.army.slice(1)) { u.x=null; u.y=null; }
  failed=act(failed,{type:'battle'}); strictEqual(failed.lastBattle.win,false); strictEqual(failed.wave,1);
  strictEqual(failed.gold, 525);
  let normal=act(createGame(3),{type:'start',campaign:'forest'});
  let again=createGame(3); again.cleared.forest=true; again=act(again,{type:'start',campaign:'forest'});
  normal=act(normal,{type:'battle'}); again=act(again,{type:'battle'});
  strictEqual(normal.wave,2); strictEqual(again.wave,2);
  strictEqual(again.gold-450,Math.floor((normal.gold-450)/2));
  strictEqual(again.army[0].lv, normal.army[0].lv);
});

test('3웨이브 승리 후 세 퍽 중 하나를 선택해야 한다', () => {
  let s=act(createGame(2),{type:'start',campaign:'forest'});
  for(let i=0;i<3;i++) s=act(s,{type:'battle'});
  strictEqual(s.wave,4); strictEqual(s.offer.length,3);
  throws(()=>act(s,{type:'spin'}));
  const chosen=s.offer[0]; s=act(s,{type:'perk',perk:chosen}); ok(s.perks.includes(chosen));
});

test('코어 선택을 미룬 채 전투할 수 있다', () => {
  let s = act(createGame(1), { type: 'start', campaign: 'forest' });
  s.coreOffer = ['banner', 'clover', 'gemstone'];
  throws(() => act(s, { type: 'train', cls: 'sw' }), /choose core/);
  const next = act(s, { type: 'battle' });
  ok(next.lastBattle);
  deepStrictEqual(next.coreOffer, s.coreOffer);
});

test('퍽과 미룬 코어 선택이 겹쳐도 퍽, 코어 순서로 풀린다', () => {
  let s = act(createGame(1), { type: 'start', campaign: 'forest' });
  s.coreOffer = ['banner', 'clover', 'gemstone'];
  s.offer = ['a', 'b', 'c'];
  s = act(s, { type: 'perk', perk: 'a' });
  strictEqual(s.offer, null);
  s = act(s, { type: 'core', core: 'banner' });
  strictEqual(s.coreOffer, null);
});
