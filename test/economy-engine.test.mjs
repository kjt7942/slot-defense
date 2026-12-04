import { test } from 'node:test';
import { strictEqual, deepStrictEqual, ok, throws } from 'node:assert';
import { createGame, act, save, replay, spinPrice, trainCost, shopRefreshCost } from '../web/engine/campaign.mjs';
import { buildUnit } from '../web/engine/battle.mjs';
import { CORE_IDS, ITEMS } from '../web/engine/economy.mjs';

const start = (seed = 1) => act(createGame(seed), {type:'start',campaign:'forest'});
const pending = (s, grid) => ({...s, grid, pending:true, pendingCost:26});

test('초기 병종과 잠금 해제, 저장 버전', () => {
  let s = start();
  deepStrictEqual(s.army.map(u => u.cls), ['sw','bw']);
  for (let i=0;i<20;i++) {
    s=act(s,{type:'spin'});
    ok(s.grid.every(v => v === 6 || v < 4));
    s=act(s,{type:'resolve'});
    s.gold=10000;
  }
  const other = act(createGame(1),{type:'start',campaign:'dungeon'});
  let o = other, seen = new Set();
  for (let i=0;i<20;i++) {
    o=act(o,{type:'spin'}); o.grid.forEach(v=>seen.add(v)); o=act(o,{type:'resolve'}); o.gold=10000;
  }
  ok(seen.has(4) && seen.has(5));
  strictEqual(save(other).version,3);
  deepStrictEqual(replay(save(other)),other);
  throws(()=>replay({version:2,seed:1,actions:[]}),/invalid save/);
});

test('상점 구매, 중복 제한, 다이아 소모품과 새로고침 비용', () => {
  let s = start();
  s.shop = ['hood','key','purse','hood']; s.gold = 1000; s.gem = 2;
  s=act(s,{type:'buy',index:0}); strictEqual(s.items[0],'hood'); strictEqual(s.gold,910);
  throws(()=>act(s,{type:'buy',index:0}),/item/);
  s=act(s,{type:'buy',index:1}); strictEqual(s.gem,4);
  s=act(s,{type:'buy',index:2}); strictEqual(s.gem,3);
  strictEqual(s.gold,920);
  s.items.push('hood','hood'); throws(()=>act(s,{type:'buy',index:3}),/item/);
  strictEqual(shopRefreshCost(s),50); s=act(s,{type:'shopRefresh'});
  strictEqual(s.gold,870); strictEqual(shopRefreshCost(s),80); strictEqual(s.shop.length,5);
});

test('훈련과 아이템, 군기 및 모루가 실제 능력치를 바꾼다', () => {
  let s=start(); s.gold=1000;
  strictEqual(trainCost(s,'sw'),100); s=act(s,{type:'train',cls:'sw'});
  strictEqual(s.training.sw,1); strictEqual(trainCost(s,'sw'),169);
  const base=buildUnit(s.army[0]);
  const boosted=buildUnit({...s.army[0],hpx:120},{training:s.training,atk:22,hp:15,def:1,spd:10});
  ok(boosted.mhp>base.mhp && boosted.atk>base.atk && boosted.def>base.def && boosted.spd<=base.spd);
  s.cores=['anvil']; s=pending(s,[0,0,0,1,2,3,3,1,2]);
  s=act(s,{type:'resolve'}); strictEqual(s.army.at(-1).hpx,120);
});

test('코어 선택과 다이아 재추첨, 다음 캠페인 초기화', () => {
  let s=start(); s.coreOffer=CORE_IDS.slice(0,3); s.gem=2;
  s=act(s,{type:'rerollCore'}); strictEqual(s.gem,1); strictEqual(s.coreOffer.length,3);
  const core=s.coreOffer[0]; s=act(s,{type:'core',core}); ok(s.cores.includes(core));
  s=act(s,{type:'start',campaign:'dungeon'}); deepStrictEqual(s.cores,[]);
});

test('코어의 슬롯·재화 효과와 기존 퍽을 함께 적용한다', () => {
  let s=start(); s.cores=['lantern','horseshoe','mirror']; s.lastWin='sw';
  s=pending(s,[0,0,0,1,2,3,3,1,2]);
  const before=s.army.length; s=act(s,{type:'resolve'});
  strictEqual(s.army.length,before+2); strictEqual(s.gold,480);
  const miss=pending(s,[0,0,1,0,2,3,1,3,0]);
  const result=act(miss,{type:'resolve'});
  strictEqual(result.gem,s.gem+1);
  s=start(); s.cores=['dice','hourglass']; s.coreOffer=['hourglass'];
  strictEqual(spinPrice(s),0);
  s.cores=['dice']; s=act(s,{type:'core',core:'hourglass'}); strictEqual(s.nudges,2);
  strictEqual(CORE_IDS.length,12);
});

