import { act, createGame, spinPrice, trainCost } from '../web/engine/campaign.mjs';
import { ITEMS } from '../web/engine/economy.mjs';
import { evaluateGrid, nudge } from '../web/engine/slots.mjs';

const seeds = Number(process.argv[2] || 20);
if (!Number.isInteger(seeds) || seeds < 1) throw new Error('positive seed count required');
function chooseOffer(s) {
  const preference = ['lavaImmune','trapImmune','bush','lavaAttack','absorbDiscount','chain','refund','trapEnemies'];
  return preference.find(p=>s.offer.includes(p));
}
function prepare(s, smart = true) {
  const coreOrder = ['banner','anvil','horseshoe','dice','gemstone','clover','crown',
    'lantern','skull_coin','hourglass','mirror','compass'];
  if (s.coreOffer) {
    const core = coreOrder.find(id => s.coreOffer.includes(id));
    s = act(s, {type:'core', core});
  }
  for (let index = 0; index < s.shop.length; index++) {
    const item = ITEMS[s.shop[index]];
    if ((item.atk || item.hp || item.def || item.spd || item.free) &&
        s.gold >= item.g + 100 && s.gem >= item.m) {
      s = act(s, {type:'buy', index});
    }
  }
  if (smart && s.campaign === 'volcano' && !s.perks.includes('lavaImmune')) {
    for (const u of s.army.filter(u => u.cls === 'sh' && u.x !== null && s.terrain.some(t=>t.x===u.x && t.y===u.y))) {
      const safe=Array.from({length:12},(_,i)=>({x:3-Math.floor(i/3),y:i%3})).find(p=>p.y===u.y && !s.terrain.some(t=>t.x===p.x && t.y===p.y) && !s.army.some(v=>v.x===p.x && v.y===p.y));
      if(safe) s=act(s,{type:'move',id:u.id,...safe});
    }
  }
  for (let i=0;i<12 && s.gold>=spinPrice(s)+30 && s.army.length<15;i++) {
    s=act(s,{type:'spin'});
    if (s.nudges && !evaluateGrid(s.grid).lines.length) {
      const move = [0,1,2].flatMap(col => [-1,1].map(dir => ({col,dir}))).find(({col,dir}) =>
        evaluateGrid(nudge(s.grid,col,dir)).lines.length > 0);
      if (move) s=act(s,{type:'nudge',...move});
    }
    if (!s.blastUsed && !evaluateGrid(s.grid).lines.length) {
      const index=s.grid.findIndex(symbol=>symbol!==6);
      if (index>=0) s=act(s,{type:'blast',index});
    }
    s=act(s,{type:'resolve'});
  }
  while (s.army.length>9) {
    const extra=s.army.find(u=>u.x===null);
    if(!extra) break;
    const targets=s.army.filter(u=>u!==extra && u.x!==null && u.lv<(u.evo||u.cls==='pr'?8:5));
    if (!targets.length) break;
    const target=targets.sort((a,b)=>a.lv-b.lv || a.id-b.id)[0];
    s=act(s,{type:'absorb',source:extra.id,target:target.id});
  }
  for (const u of s.army.filter(u=>u.lv===5 && !u.evo && u.cls!=='pr')) s=act(s,{type:'evolve',id:u.id,choice:u.cls==='sh'?'b':'a'});
  const cls = s.army.find(u => u.x !== null && u.cls !== 'pr')?.cls;
  if (cls && s.training[cls] < 35 && s.gold >= trainCost(s, cls) + 50) {
    s = act(s, {type:'train', cls});
  }
  return s;
}
const report={};
for (const mode of ['forest_initial','forest','dungeon','volcano','volcano_front_ranged']) {
  const campaign=mode==='forest_initial'?'forest':mode==='volcano_front_ranged'?'volcano':mode;
  let clears=0, retries=0, waves=0;
  for(let seed=1; seed<=seeds; seed++) {
    let s=createGame(seed), failed=0;
    if (campaign === 'volcano') for (const prior of ['forest','dungeon']) {
      s=act(s,{type:'start',campaign:prior}); let failures=0;
      while(s.wave<=10 && failures<6) {
        if(s.offer) s=act(s,{type:'perk',perk:chooseOffer(s)});
        if(s.coreOffer) s=act(s,{type:'core',core:s.coreOffer[0]});
        s=prepare(s); s=act(s,{type:'battle'}); failures=s.lastBattle.win?0:failures+1;
      }
      if(s.wave<=10) break;
    }
    s=act(s,{type:'start',campaign});
    if (campaign==='volcano') {
      const deployed=s.army.filter(u=>u.x!==null);
      for(const u of deployed) s=act(s,{type:'move',id:u.id,x:null,y:null});
      deployed.sort((a,b)=>(['bw','st','pr'].includes(b.cls)?1:0)-(['bw','st','pr'].includes(a.cls)?1:0) || a.id-b.id);
      for(let i=0;i<deployed.length;i++) s=act(s,{type:'move',id:deployed[i].id,x:3-Math.floor(i/3),y:i%3});
    }
    while(s.wave<=10 && failed<6) {
      if(s.offer) s=act(s,{type:'perk',perk:chooseOffer(s)});
      if(s.coreOffer) s=act(s,{type:'core',core:s.coreOffer[0]});
      if(mode!=='forest_initial') s=prepare(s,mode!=='volcano_front_ranged');
      s=act(s,{type:'battle'}); waves++;
      if(!s.lastBattle.win) { retries++; failed++; } else failed=0;
    }
    if(s.wave>10) clears++;
  }
  report[mode]={clears,seeds,clearRate:`${(100*clears/seeds).toFixed(1)}%`,retries,attempts:waves,retriesPerSeed:Number((retries/seeds).toFixed(2))};
}
console.log(JSON.stringify(report,null,2));