test('가득 찬 병력은 자동 흡수하고 더 성장할 수 없으면 환급한다', () => {
  let s=start();
  s.army=Array.from({length:15},(_,i)=>({id:i+1,cls:'sw',lv:1,evo:'',tr:[],x:null,y:null}));
  s=pending(s,[0,0,0,1,2,3,3,1,2]); s=act(s,{type:'resolve'});
  strictEqual(s.army.length,15); strictEqual(s.army[0].lv,2);
  s.army.forEach(u=>Object.assign(u,{lv:8,evo:'a',star:5,sxp:0}));
  s=pending(s,[0,0,0,1,2,3,3,1,2]); const before=s.gold;
  s=act(s,{type:'resolve'}); strictEqual(s.gold,before+50);
});

test('행운과 왕관은 와일드와 주력 병종 확률을 올린다', () => {
  let plainWild=0, cloverWild=0, plainSw=0, crownSw=0;
  for (let seed=1; seed<=300; seed++) {
    const base=start(seed), clover={...base,cores:['clover']}, crown={...base,cores:['crown']};
    base.army.push({...base.army[0],id:3});
    clover.army=structuredClone(base.army); crown.army=structuredClone(base.army);
    const a=act(base,{type:'spin'}).grid, b=act(clover,{type:'spin'}).grid;
    const c=act(crown,{type:'spin'}).grid;
    plainWild+=a.filter(v=>v===6).length; cloverWild+=b.filter(v=>v===6).length;
    plainSw+=a.filter(v=>v===0).length; crownSw+=c.filter(v=>v===0).length;
  }
  ok(cloverWild>plainWild); ok(crownSw>plainSw);
});

test('스핀 비용과 보유 한도 코어, 스핀 아이템을 적용한다', () => {
  let s=start();
  s.items=['tome','dice_pair'];
  strictEqual(spinPrice(s),0); s=act(s,{type:'spin'}); s=act(s,{type:'resolve'});
  strictEqual(spinPrice(s),23);
  s.cores=['compass'];
  s.army=Array.from({length:15},(_,i)=>({id:i+1,cls:'sw',lv:1,evo:'',tr:[],x:null,y:null}));
  s=pending(s,[0,0,0,1,2,3,3,1,2]); s=act(s,{type:'resolve'});
  strictEqual(s.army.length,16);
});

test('5·10웨이브 완료 후 코어를 제시하고 재화 코어가 발동한다', () => {
  let s=act(createGame(7),{type:'start',campaign:'forest'});
  s.army=Array.from({length:9},(_,i)=>({id:i+1,cls:'sh',lv:8,evo:'b',tr:[],x:3-Math.floor(i/3),y:i%3}));
  s.wave=5; s.cores=['gemstone','skull_coin'];
  const gem=s.gem, gold=s.gold;
  s=act(s,{type:'battle'});
  strictEqual(s.lastBattle.win,true); strictEqual(s.wave,6); strictEqual(s.coreOffer.length,3);
  strictEqual(s.gem,gem+2); ok(s.gold>=gold+45);
  s=act(s,{type:'core',core:s.coreOffer[0]});
  s.wave=10; s=act(s,{type:'battle'});
  strictEqual(s.lastBattle.win,true); strictEqual(s.wave,11); strictEqual(s.coreOffer.length,3);
  s=act(s,{type:'core',core:s.coreOffer[0]});
  ok(s.cleared.forest);
});

test('상점과 훈련 및 실제 승리로 얻은 코어 선택은 행동 기록으로 재생된다', () => {
  let s=start(3);
  const index=s.shop.findIndex(id => ITEMS[id].g <= 100 && ITEMS[id].m === 0);
  if (index >= 0) s=act(s,{type:'buy',index});
  s=act(s,{type:'train',cls:'sw'});
  for (let guard=0; s.wave<=5 && guard<20; guard++) {
    if (s.offer) s=act(s,{type:'perk',perk:s.offer[0]});
    for (let i=0;i<4 && s.gold>=spinPrice(s);i++) {
      s=act(s,{type:'spin'});
      s=act(s,{type:'resolve'});
    }
    s=act(s,{type:'battle'});
  }
  strictEqual(s.wave,6);
  s=act(s,{type:'core',core:s.coreOffer[0]});
  deepStrictEqual(replay(save(s)),s);
});
