import { playReels } from './reels.mjs';
import { createGame, waveEnemies, act, save, replay, spinPrice, trainCost, shopRefreshCost } from '../engine/campaign.mjs';
import { CLS, CLASSES, EVO, EVO_SKILLS, PRISM_RECIPES, LINES, TRAITS, ENEMIES } from '../engine/data.mjs';
import { buildUnit } from '../engine/battle.mjs';
import { evaluateGrid } from '../engine/slots.mjs';
import { fusionKinds, absorb, maxLevel, canStar } from '../engine/growth.mjs';
import { bindDrag } from './drag.mjs';
import { CAMPAIGNS } from '../engine/campaigns.mjs';
import { CORES, ITEMS } from '../engine/economy.mjs';

import { attackFx, bossFx, burst, dmgNum, setFxSpeed } from './fx.mjs';
import { sfx, playMusic, soundOn, setSound } from './audio.mjs';
import { codexBody } from './codex.mjs';
import { GEAR, GEAR_SLOTS, autoPlan, misfits } from '../engine/gear.mjs';
import { itemSum } from '../engine/campaign.mjs';
import { bagBody, lootStrip, gearCodex, gearDesc } from './gear.mjs';

const app = document.querySelector('#app');
const key = 'slot-defense.game.v3';
const previousKey = key + '.previous';
const compatibleKey = key + '.compatible';
const archiveKey = key + '.unreadable';
const scales = {sw:.89,sw_a:.87,sw_b:.9,bw:.84,bw_a:.82,bw_b:.86,sh:.87,sh_a:.89,sh_b:.76,st:.92,st_a:.92,st_b:1,sp:1.01,sp_a:.93,sp_b:.91,hs:.96,hs_a:.95,hs_b:1.01,pr:.92,pr_ranger:.95,pr_archmage:.92,pr_saint:.95,pr_guardian:.92,pr_dragoon:1.22};
// 그림 칸 안에서 발 중심이 가운데보다 벗어난 비율(시트에서 측정). 배치 칸에서 이만큼 되돌린다.
const footOffset = {sw:.021,sw_a:.053,bw:.033,bw_a:.016,bw_b:.025,sh:.016,sh_a:.01,sp_a:.01,sp_b:.02,st_b:.018,hs:.031,pr:.033,pr_archmage:-.102,pr_dragoon:-.061,pr_saint:-.053};
// Height of the visible drawing in each 256px animation cell (walk frame).
const enemyInk = {e1:69,e2:81,e3:77,e4:90,e5:133,e6:118,e7:110,e8:130,d1:58,d2:112,d3:111,d4:156,d5:122,j1:159,j2:135,b1:160,b2:168,x3a:107,x3b:170,x3m:189,x3k:202,x4a:111,x4b:202,x4m:197,x4k:213,x5a:170,x5b:182,x5m:171,x5k:189,x6a:131,x6b:181,x6m:201,x6k:140,x7a:157,x7b:178,x7m:217,x7k:188,x8a:154,x8b:176,x8m:195,x8k:147,x9a:177,x9b:141,x9m:180,x9k:211,x10a:180,x10b:193,x10m:181,x10k:208};
// 시트마다 발 위치(칸 안 높이)가 달라 공중에 뜬다. 땅(0.906)에 맞춰 내리고, 박쥐만 띄운다.
const enemyDrop = {d1:-.34,d2:.166,d3:.166,d4:.19,d5:.166,j2:.19,b2:.166,x3a:-.09,x3b:-.09,x3m:-.094,x3k:-.094,x4a:-0.094,x4b:-0.094,x4m:-0.094,x4k:-0.094,x5a:-0.094,x5b:-0.09,x5m:-0.094,x5k:-0.094,x6a:-0.069,x6b:-0.069,x6m:-0.069,x6k:-0.069,x7a:-0.071,x7b:-0.071,x7m:-0.071,x7k:-0.071,x8a:-0.051,x8b:-0.071,x8m:-0.071,x8k:-0.071,x9a:-0.069,x9b:-0.069,x9m:-0.069,x9k:-0.069,x10a:-0.028,x10b:-0.065,x10m:-0.065,x10k:-0.065};
const isBoss=id=>ENEMIES[id]?.leak>=99;
function enemySize(id){const target=id==='d1'?34:['b1','b2'].includes(id)||/^x\d+k$/.test(id)?105:['e8','d4','j1','j2'].includes(id)||/^x\d+m$/.test(id)?78:/^x([4-9]|10)b$/.test(id)?68:55;return Math.round(target*256/(enemyInk[id]||160));}
const perkNames = {bush:['수풀 엄폐','수풀에서 원거리 피해 감소'],trapImmune:['함정 무효','아군 함정 피해 무효'],trapEnemies:['역이용','함정이 적도 공격'],lavaImmune:['화염 면역','용암 피해 무효'],lavaAttack:['화염 강화','용암 위 공격력 증가'],chain:['연쇄 당첨','이전과 같은 당첨 시 추가 소환'],refund:['첫 꽝 환급','첫 꽝의 스핀 비용 환급'],absorbDiscount:['흡수 할인','흡수 후 다음 스핀 할인']};
const stageBoss = {forest:'b1',dungeon:'b2',volcano:'x3k',frost:'x4k',desert:'x5k',swamp:'x6k',storm:'x7k',crystal:'x8k',abyss:'x9k',void:'x10k'};
const STAGE_PAGE = 5;
let stagePage = null;
const perkArt = {bush:'terrain/bush',trapImmune:'item/boots',trapEnemies:'item/key',lavaImmune:'item/hood',lavaAttack:'item/charm_fire',chain:'item/dice_pair',refund:'item/purse',absorbDiscount:'item/tome'};
let state = null, view = 'campaign', drawer = false, mode = '', selected = null, panel = '', fusion = [], fuseKind = '', fusionRecipe = '', notice = '', sim = null, speed = 1, confirmNew = '', lastResult = null, drawerOpen = false, closing = 0, tip = null, codexTab = 'ally', codexPage = 0, fusionPage = 0, benchPage = 0, autoPlay = false, autoTimer = 0, spinning = false;
const bag = { unit: null, item: null };
let cardTab = 'skill';
let tactic = 'hold';
// 전투 배속은 다음 전투와 다음 실행에도 이어진다.
const savedSpeed=()=>{try{const v=Number(localStorage.getItem('slot-defense.speed'));return v===2||v===4?v:1;}catch{return 1;}};
let battleSpeed=savedSpeed();
try { autoPlay = localStorage.getItem('slot-defense.auto')==='1'; } catch { /* storage may be unavailable */ }
let loadIssue = '', original = null, previous = null, committed = null, lastSaved = '', saveFailed = false;
function decode(raw) {
  const record = JSON.parse(raw);
  if (!Number.isInteger(record?.seed)) throw new Error('invalid save');
  return replay(record);
}
function recoverPrefix(raw) {
  try {
    const record = JSON.parse(raw);
    if (record?.version!==3 || !Number.isInteger(record.seed) || !Array.isArray(record.actions)) return null;
    let progress = createGame(record.seed);
    for (const entry of record.actions) {
      try { progress = act(progress, entry); }
      catch { break; }
    }
    return progress.campaign ? progress : null;
  } catch {
    return null;
  }
}
function readSave() {
  loadIssue = '';
  try {
    original = localStorage.getItem(key);
  } catch {
    loadIssue = '저장소를 읽을 수 없습니다.';
    return;
  }
  try {
    const backup = localStorage.getItem(previousKey);
    previous = backup === null ? null : decode(backup);
  } catch { previous = null; }
  if (original === null) return;
  try {
    state = decode(original);
    committed = original;
    lastSaved = '불러온 저장';
    saveFailed = false;
  } catch {
    loadIssue = '저장된 진행을 재생할 수 없습니다.';
    const prefix = recoverPrefix(original);
    if (prefix && (!previous || prefix.seed===previous.seed && prefix.history.length>previous.history.length)) previous = prefix;
    if (!previous) {
      try { previous = decode(localStorage.getItem(compatibleKey)); }
      catch { /* 이전 버전 보관본도 복구할 수 없음 */ }
    }
  }
}
function preserveOriginal() {
  if (!loadIssue) return;
  // 읽기 오류가 난 뒤에도 실제 원본을 다시 읽어 보호한다.
  const raw = localStorage.getItem(key);
  if (raw !== null) {
    let archive = archiveKey, index = 1, existing = localStorage.getItem(archive);
    while (existing !== null && existing !== raw) {
      archive = archiveKey + '.' + index++;
      existing = localStorage.getItem(archive);
    }
    if (existing === null) localStorage.setItem(archive, raw);
  }
}
function exportSave() {
  const raw = loadIssue ? original : state && JSON.stringify(save(state));
  if (raw === null) return;
  const href = URL.createObjectURL(new Blob([raw], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = href;
  link.download = loadIssue ? 'slot-defense-original.json' : 'slot-defense-save.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}
readSave();
const asset = p => globalThis.__ASSETS__?.[`${p}.webp`] || `./img/${p}.webp`;
const picture = (p, cls='') => `<img class="${cls}" src="${asset(p)}" draggable="false" alt="">`;
const unitKey = u => u.fused && u.kind !== 'knight' ? `pr_${u.kind}` : u.cls + (u.evo ? `_${u.evo}` : '');
const unitName = u => u.fused ? (PRISM_RECIPES[u.kind]?.name || '프리즘 기사') : u.cls === 'pr' ? '프리즘 기사' : (u.evo ? EVO[u.cls][u.evo].name : CLASSES[u.cls].name);
const canEvolve = u => u.lv>=5&&!u.evo&&u.cls!=='pr';
const canFuse = u => u.lv===8&&!!u.evo;
const CLASS_NAME = c => ({sw:'검병',sh:'방패병'}[c]||CLASSES[c].name);
const prismArt = k => 'units/'+(k==='knight'?'pr':'pr_'+k);
const owned = k => state.army.some(u=>u.fused&&(u.kind||'knight')===k);
const last = values => values[values.length - 1];
const copy = value => JSON.parse(JSON.stringify(value));
const stars = u => '★'.repeat(u.star||0);
// 흡수하면 어떻게 되는지 엔진 규칙 그대로 미리 계산한다. 불가능하면 null.
function mergePreview(source,target){try{const next=absorb(copy(source),copy(target));const gain=next.lv>target.lv?`Lv.${target.lv} → ${next.lv}`:(next.star||0)>(target.star||0)?`★${target.star||0} → ${next.star}`:'별 경험치 +';return {next,gain};}catch{return null;}}
const sprite = (u, cls='idle') => `<i class="unit ${cls}${u.fused?' fused':''}" style="background-image:url('${asset('anim/'+unitKey(u))}');--unit-scale:${scales[unitKey(u)]||1};--foot:${footOffset[unitKey(u)]||0}"></i>`;
function persist(next = state, replacing = false) {
  try {
    preserveOriginal();
    const record = save(next);
    const raw = JSON.stringify(record);
    // 현재 기록을 바꾸기 전에 직전 저장을 보관한다.
    if (committed !== null && committed !== raw) {
      const prior = JSON.parse(committed);
      if (!prior.actions.some(a => a.rules >= 5) && (replacing || record.actions.some(a => a.rules >= 5))) {
        localStorage.setItem(compatibleKey, committed);
      }
      localStorage.setItem(previousKey, committed);
    }
    localStorage.setItem(key, raw);
    committed = raw;
    loadIssue = '';
    saveFailed = false;
    lastSaved = new Date().toLocaleTimeString('ko-KR');
    return true;
  } catch {
    saveFailed = true;
    return false;
  }
}
function saveStatus() {
  if (loadIssue) return '';
  // 정상일 때는 화면을 비워 두고 실패했을 때만 알린다.
  if (!saveFailed) return '';
  return `<aside class="save-warning" role="status"><span>저장 실패 · ${lastSaved==='불러온 저장'?lastSaved+' 이후 미저장':lastSaved?'마지막 저장 '+lastSaved:'저장된 진행 없음'}</span><button data-act="retry-save">재시도</button>${state?'<button data-act="export-save">내보내기</button>':''}</aside>`;
}
function action(a,quiet=false){ try { const resolves=state.pending&&['resolve','spin','battle','start'].includes(a.type);const paidNudge=a.type==='nudge'&&!state.pending;state=act(state,a);if(resolves||paidNudge)lastResult=state.lastPayout;notice=''; persist(); const sound={spin:'spin_start',nudge:'spin_stop',blast:'fire_boom',buy:'coin',train:'coin',shopRefresh:'coin',rerollCore:'coin',core:'relic',perk:'relic',evolve:'relic',fuse:'relic',absorb:'merge',equip:'merge',unequip:'lock'}[a.type];if(sound&&!(quiet&&(a.type==='nudge'||a.type==='equip')))sfx(sound);if(!quiet&&resolves&&lastResult?.lines.length)sfx('merge'); return true; } catch(e){sfx('bad');notice=({gold:'골드가 부족합니다.','choose core':'코어를 먼저 선택하세요.','choose perk':'퍽을 먼저 선택하세요.',cost:'재화가 부족합니다.',gem:'다이아가 부족합니다.','invalid position':'이 칸에는 배치할 수 없습니다.','no pending spin':'먼저 스핀하세요.','no nudge':'넛지를 모두 사용했습니다.','blast used':'블라스트를 이미 사용했습니다.','cannot blast wild':'와일드는 제거할 수 없습니다.','maximum level':'이 병사는 더 흡수할 수 없습니다.','invalid evolution':'5레벨 병사만 전직할 수 있습니다.','invalid materials':'서로 다른 전직 8레벨 병사 세 명이 필요합니다.','invalid recipe':'합성할 수 없는 조합입니다.','no deployed units':'병사를 전장에 배치하세요.','invalid item':'이미 구매했거나 보유 한도에 도달했습니다.','invalid training':'최대 훈련 레벨입니다.','no gear':'남은 장비가 없습니다.','wrong class':'이 병종은 착용할 수 없습니다.'})[e.message]||e.message; return false; } }
function fit(){ app.style.width='100vw';app.style.height='100dvh'; }
addEventListener('resize',fit);
// 웨이브 진행: 5웨이브 묶음의 점 4개와 보스(5·10웨이브) 해골.
function waveTrack(wave){const w=Math.min(wave,10),base=w>5?5:0;return `<div class="track" aria-hidden="true">${[1,2,3,4].map(n=>`<i class="${base+n<w?'done':base+n===w?'now':''}"></i>`).join('')}${picture('main/skull',base+5===w?'now':'')}</div>`;}
function hud(){const shown=view==='battle'&&sim?sim.before:state;const c=CAMPAIGNS.find(c=>c.id===shown.campaign);const count=(kind,icon,v,label)=>`<div class="counter ${kind}" aria-label="${label}">${picture('main/'+icon)}<b>${v}</b></div>`;const tool=(act,icon,label)=>`<button class="tool" data-act="${act}" ${view==='battle'&&act==='campaign'?'disabled':''} aria-label="${label}">${picture('main/'+icon)}${act==='settings'?'':`<span>${label}</span>`}</button>`;
return `<header class="hud">${picture('main/emblem','emblem')}<div class="brand">${c.name} <em>${Math.min(shown.wave,10)}/10 웨이브</em></div>${waveTrack(shown.wave)}${count('gold','coin',shown.gold,'골드')}${count('gem','gem',shown.gem,'다이아')}${count('heart','heart',shown.castle,'성 체력')}${tool('codex','codex','도감')}${tool('campaign','campaign','캠페인')}${tool('settings','gear','설정')}</header>`;}
// 배치 바닥의 원근. 4×3칸을 400×300 좌표에 그리며, 앞줄일수록 넓고 깊다.
const FLOOR_Y=[0,90,188,300], floorK=y=>.86+.28*y/300, floorX=(c,y)=>200+(c*100-200)*floorK(y);
// 정사각 격자의 칸을 바닥에 그린 칸 가운데로 옮기는 값(칸 크기 대비 %)과 줄별 원근 배율.
function floorShift(x,y){const cy=(FLOOR_Y[y]+FLOOR_Y[y+1])/2;return `translate:${(floorX(x+.5,cy)-(x+.5)*100).toFixed(1)}% ${(cy-(y*100+50)).toFixed(1)}%;--depth:${[.92,1,1.08][y]}`;}
function floorCell(x,y){const t=FLOOR_Y[y]+5,b=FLOOR_Y[y+1]-5,p=[[floorX(x,t)+6,t],[floorX(x+1,t)-6,t],[floorX(x+1,b)-6,b],[floorX(x,b)+6,b]];
const toward=(a,c,d)=>{const len=Math.hypot(c[0]-a[0],c[1]-a[1]);return [a[0]+(c[0]-a[0])*d/len,a[1]+(c[1]-a[1])*d/len].map(v=>v.toFixed(1)).join(' ');};
return p.map((v,i)=>`${i?'L':'M'}${toward(v,p[(i+3)%4],14)}Q${v.map(n=>n.toFixed(1)).join(' ')} ${toward(v,p[(i+1)%4],14)}`).join('')+'Z';}
function floor(){return `<svg class="floor" viewBox="0 0 400 300" preserveAspectRatio="none" aria-hidden="true">${Array.from({length:12},(_,n)=>{const x=n%4,y=Math.floor(n/4),u=state.army.find(u=>u.x===x&&u.y===y);const cls=u&&selected===u.id?'selected':!u&&selected!==null?'can':'';return `<path class="${cls}" d="${floorCell(x,y)}"/><path class="inner ${cls}" d="${floorCell(x,y)}"/>`;}).join('')}</svg>`;}
function cell(i,battle){const shown=battle&&sim?sim.before:state;const x=i%8,y=Math.floor(i/8),u=shown.army.find(u=>u.x===x&&u.y===y),t=shown.terrain.find(t=>t.x===x&&t.y===y);return `<div class="tile ${x<4&&!battle?'deploy':''} ${t?.type||''} ${!battle&&u&&selected===u.id?'selected':''} ${!battle&&x<4&&!u&&selected!==null?'can':''}" data-i="${i}" ${x<4&&!battle?`style="${floorShift(x,y)}"`:''} role="button" aria-label="${y+1}행 ${x+1}열">${u&&!battle?sprite(u)+levelTag(u)+(canEvolve(u)?'<em class="up">전직!</em>':''):''}${bubble(i,u,t,battle)}</div>`;}
function terrainTip(type,shown){const has=p=>shown.perks.includes(p);if(type==='bush')return ['수풀',`이 칸의 아군이 받는 원거리 피해 ${has('bush')?50:25}% 감소`];if(type==='trap')return ['함정',`4초마다 ${[has('trapImmune')?'아군은 피해 없음':'아군에게 최대 체력 6% 피해(방어 무시)',has('trapEnemies')?'적에게도 피해':''].filter(Boolean).join(' · ')}`];return ['용암',`${has('lavaImmune')?'피해 없음':'1초마다 최대 체력 2% 피해(방어 무시)'} · 공격력 ${has('lavaAttack')?40:20}% 증가`];}
function bubble(i,u,t,battle){const info=t&&tip===i?terrainTip(t.type,battle&&sim?sim.before:state):null;if(!info)return '';const x=i%8;return `<div class="bubble ${x>5?'flip':''}" role="tooltip"><b>${info[0]}</b><small>${info[1]}</small></div>`;}
function gate(){return `<div class="gate" aria-hidden="true"><i class="gate-aura"></i><div class="gate-body">${picture('enemy_gate')}<div class="gate-mouth"><i class="gate-swirl" style="background-image:url('${asset('enemy_gate_swirl')}')"></i></div><div class="gate-den"><i class="gate-lurker" style="background-image:url('${asset('anim/b1')}')"></i></div></div><i class="gate-wave"></i>${'<i class="gate-ember"></i>'.repeat(6)}</div>`;}
function board(battle){return `<section class="field">${picture('main/floor_emblem','floor-emblem')}<div class="landmark">${picture('main/flag_base','flag-base')}${picture('ui3/flag','flag')}</div><div class="board">${battle?'':floor()}<div class="grid">${Array.from({length:24},(_,i)=>cell(i,battle)).join('')}</div>${battle?'<div class="actors"></div>':''}</div><div class="landmark portal">${picture('main/portal_ring','portal-ring')}${gate()}</div></section>`;}
// 빨간 점은 지금 실제로 할 수 있는 일이 있을 때만 켠다.
const TRAIN_LIMIT = 35, ITEM_LIMIT = 3;
const itemStatus = (id,i) => {
  const item = ITEMS[id];
  const count = item.gold||item.gem ? null : state.items.filter(held=>held===id).length;
  return {count, blocked:state.bought.includes(i)?'구매 완료':count>=ITEM_LIMIT?'보유 한도 도달':'', affordable:item.g<=state.gold&&item.m<=state.gem};
};
const badges = () => ({bag:autoPlan(state).some(p=>state.army.find(u=>u.id===p.id).x!==null),shop:state.shop.some((id,i)=>{const item=itemStatus(id,i);return !item.blocked&&item.affordable;}),train:CLS.some(c=>state.training[c]<TRAIN_LIMIT&&trainCost(state,c)<=state.gold)});
function footer() {
  const reserve=state.army.filter(u=>u.x===null), deployed=state.army.length-reserve.length, on=badges();
  const pageSize=5, pages=Math.max(1,Math.ceil(reserve.length/pageSize));
  benchPage=Math.min(benchPage,pages-1);
  const visible=reserve.slice(benchPage*pageSize,(benchPage+1)*pageSize);
  const menu=(act,icon,label)=>`<button class="menu" data-act="${act}">${picture('main/'+icon)}<span>${label}</span>${on[act]?'<i class="badge" aria-label="가능"></i>':''}</button>`;
  const pager=pages>1?`<button class="btn bench-page" data-act="bench-page" aria-label="다음 대기석 페이지">${benchPage+1}/${pages} ›</button>`:'';
  return `<footer class="foot dock"><div class="bench-title"><b>대기석</b><span>보유 ${state.army.length}<br>출전 ${deployed}/9</span></div><div class="bench">${visible.map(u=>`<button data-unit="${u.id}" aria-label="${unitName(u)} 선택" class="bench-unit ${selected===u.id?'selected':''}">${picture('units/'+unitKey(u))}<small>Lv.${u.lv}</small>${canEvolve(u)?'<em class="up">전직!</em>':''}</button>`).join('')}${'<i class="bench-empty"></i>'.repeat(pageSize-visible.length)}${pager}</div><div class="actions">${menu('bag','gift','가방')}${menu('shop','shop','상점')}${menu('train','train','훈련')}<button class="go" data-act="battle">${picture('main/swords')}<span>전투 시작</span></button></div></footer><button class="gacha-tab" data-act="drawer">${picture('main/gift')}<span>뽑기</span></button>`;
}
// 고른 병사의 성장은 전장에서 바로 한다: 합치기는 끌어다 놓기, 전직·합성은 이 카드에서.
const levelTag = u => `<em class="lv">Lv.${u.lv}${u.star?` ★${u.star}`:''}</em>`;
// 카드의 능력치는 전투 계산식 그대로(훈련·장비 포함, 상점 아이템·코어 보너스 제외).
const cardStat = u => buildUnit({...u,x:0,y:0},{training:state.training});
const statList = s => `<dl class="stats"><div><dt>체력</dt><dd>${s.mhp}</dd></div><div><dt>공격</dt><dd>${s.atk}</dd></div><div><dt>방어</dt><dd>${s.def}</dd></div><div><dt>공격 간격</dt><dd>${((s.spd+1)/10).toFixed(1)}초</dd></div><div><dt>사거리</dt><dd>${(s.rng/100).toFixed(1)}칸</dd></div></dl>`;
// 병사 카드: 기본(레벨·별·전직·훈련) + 추가(보유 스킬·장비·상점 아이템·군기 코어). 합은 전투 수치와 같다.
function splitStats(u){
  const at={...u,x:0,y:0},training=state.training;
  const base=buildUnit({...at,gear:undefined},{training},true);
  const full=buildUnit(at,{training,atk:itemSum(state,'atk')+(state.cores?.includes('banner')?12:0),hp:itemSum(state,'hp'),def:itemSum(state,'def'),spd:itemSum(state,'spd')});
  const row=(label,from,to,digits=0,unit='',lowerBetter=false)=>{
    const a=from.toFixed(digits),diff=(Number(to.toFixed(digits))-Number(a)).toFixed(digits),n=Number(diff);
    return `<div><dt>${label}</dt><dd>${a}${n?`<i class="${(n<0)===lowerBetter?'plus':'minus'}">${n>0?'+':''}${diff}</i>`:''}${unit}</dd></div>`;
  };
  return `<dl class="stats split">${row('체력',base.mhp,full.mhp)}${row('공격',base.atk,full.atk)}${row('방어',base.def,full.def)}${row('간격',(base.spd+1)/10,(full.spd+1)/10,1,'초',true)}${row('사거리',base.rng/100,full.rng/100,1,'칸')}</dl>`;
}
// 설명은 전투 판정과 같게: 파이크·프리즘 기사는 긴 무기라 옆 줄에 닿고, 성녀는 줄에 상관없이 회복한다.
const longReach = s => s.fused ? (s.kind||'knight')==='knight' : s.cls==='pr' || (s.cls==='sp'&&s.evo==='a');
const traitText = (s,t) => t==='guard'?`방어력 +${s.tr.filter(x=>x==='guard').length*2}`:t==='heal'&&s.fused&&s.kind==='saint'?'앞뒤 3.4칸 안의 모든 아군을 회복':TRAITS[t];
const traitList = s => `<ul class="traits">${[...[...new Set(s.tr)].map(t=>traitText(s,t)),...(longReach(s)?['긴 무기: 옆 줄 적도 공격']:[])].map(t=>`<li>${t}</li>`).join('')}</ul>`;
// 카드의 '보유 스킬': 기본·계승·전직 특성을 이름과 짧은 효과로 보여 준다.
const SKILLS={crit:['치명타','4번째 공격 ×2'],pierce:['관통','뒤의 적도 공격'],guard:['방어 강화',''],splash:['범위 공격','주변 적도 피해'],thorns:['가시','맞으면 반사'],swift:['신속','공속 +15%'],aura:['회복 오라','옆 줄까지 회복'],heal:['치유','다친 아군 치료']};
// 프리즘 전용 스킬. covers: 전용 스킬에 이미 포함돼 따로 보여 주지 않는 기본 특성.
const UNIQUE={ranger:{icon:'snipe',name:'관통 저격',desc:'먼 뒤의 적까지 꿰뚫음',covers:'pierce'},archmage:{icon:'arcane',name:'비전 폭발',desc:'방어 절반 무시 · 넓은 폭발',covers:'splash'},saint:{icon:'grace',name:'광역 치유',desc:'3.4칸 아군 전원 회복',covers:'heal'},dragoon:{icon:'charge',name:'돌격',desc:'달린 만큼 첫 타 강화 · 관통',covers:'pierce'},guardian:{icon:'bulwark',name:'철벽 전진',desc:'높은 방어 · 빠른 전진'}};
function skillsOf(s){
  const unique=s.fused?UNIQUE[s.kind]:null;
  const list=[...new Set(s.tr)].filter(k=>k!==unique?.covers).map(k=>({icon:k,name:SKILLS[k][0],desc:k==='guard'?`방어력 +${s.tr.filter(x=>x==='guard').length*2}`:SKILLS[k][1]}));
  if(longReach(s))list.push({icon:'reach',name:'긴 무기',desc:'옆 줄 적도 공격'});
  const evo=!s.fused&&s.evo?EVO_SKILLS[`${s.cls}_${s.evo}`]:null;
  const own=evo?`${s.cls}_${s.evo}`:'';
  list.push(...s.skills.filter(k=>k!==own).map(k=>({...EVO_SKILLS[k],special:'장비'})));
  if(unique)return [{...unique,special:'전용'},...list];
  return evo?[{...evo,special:'전직'},...list]:list;
}
const skillItems=s=>skillsOf(s).map(k=>`<li class="${k.special?'special':''}">${picture('skill/'+k.icon)}<div><b>${k.name}${k.special?`<i>${k.special}</i>`:''}</b><span>${k.desc}</span></div></li>`).join('')||'<li><div><span>보유 스킬 없음</span></div></li>';
const skillBox=s=>`<div class="skills ${skillsOf(s).length>6?'many':''}"><ul>${skillItems(s)}</ul></div>`;
function unitCard(){const u=state.army.find(u=>u.id===selected);if(!u||drawer||panel||state.offer||state.coreOffer)return '';
const full=u.lv>=maxLevel(u),hint=full&&!canStar(u)?(canEvolve(u)?'전직하면 더 키울 수 있어요':'최대 성장'):'다른 병사를 끌어다 놓으면 흡수해요';
const evo=canEvolve(u)?`<div class="evo">${['a','b'].map(v=>{const s=cardStat({...u,evo:v});return `<button class="btn" data-evolve="${v}"><span class="evo-head">${picture(`units/${u.cls}_${v}`)}<b>${EVO[u.cls][v].name}</b></span>${splitStats({...u,evo:v})}<ul class="evo-skills">${skillItems(s)}</ul><small>전직하기</small></button>`;}).join('')}</div>`:'';
const now=cardStat(u),worn=Object.keys(u.gear||{}).length,total=Object.keys(GEAR_SLOTS).length;
const tabs=`<nav class="card-tabs">${[['skill',evo?'전직':'보유 스킬'],['gear',`장비 ${worn}/${total}`]].map(([k,label])=>`<button class="btn ${cardTab===k?'primary':''}" data-card-tab="${k}" aria-pressed="${cardTab===k}">${label}</button>`).join('')}</nav>`;
const gearList=`<ul class="card-gear">${Object.entries(GEAR_SLOTS).map(([slot,label])=>{const id=u.gear?.[slot];return id?`<li class="${GEAR[id].grade}">${picture('gear/'+id)}<div><b>${GEAR[id].name}</b><span>${gearDesc(id)}</span></div></li>`:`<li class="empty"><i></i><div><b>${label}</b><span>비어 있음</span></div></li>`;}).join('')}</ul><button class="btn" data-act="bag-unit">장비 바꾸기</button>`;
const skills=evo?`<p class="now"><em>보유 스킬 ${skillsOf(now).map(k=>`${picture('skill/'+k.icon)}${k.name}`).join(' ')||'없음'}</em></p>${evo}`:`${skillBox(now)}<p>${hint}</p>`;
return `<aside class="unit-card${evo&&cardTab==='skill'?' wide':''}"><div class="card-head">${picture('units/'+unitKey(u))}<div><b>${unitName(u)}</b><span>Lv.${u.lv}/${maxLevel(u)} ${stars(u)}</span></div><button class="dialog-x" data-act="deselect" aria-label="닫기">×</button></div>${splitStats(u)}${tabs}${cardTab==='gear'?gearList:skills}<p class="basis">기본 <i class="plus">+추가</i> (스킬·장비·아이템·군기)</p><div class="card-actions">${u.evo||u.cls==='pr'?`<button class="btn" data-act="fusion">프리즘 합성 ${Math.min(3,new Set(state.army.filter(canFuse).map(v=>v.cls)).size)}/3</button>`:''}${u.x!==null?'<button class="btn" data-act="recall">대기석으로</button>':''}</div></aside>`;}
function payoutText(p){if(!p)return '';const names=ids=>ids.map(u=>unitName(state.army.find(x=>x.id===u.id)||u)).join(' · ');const parts=[];if(p.recruited.length)parts.push(`${names(p.recruited)} 소환`);if(p.absorbed.length)parts.push(`${names(p.absorbed)} 자동 흡수`);if(!p.lines.length)parts.push('꽝');if(p.gold>0)parts.push(`골드 환급·보상 +${p.gold}`);if(p.gem>0)parts.push(`다이아 +${p.gem}`);return parts.join(' · ')||'보상이 처리되었습니다';}
// 아직 받지 않은 이번 결과. 다시 돌리거나 닫거나 전투를 시작하면 자동으로 받는다.
function pendingText(){
  const payout=evaluateGrid(state.grid);
  return payout.lines.length||payout.jack>=0?'당첨 확정 대기':'꽝 · 넛지·블라스트로 맞춰 보세요';
}
// 당첨이면 바로 받는다. 꽝은 넛지·블라스트가 남아 있는 동안 기다린다.
// 당첨이면 바로 받는다. 꽝은 넛지·블라스트가 남아 있는 동안 기다린다.
function settle(quiet=true){if(!state.pending)return;const r=evaluateGrid(state.grid);if(r.lines.length||r.jack>=0||(state.nudges<=0&&state.blastUsed))action({type:'resolve'},quiet);}
function spinDrawer(){let wins=[];if(spinning){}else if(state.pending)wins=evaluateGrid(state.grid).lines.flatMap(l=>LINES[l.li]);else if(lastResult&&state.grid.every((v,i)=>v===lastResult.grid[i]))wins=lastResult.lines.flatMap(l=>LINES[l.li]);const info=state.pending?pendingText():lastResult?`결과: ${payoutText(lastResult)}`:state.spins===0?'새 웨이브 · 스핀으로 시작하세요':'스핀으로 병사를 소환하세요';const hint=spinning?'두구두구…':mode==='blast'?'제거할 심볼을 누르세요':notice||info;const arrows=()=>[0,1,2].map(c=>`<button class="cab-arrow down c${c}" data-nudge="${c}:1" aria-label="${c+1}번 열 내리기" ${!spinning&&(state.pending||state.fresh)&&state.nudges>0?'':'disabled'}></button>`).join('');return `<aside class="drawer" aria-label="병사 뽑기"><div class="cab ${wins.length?'won':''}">${wins.length?'<strong class="cab-win">당첨!</strong>':''}<span class="cab-badge left">넛지 ${state.nudges}</span><span class="cab-badge right">스핀 ${spinPrice(state)}</span><button class="cab-lever ${spinning==='spin'?'pulled':''}" data-act="roll" aria-label="레버 당겨 스핀 · ${spinPrice(state)}"><i class="lv-rod"></i><i class="lv-knob"></i></button><div class="drawer-reels">${state.grid.map((v,i)=>`<button class="drawer-symbol ${wins.includes(i)?'win':''}" data-symbol="${i}" aria-label="${i+1}번 심볼">${state.spins===0&&!state.pending?'?':picture('ui/sym_'+(CLS[v]||'wild'))}</button>`).join('')}</div>${arrows()}<div class="drawer-result" role="status">${hint}</div></div><div class="drawer-rail"><button class="drawer-close" data-act="close-drawer" aria-label="닫기">×</button><button class="drawer-action ${mode==='blast'?'on':''}" data-act="blast" ${!spinning&&state.pending&&!state.blastUsed?'':'disabled'}>블라<br>스트</button></div></aside>`;}
function newGameWarning() {
  const trained=Object.values(state.training).reduce((a,b)=>a+b,0),cleared=CAMPAIGNS.filter(c=>state.cleared[c.id]).length;
  const lost=[['units/sw','병사',`${state.army.length}명`],['main/train','훈련',`${trained}단계`],['main/shop','아이템',`${state.items.length}개`],['main/gem','다이아',`${state.gem}`],['main/emblem','정복',`${cleared}곳`]];
  return `<div class="reset"><figure>${picture('newgame/reset')}</figure><div class="reset-info"><strong>처음부터 다시 시작합니다</strong><ul aria-label="사라지는 것">${lost.map(([art,name,value])=>`<li>${picture(art)}<span>${name}</span><b>${value}</b></li>`).join('')}</ul><p>모두 사라지고 <em>가을 숲 1웨이브</em>로 돌아갑니다. 되돌릴 수 없어요.</p></div></div>`;
}
function campaignPanel() {
  if (confirmNew) {
    const recovery = confirmNew === 'backup';
    const title = recovery ? '이전 저장 복구' : '새 게임';
    const detail = recovery ? '이전 저장부터 이어서 플레이합니다. 읽을 수 없는 원본은 별도로 보관합니다.' : loadIssue ? '현재 원본을 별도로 보관하고 새 진행을 시작합니다.' : '현재 진행을 덮어쓰고 가을 숲 1웨이브부터 시작합니다.';
    // 새 게임은 되돌릴 수 없으므로 사라지는 것과 다시 시작하는 곳을 그림으로 보여 준다.
    const body = !recovery && !loadIssue && state ? newGameWarning() : `<p class="confirm-note">${detail}</p>`;
    return dialog(title, `${body}${saveFailed?'<p class="panel-feedback" role="status">저장하지 못했습니다. 저장 공간을 확인하고 다시 시도하세요.</p>':''}<div class="close-row"><button class="btn" data-act="cancel-new">취소</button><button class="btn danger-go" data-act="confirm-new">${recovery?'이전 저장으로 복구':'모두 지우고 새로 시작'}</button></div>`, false);
  }
  // 전장이 많아 다섯 곳씩 넘겨 본다. 처음에는 하던 전장(또는 가장 앞선 전장)이 있는 쪽을 연다.
  const pages = Math.ceil(CAMPAIGNS.length / STAGE_PAGE);
  const front = state?.campaign && state.wave <= 10 ? CAMPAIGNS.findIndex(c=>c.id===state.campaign) : CAMPAIGNS.findIndex(c=>!state?.cleared[c.id]);
  const page = stagePage ?? Math.floor((front < 0 ? CAMPAIGNS.length - 1 : front) / STAGE_PAGE);
  const turn = (to,label,mark) => `<button class="btn stage-turn" data-stage-page="${to}" aria-label="${label}" ${to<0||to>=pages?'disabled':''}>${mark}</button>`;
  const cards = CAMPAIGNS.slice(page*STAGE_PAGE,(page+1)*STAGE_PAGE).map((c,n) => {
    const i = page*STAGE_PAGE + n;
    const open = !loadIssue && (i===0 || state?.cleared[CAMPAIGNS[i-1].id]);
    const now = state?.campaign===c.id && (state.wave<=10 || state.coreOffer || state.offer);
    const done = state?.cleared[c.id];
    const progress = now ? state : state?.progress?.[c.id];
    const label = loadIssue ? '저장 복구 대기' : !open ? '이전 전장을 클리어하세요' : progress?.coreOffer ? '코어 보상 대기' : progress?.offer ? '퍽 보상 대기' : progress ? `이어하기 · ${progress.wave}/10` : done ? '다시 도전' : '출정하기';
    return `<button class="stage ${open?'':'locked'} ${now?'now':''}" ${now?'data-act="continue"':`data-start="${c.id}"`} ${open?'':'disabled'}>${picture('main/bg_'+c.id,'stage-bg')}<i class="stage-boss" style="background-image:url('${asset('anim/'+stageBoss[c.id])}')"></i>${open?'':'<i class="stage-lock"></i>'}${done?'<em class="stage-done">클리어</em>':''}<span class="stage-info"><small>STAGE ${i+1}</small><b>${c.name}</b><span class="stage-cta">${label}</span></span></button>`;
  }).join('');
  const recovery = loadIssue ? `<aside class="save-recovery" role="status"><p>${loadIssue} 새 게임을 확인하기 전까지 현재 저장을 보호합니다.</p><button class="btn" data-act="retry-load">다시 읽기</button>${original!==null?'<button class="btn" data-act="export-save">원본 내보내기</button>':''}${previous?'<button class="btn" data-act="restore-save">이전 저장 복구</button>':''}</aside>` : '';
  return `<div class="title-screen"><header class="title-head">${picture('ui/sym_wild','title-gem')}<h1>슬롯 디펜스</h1>${picture('ui/sym_wild','title-gem')}</header><div class="stage-row">${turn(page-1,'이전 전장','‹')}<div class="stages">${cards}</div>${turn(page+1,'다음 전장','›')}</div>${recovery}<footer class="title-foot"><p>${loadIssue?'':'전장마다 진행이 저장되고, 병사·성장·아이템은 함께 씁니다'}</p>${state||loadIssue?'<button class="btn" data-act="new-game">새 게임</button>':''}<button class="btn" data-act="settings">⚙ 설정</button></footer></div>`;
}
function dialog(title,contents,close=true){
  return `<div class="shade"><div class="game-dialog" role="dialog" aria-label="${title}">${close?'<button class="dialog-x" data-act="close-panel" aria-label="닫기">×</button>':''}<h2>${title}</h2>${contents}</div></div>`;
}
// 프리즘 합성: 재료 선택 → 종류 선택 → 결과 미리보기 → 확정. 되돌릴 수 없으므로 확정 단계를 둔다.
// 프리즘별로 지금 만들 수 있는지와 그 이유.
function recipeState(kind){
  const pool=state.army.filter(canFuse),have=c=>pool.some(u=>u.cls===c),required=PRISM_RECIPES[kind].required;
  const full=state.army.filter(u=>u.fused).length>=3,missing=!required.every(have),third=new Set(pool.map(u=>u.cls)).size<3;
  const label=owned(kind)?'보유 중':full?'보유 한도':missing?'재료 부족':third?'다른 병종 1명 필요':'합성 가능';
  return {have,label,ok:label==='합성 가능'};
}
// 별이 적고 대기석에 있는 병사부터 재료로 고른다. 전장에 있는 재료가 있으면 그 자리를 이어받도록 맨 앞에 둔다.
function autoMaterials(kind){
  const pool=state.army.filter(canFuse).sort((a,b)=>(a.star||0)-(b.star||0)||Number(a.x!==null)-Number(b.x!==null));
  const required=PRISM_RECIPES[kind].required,picked=required.map(c=>pool.find(u=>u.cls===c));
  picked.push(pool.find(u=>!required.includes(u.cls)));
  return picked.filter(Boolean).sort((a,b)=>Number(a.x===null)-Number(b.x===null)).map(u=>u.id);
}
function pickRecipe(kind){fusionRecipe=kind;fusion=kind?autoMaterials(kind):[];fusionPage=0;}
// 같은 병종을 누르면 교체하고, 새 병종은 필수가 아닌 자리에 넣는다.
function toggleMaterial(id){
  if(fusion.includes(id)){fusion=fusion.filter(x=>x!==id);return;}
  const find=v=>state.army.find(u=>u.id===v),cls=find(id).cls,required=PRISM_RECIPES[fusionRecipe].required;
  const same=fusion.findIndex(v=>find(v).cls===cls);
  if(same>=0){fusion=fusion.map((v,i)=>i===same?id:v);return;}
  if(fusion.length<3){fusion=[...fusion,id];return;}
  const spare=fusion.findIndex(v=>!required.includes(find(v).cls));
  if(spare>=0)fusion=fusion.map((v,i)=>i===spare?id:v);
}
function fusionPanel() {
  const candidates=state.army.filter(canFuse);
  const chosen=fusion.map(id=>candidates.find(u=>u.id===id)).filter(Boolean);
  const classes=chosen.map(u=>u.cls), kinds=fusionKinds(classes);
  const full=state.army.filter(u=>u.fused).length>=3;
  if (fuseKind&&kinds.includes(fuseKind)) {
    let result;
    try { result=last(act(state,{type:'fuse',ids:fusion,kind:fuseKind}).army); }
    catch { fuseKind=''; }
    if (result) {
      const stat=cardStat(result);
      const inherited=[...new Set(result.tr)];
      const omitted=[...new Set(chosen.flatMap(u=>[CLASSES[u.cls].trait,...(u.tr||[]),...EVO[u.cls][u.evo].tr]))].filter(t=>!inherited.includes(t)&&t!==PRISM_RECIPES[fuseKind].trait);
      const placement=result.x===null?'대기석':`${result.y+1}행 ${result.x+1}열`;
      return dialog('합성 결과',`<div class="fuse-result">${picture(prismArt(fuseKind))}<div><b>${unitName(result)} Lv.${result.lv} ${stars(result)}</b><p>체력 ${stat.mhp} · 공격 ${stat.atk} · 방어 ${stat.def} (훈련 포함 · 아이템·코어 제외)</p><p>${PRISM_RECIPES[fuseKind].description}</p><p>계승 특성 · ${inherited.map(t=>TRAITS[t]).join(' · ')||'없음'}<br>사라지는 특성 · ${omitted.map(t=>TRAITS[t]).join(' · ')||'없음'}</p><p>첫 재료의 위치 유지 · ${placement}</p><p class="warn">재료 ${chosen.map(unitName).join(' · ')} 3명과 전직 고유 스킬이 사라집니다.</p></div></div><div class="close-row"><button class="btn" data-act="fuse-back">뒤로</button><button class="btn danger-go" data-fuse="${fuseKind}">합성하기</button></div>`);
    }
  }
  const pageSize=6, order=[...candidates].sort((a,b)=>Number(fusion.includes(b.id))-Number(fusion.includes(a.id))||CLS.indexOf(a.cls)-CLS.indexOf(b.cls));
  // 선택을 바꿔도 카드 자리가 움직이지 않도록 병종 순서를 유지하고, 필수 병종만 앞으로 모은다.
  const required=PRISM_RECIPES[fusionRecipe]?.required||[];
  order.sort((a,b)=>Number(required.includes(b.cls))-Number(required.includes(a.cls))||CLS.indexOf(a.cls)-CLS.indexOf(b.cls)||a.id-b.id);
  const pages=Math.max(1,Math.ceil(order.length/pageSize));
  fusionPage=Math.min(fusionPage,pages-1);
  const recipes=Object.entries(PRISM_RECIPES).sort(([a],[b])=>Number(recipeState(b).ok)-Number(recipeState(a).ok)).map(([k,r])=>{
    const s=recipeState(k);
    const need=r.required.map(c=>`<i class="${s.have(c)?'has':'no'}">${s.have(c)?'✓':'✗'}${CLASS_NAME(c)}</i>`).join('');
    return `<button class="btn recipe ${s.ok?'ready':''} ${fusionRecipe===k?'picked':''}" ${s.ok?`data-recipe="${k}"`:'disabled'} aria-pressed="${fusionRecipe===k}">${picture(prismArt(k),'card-art')}<b>${r.name}</b><small class="need">${need}</small><em>${s.label}</em></button>`;
  }).join('');
  const picks=order.slice(fusionPage*pageSize,(fusionPage+1)*pageSize).map(u=>{
    const on=fusion.includes(u.id);
    return `<button class="btn material ${on?'picked':''}" data-fusion-unit="${u.id}" aria-pressed="${on}" ${fusionRecipe?'':'disabled'}>${picture('units/'+unitKey(u),'card-art')}<b>${unitName(u)}</b><small>${u.x===null?'대기석':`${u.y+1}행 ${u.x+1}열`} ${stars(u)}</small>${required.includes(u.cls)?'<span class="tag">필수</span>':''}${on?'<span class="check">✓</span>':''}</button>`;
  }).join('');
  const ready=chosen.length===3&&kinds.includes(fusionRecipe);
  const guide=full?'합성 프리즘은 3명까지 보유할 수 있어요.':!candidates.length?'전직 Lv.8 병사를 키워 합성 재료를 모으세요.':!fusionRecipe?'지금 만들 수 있는 프리즘이 없어요. ✗ 표시된 병종을 전직 Lv.8로 키우세요.':ready?'재료를 골라 뒀어요. 카드를 눌러 바꿀 수 있어요.':'필수 병종을 포함해 서로 다른 병종 3명을 고르세요.';
  return dialog('프리즘 합성',`<div class="fusion-content"><div class="choices recipes" aria-label="프리즘 조합표">${recipes}</div><p>${guide}</p><div class="choices materials" aria-label="합성 재료">${picks}${pages>1?`<button class="btn" data-act="fuse-page" aria-label="다음 재료 페이지">${fusionPage+1}/${pages} ›</button>`:''}</div></div><div class="close-row"><button class="btn primary" data-fuse-kind="${fusionRecipe}" ${ready?'':'disabled'}>합성 미리보기 ${chosen.length}/3</button></div>`);
}
const feedback = () => notice ? `<p class="panel-feedback" role="status">${notice}</p>` : '';
const perkCards = () => state.offer.map(p=>`<button class="btn" data-perk="${p}">${picture(perkArt[p],'card-art')}<b>${perkNames[p][0]}</b><small>${perkNames[p][1]}</small></button>`).join('');
// 이 코어는 와일드(조커)를 늘리므로 조커 그림을 쓴다.
const coreArt = id => id==='clover'?'ui/sym_wild':'core/'+id;
const coreCards = () => state.coreOffer.map(p=>`<button class="btn" data-core="${p}">${picture(coreArt(p),'card-art')}<b>${CORES[p].name}</b><small>${CORES[p].d}</small></button>`).join('');
const rerollButton = () => `<button class="btn" data-act="reroll" ${state.gem<1?'disabled':''}>다시 뽑기 · ${picture('ui/ic_gem','price-icon')} 1</button>`;
const balance = () => `<p class="panel-balance">보유 ${picture('ui/ic_gold','price-icon')} ${state.gold} · ${picture('ui/ic_gem','price-icon')} ${state.gem}</p>`;
function panels() {
  if(panel==='scout')return scoutPanel();
  if(panel==='codex')return dialog('도감',codexBody(codexTab,codexPage,asset,id=>Math.min(2.6,150/(enemyInk[id]||160)),page=>gearCodex(state,page,picture)));
  if(panel==='bag')return dialog('가방',`<div class="bag">${bagBody(state,bag,picture,unitName)}${feedback()}</div>`);
  if(state.offer)return dialog('퍽 선택',`${prepPicks()?countNote(PICK_NOTE):''}<div class="choices cards">${perkCards()}</div>${feedback()}`,false);
  if(state.coreOffer)return dialog('코어 선택',`${prepPicks()?countNote(PICK_NOTE):''}<p class="reward-note">${state.wave>10?'승리 보상입니다. 고른 코어는 다음에 들어가는 전장에서 쓰입니다.':'승리 보상입니다. 코어 하나를 고르면 계속할 수 있습니다.'}</p><div class="choices cards">${coreCards()}</div>${feedback()}<div class="close-row">${rerollButton()}</div>`,false);
  if(panel==='shop')return dialog('상점',`${balance()}<div class="choices cards shop-cards">${state.shop.map((id,i)=>{
    const status=itemStatus(id,i), item=ITEMS[id];
    return `<button class="btn" data-buy="${i}" ${status.blocked?'disabled':''}>${picture('item/'+id,'card-art')}<b>${item.name}</b><small>${item.d}<br>${status.blocked||`${picture('ui/ic_gold','price-icon')} ${item.g} · ${picture('ui/ic_gem','price-icon')} ${item.m}`}${status.count!==null?`<br>보유 ${status.count}/${ITEM_LIMIT}`:''}</small></button>`;
  }).join('')}</div>${feedback()}<div class="close-row"><button class="btn" data-act="refresh">새로고침 · ${picture('ui/ic_gold','price-icon')} ${shopRefreshCost(state)}</button></div>`);
  if(panel==='train')return dialog('병종 훈련',`${balance()}<p class="train-note">체력·공격력이 레벨당 4% 증가합니다. 합성 프리즘은 재료 세 병종의 훈련 평균을 적용합니다.</p><div class="choices cards train">${CLS.map(cls=>{
    const level=state.training[cls], maxed=level>=TRAIN_LIMIT, count=state.army.filter(u=>u.cls===cls).length;
    const fused=state.army.filter(u=>u.fused?.includes(cls)).length;
    return `<button class="btn" data-train="${cls}" ${maxed?'disabled':''}>${picture('units/'+cls,'card-art')}<b>${CLASSES[cls].name} Lv.${level}</b><small>체력·공격력 +${level*4}%<br>보유 ${count}명${fused?` · 융합 ${fused}명`:''}</small><span class="cost">${maxed?'최대 레벨':picture('ui/ic_gold','price-icon')+' '+trainCost(state,cls)}</span></button>`;
  }).join('')}</div>${feedback()}`);
  if(panel==='fusion')return fusionPanel();
  return '';
}
const symbolImg=v=>picture('ui/sym_'+(CLS[v]||'wild'));
// 스핀·넛지: 상태를 먼저 확정해 저장하고, 상단 재화와 대기석은 릴이 다 멈춘 뒤에 갱신한다.
function reelAction(a){const hud=app.querySelector('.hud'),foot=app.querySelector('.foot'),old=state.grid.slice();if(!action(a,true)){render();return;}mode='';if(matchMedia('(prefers-reduced-motion:reduce)').matches){settle();render();return;}spinning=a.type==='spin'?'spin':'nudge';render();app.querySelector('.hud').replaceWith(hud);hud.querySelector('.counter.gold b').textContent=state.gold;app.querySelector('.foot').replaceWith(foot);
const spin=a.type==='spin',cols=spin?[0,1,2]:[a.col],fillers=cols.map(c=>spin?[...Array.from({length:14+c*6},()=>symbolImg(Math.floor(Math.random()*7))),...[0,3,6].map(r=>symbolImg(old[c+r]))]:[symbolImg(old[c+6])]);
playReels(app.querySelector('.drawer-reels'),cols,state.grid.map(symbolImg),fillers,spin?[1000,1450,1950]:[320],()=>sfx('spin_stop'),()=>{spinning=false;settle();render();if(app.querySelector('.drawer-symbol.win'))sfx('merge');});}
// 실행 직후: 진행 중인 캠페인이 있으면 첫 화면을 건너뛰고 그 정비 화면으로 간다.
export function enterLast() {
  if(view==='campaign'&&!loadIssue&&!confirmNew&&state?.campaign&&(state.wave<=10||state.coreOffer)){
    settle();
    if (!state.pending&&state.spins>0&&state.lastPayout?.grid.every((value,index)=>value===state.grid[index])) lastResult=state.lastPayout;
    view='prep';
    render();
  }
}
const autoControl=()=>`<label class="auto"><input type="checkbox" data-auto ${autoPlay?'checked':''}> 자동 진행</label>`;
const bossWave=w=>w===5||w===10;
function bossHud() {
  if (!bossWave(sim.before.wave)) return '';
  const campaign=CAMPAIGNS.find(c=>c.id===sim.before.campaign);
  const id=sim.before.wave===5?campaign.mid:campaign.boss;
  return `<div class="bossbar" data-boss="${id}" role="progressbar" aria-label="${ENEMIES[id].name}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i><b>${ENEMIES[id].name}</b></div>`;
}
function updateSaveStatus() {
  app.classList.toggle('save-error',saveFailed&&!loadIssue&&!confirmNew);
  const status=saveStatus();
  app.querySelector('.save-indicator')?.remove();
  if(status)app.insertAdjacentHTML('beforeend',`<div class="save-indicator">${status}</div>`);
  document.querySelector('#settings-save').innerHTML=status;
}
function battleOverlay() {
  app.querySelector('.shade')?.remove();
  for (const tile of app.querySelectorAll('.tile [role=tooltip]')) tile.remove();
  if (panel==='codex') app.insertAdjacentHTML('beforeend',panels());
  else if(tip!==null) {
    const terrain=sim.before.terrain.find(t=>t.x===tip%8&&t.y===Math.floor(tip/8));
    app.querySelector(`[data-i="${tip}"]`)?.insertAdjacentHTML('beforeend',bubble(tip,null,terrain,true));
  }
}
function render() {
  if(state?.campaign&&!state.sharedGold){
    const had=state.gold;
    if(action({type:'shareGold'})&&state.gold>had)notice=`전장별 골드를 합쳤어요. +${state.gold-had}`;
  }
  const battle=view==='battle', result=view==='result';
  playMusic((battle||result)&&sim&&bossWave(sim.before.wave)?(sim.before.campaign==='void'&&sim.before.wave===10?'final':'boss'):state&&view!=='campaign'?state.campaign:'forest');
  fit();
  if(!state||view==='campaign'){
    app.className='app prep';
    app.innerHTML=`<div class="bg forest"></div>${campaignPanel()}`;
  } else if (battle||result) {
    if (!app.querySelector('.actors')) {
      app.innerHTML=`<div class="bg ${state.campaign}"></div>${hud()}${bossHud()}${board(true)}<footer class="foot battlefoot">${autoControl()}<button class="btn" data-act="speed">배속 ×${speed}</button><button class="btn" data-act="skip">건너뛰기</button></footer>`;
    }
    app.className='app battle'+(result?' result':'')+(bossWave(sim.before.wave)?' boss-wave':'');
    if (result) {
      app.querySelector('.hud').outerHTML=hud();
      app.querySelector('.battlefoot').hidden=true;
      app.querySelector('.bossbar')?.remove();
      battleOverlay();
      showResult();
    } else {
      battleOverlay();
      drawFrame();
    }
  } else {
    app.className='app prep'+(drawer&&drawerOpen?' spin':'');
    // 병종 제한이 생기기 전에 착용한 맞지 않는 장비는 가방으로 돌린다.
    if(misfits(state)&&action({type:'refit'}))notice='병종에 맞지 않는 장비를 가방으로 돌렸어요.';
    const overlay=panels(),scrolled=app.querySelector('.bag-list')?.scrollTop;
    app.innerHTML=`<div class="bg ${state.campaign}"></div>${hud()}${board(false)}${footer()}${drawer?spinDrawer():''}${notice&&!drawer&&!overlay?`<div class="game-notice" role="status">${notice}</div>`:''}${unitCard()}${overlay}`;
    if(scrolled)app.querySelector('.bag-list')?.scrollTo(0,scrolled);
  }
  updateSaveStatus();
  if(!result){clearTimeout(autoTimer);if(view==='prep')scheduleAuto();}
}
// 캐릭터 요소는 id별로 재사용한다. 매 프레임 새로 만들면 모션이 첫 컷에서 다시 시작해 멈춰 보인다.
const at=o=>({x:o.x/800*100,y:(o.y+.62)/3*100});
function actorNode(layer,key,cls,art,extra=''){let n=layer.nodes.get(key);if(!n){n=document.createElement('div');n.className=cls;n.innerHTML=`<i class="unit idle" style="background-image:url('${asset('anim/'+art)}')"></i>${extra}<div class="hp"><i></i></div>`;n.firstChild.style.setProperty('--unit-scale',scales[art]||1);layer.appendChild(n);layer.nodes.set(key,n);}return n;}
function pose(n,state){const el=n.firstChild,cls='unit '+state;if(el.className!==cls)el.className=cls;}
function place(n,o,dy){n.style.zIndex=isBoss(o.enemy)?1:2+Math.round(o.y*1.5);n.style.setProperty('--depth',(.92+.08*Math.max(0,Math.min(2,(o.y+dy)-.5))).toFixed(3));n.style.left=o.x/800*100+'%';n.style.top=(o.y+dy)/3*100+'%';n.lastChild.firstChild.style.width=Math.max(0,o.hp/o.mhp*100)+'%';}
function drawFrame(){if(!sim)return;const actors=app.querySelector('.actors');if(!actors)return;const i=Math.min(sim.index,sim.frames.length-1),f=sim.frames[i];if(!f)return;
if(!actors.nodes){actors.nodes=new Map();actors.innerHTML='<div class="telegraphs"></div><div class="fxlayer"></div>';sim.drawn=f.tick-1;sim.busy={};}
const prev=sim.frames[Math.max(0,i-1)],fx=actors.querySelector('.fxlayer');
const bossbar=app.querySelector('.bossbar');
if(bossbar){
  const boss=f.enemies.find(e=>e.enemy===bossbar.dataset.boss);
  const percent=boss?Math.max(0,Math.round(boss.hp/boss.mhp*100)):100;
  bossbar.firstElementChild.style.width=percent+'%';
  bossbar.setAttribute('aria-valuenow',percent);
}
setFxSpeed(speed);
// 지난 그리기 이후의 타격만 연출한다(건너뛴 프레임 포함, 최대 5틱).
const fresh=sim.events.filter(e=>e.tick>Math.max(sim.drawn,f.tick-5)&&e.tick<=f.tick&&(e.type==='damageEnemy'||e.type==='damageUnit'||e.type==='heal'||e.type==='bossAttack'));sim.drawn=f.tick;const swung=new Set();
for(const e of fresh){
  if(e.type==='bossAttack'){
    const frame=sim.frames[e.tick-sim.frames[0].tick]||f;
    const source=frame.enemies.find(x=>x.enemy===(e.source||e.enemy));
    if(!source)continue;
    sim.busy['e'+source.id]=f.tick+4;
    const fallback=frame.units.find(u=>u.id===e.target);
    const targets=e.targets||(fallback?[fallback]:[]);
    bossFx(fx,e.kind,at(source),targets.map(at),e.area);
    continue;
  }
  if(e.type==='heal'){const target=f.units.find(x=>x.id===e.id),u=f.units.find(x=>String(x.id)===e.source);if(!target)continue;if(u&&!swung.has('u'+u.id)){swung.add('u'+u.id);sim.busy['u'+u.id]=f.tick+4;burst(fx,'holy cast-ring prism-saint',at(u),26,360);sfx('heal',.5);}burst(fx,'healing prism-saint',at(target),20,480);dmgNum(fx,at(target),'+'+Math.round(e.amount),'heal');}else if(e.type==='damageEnemy'){const target=f.enemies.find(x=>x.id===e.id),u=f.units.find(x=>String(x.id)===e.source),info=sim.units.find(x=>String(x.id)===e.source);if(!target)continue;if(u&&info&&!swung.has('u'+u.id)){swung.add('u'+u.id);sim.busy['u'+u.id]=f.tick+4;attackFx(fx,info,at(u),at(target),null,null,Math.round(e.amount),0,false,info.kind==='ranger'||info.kind==='dragoon');}else dmgNum(fx,at(target),e.amount===0?'막음':Math.round(e.amount),e.amount===0?'blocked':'');}
else{const target=f.units.find(x=>x.id===e.id);if(!target)continue;const foe=f.enemies.filter(x=>x.enemy===e.source&&x.hp>0).sort((a,b)=>Math.abs(a.y-target.y)-Math.abs(b.y-target.y)||a.x-b.x)[0];if(foe)sim.busy['e'+foe.id]=f.tick+4;const signature=fresh.some(hit=>hit.type==='bossAttack'&&hit.tick===e.tick&&(hit.source||hit.enemy)===e.source&&(hit.targets?.some(t=>t.id===e.id)||hit.target===e.id));
if(!signature)burst(fx,'foe-hit',at(target),6,300);
dmgNum(fx,at(target),e.amount===0?'막음':'−'+Math.round(e.amount),e.amount===0?'blocked':'foe');}}
actors.querySelector('.telegraphs').innerHTML=sim.events.filter(e=>e.type==='telegraph'&&e.tick<=f.tick&&e.at>f.tick).map(e=>{let x=e.kind==='line'?0:(e.x||0)*12.5,y=(e.y||0)*100/3,w=e.kind==='line'?100:e.kind==='trap'?12.5:25,h=e.kind==='area'?200/3:100/3;return `<div class="telegraph" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%;right:auto;bottom:auto"></div>`}).join('');
for(const u of f.units){const info=sim.units.find(x=>x.id===u.id),n=actorNode(actors,'u'+u.id,'actor-ally',unitKey(info),levelTag(info)),was=prev.units.find(x=>x.id===u.id);place(n,u,1);n.classList.toggle('dead',u.hp<=0);if(u.hp<=0&&was?.hp>0)sfx('unit_die',.7);pose(n,u.hp<=0?'fallen':sim.busy['u'+u.id]>f.tick?'attack':was&&(was.x!==u.x||was.y!==u.y)?'walk':'idle');}
for(const e of f.enemies){const key='e'+e.id;if(e.hp<=0){const n=actors.nodes.get(key);if(n){n.remove();actors.nodes.delete(key);sfx(enemySize(e.enemy)>=100?'enemy_die_big':'enemy_die',.7);burst(fx,'foe-hit',at(e),10,360);}continue;}const n=actorNode(actors,key,'enemy',e.enemy),was=prev.enemies.find(x=>x.id===e.id);n.dataset.enemy=e.enemy;n.classList.toggle('wave-boss',e.enemy===bossbar?.dataset.boss);n.style.setProperty('--drop',enemyDrop[e.enemy]||0);n.style.setProperty('--hp-top',`${Math.max(0,((e.enemy==='d1'?.53:.906)-(enemyInk[e.enemy]||160)/256-.07)*100).toFixed(1)}%`);n.style.setProperty('--enemy-size',enemySize(e.enemy)+'px');place(n,e,1);pose(n,sim.busy[key]>f.tick?'attack':was&&(was.x!==e.x||was.y!==e.y)?'walk':'idle');}}
function scoutPanel() {
  const c=CAMPAIGNS.find(c=>c.id===state.campaign), w=state.wave;
  const incoming=waveEnemies(state,c,14), ids=incoming.map(e=>e.id);
  const counts=Object.entries(ids.reduce((a,id)=>(a[id]=(a[id]||0)+1,a),{}));
  const threats=[];
  if(ids.some(id=>ENEMIES[id].leak>=99))threats.push('보스 누수 시 성에 큰 피해');
  if(ids.some(id=>ENEMIES[id].rng>1500))threats.push('원거리 공격');
  if(ids.some(id=>ENEMIES[id].mv>=70))threats.push('빠른 돌파');
  if(ids.some(id=>ENEMIES[id].ability))threats.push('특수 능력 보유');
  const units=state.army.filter(u=>u.x!==null);
  const moved=choice=>{const dir=choice==='forward'?1:-1, occupied=new Set(units.map(u=>`${u.x}:${u.y}`));let count=0;for(const u of [...units].sort((a,b)=>dir*(b.x-a.x))){const x=u.x+dir;if(x>=0&&x<4&&!occupied.has(`${x}:${u.y}`)){occupied.delete(`${u.x}:${u.y}`);occupied.add(`${x}:${u.y}`);count++;}}return count;};
  return dialog(`${w}웨이브 정찰`,`<div class="scout"><p>등장 순서: ${ids.map((id,i)=>`${ENEMIES[id].name}(${incoming[i].y+1}행)`).join(' → ')}</p><p>구성: ${counts.map(([id,n])=>`${ENEMIES[id].name} ${n}명`).join(' · ')}</p><p>위험: ${threats.join(' · ')||'일반 공격'} · 지형 효과에 주의하세요.</p><p>전술을 고르세요. 배치는 전투 후에도 유지되며 이동한 칸의 지형 효과가 적용됩니다.</p><div class="choices scout-choices">${[['hold','현재 배치 유지','병사 위치를 그대로 유지합니다.'],['forward','전진','가능한 병사를 적 쪽으로 한 칸 이동합니다.'],['back','후퇴','가능한 병사를 성 쪽으로 한 칸 이동합니다.']].map(([id,name,desc])=>`<button class="btn ${tactic===id?'selected':''}" data-tactic="${id}" aria-pressed="${tactic===id}"><b>${name}</b><small>${desc}${id==='hold'?'':` (${moved(id)}명)`}</small></button>`).join('')}</div>${feedback()}<div class="close-row"><button class="btn primary" data-act="tactic-start">이 전술로 전투</button></div></div>`);
}
function prepareBattle(){
  if(!canContinue()){render();return;}
  tactic='hold'; panel='scout'; render();
}
function applyTactic(){
  const dir=tactic==='forward'?1:tactic==='back'?-1:0;
  if(dir){
    const units=state.army.filter(u=>u.x!==null).map(u=>({id:u.id,x:u.x,y:u.y})).sort((a,b)=>dir*(b.x-a.x));
    for(const u of units){const x=u.x+dir;if(x>=0&&x<4&&!state.army.some(v=>v.x===x&&v.y===u.y)){if(!action({type:'move',id:u.id,x,y:u.y}))return false;}}
  }
  return true;
}
function battle() {
  if(!canContinue()){render();return;}
  clearTimeout(autoTimer);
  const before=state;
  if(!action({type:'battle',rules:14})){render();return;}
  const result=state.lastBattle, payout=before.pending?state.lastPayout:null;
  sim={frames:result.events.filter(e=>e.type==='frame'),events:result.events,units:state.army,before,index:0,last:performance.now(),elapsed:0,result,
    gold:state.gold-before.gold-(payout?.gold||0),gem:state.gem-before.gem-(payout?.gem||0),castle:state.castle};
  speed=battleSpeed;
  drawer=false;
  drawerOpen=false;
  panel='';
  tip=null;
  clearTimeout(closing);
  view='battle';
  render();
  sfx('wave_start',.7);
  if(bossWave(before.wave))sfx('boss_roar');
  requestAnimationFrame(tick);
}
function tick(t){if(!sim||view!=='battle')return;sim.elapsed+=(t-sim.last)*speed;sim.last=t;const index=Math.min(sim.frames.length-1,Math.floor(sim.elapsed/100));if(index!==sim.index){sim.index=index;drawFrame();}if(sim.elapsed>=sim.frames.length*100){finish();return;}requestAnimationFrame(tick);}
function finish(){
  if(!sim||view!=='battle')return;
  view='result';
  panel='';
  tip=null;
  sfx(sim.result.win?'victory':'defeat');
  render();
}
const canContinue = () => !state.offer && !state.coreOffer && state.wave<=10;
// 전장의 최종 보스를 깼을 때의 엔딩. 색종이·불꽃은 CSS가 움직인다.
function showEnding(){
  const campaign=CAMPAIGNS.find(c=>c.id===state.campaign),all=CAMPAIGNS.every(c=>state.cleared[c.id]);
  const confetti=Array.from({length:48},(_,i)=>`<i style="left:${(i*37)%100}%;--d:${(i%12)*.27}s;--t:${3+(i%5)*.5}s;--c:${['#ffd75e','#ff6b6b','#7fe0ff','#c58bff','#8fe388'][i%5]}"></i>`).join('');
  const fireworks=[[12,22],[84,18],[24,52],[76,48],[50,12]].map(([x,y],i)=>`<b style="left:${x}%;top:${y}%;--d:${i*.55}s"></b>`).join('');
  app.querySelector('.shade')?.remove();
  app.insertAdjacentHTML('beforeend',`<div class="shade ending" role="dialog" aria-label="전장 클리어"><div class="end-fireworks" aria-hidden="true">${fireworks}</div><div class="end-confetti" aria-hidden="true">${confetti}</div><div class="end-body"><div class="end-trophy"><span></span>${picture('ending/trophy')}</div><h2>${all?'완전한 승리!':'전장 정복!'}</h2><p class="end-sub">${all?'모든 전장을 지켜냈습니다':`${campaign?.name||''}의 최종 보스를 물리쳤습니다`}</p><p class="end-rewards">${picture('ui/ic_gold','price-icon')} 골드 +${sim.gold} · ${picture('ui/ic_gem','price-icon')} 다이아 +${sim.gem}</p>${lootStrip(sim.result.loot,picture)}</div><div class="end-actions"><button class="btn primary" data-act="${state.coreOffer?'ending-next':'return'}">${state.coreOffer?'보상 고르기':'캠페인으로'}</button></div></div>`);
}
function showResult(){
  const result=sim.result, canGo=canContinue();
  if(result.win&&state.wave>10&&!sim.endingDone){clearTimeout(autoTimer);showEnding();return;}
  const choice=state.offer||state.coreOffer;
  const reason=state.offer?'퍽을 하나 고르세요.':state.coreOffer?'코어 보상을 하나 고르세요.':state.wave>10?'전장 클리어!':!autoPlay?'':!result.win?'패배로 자동 진행을 멈췄어요.':saveFailed?'저장에 실패해 자동 진행을 멈췄어요.':'';
  const counting=autoPicks()||autoOn()&&canGo;
  const status=counting?countNote(choice?PICK_NOTE:'다음 웨이브를 시작합니다'):reason?`<p class="outcome-status stop" role="status">${reason}</p>`:'';
  const rewards=result.collapsed?'':`<p class="outcome-rewards">${picture('ui/ic_gold','price-icon')} 골드 +${sim.gold-(result.bossReward?.gold||0)} · ${picture('ui/ic_gem','price-icon')} 다이아 +${sim.gem-(result.bossReward?.gem||0)}</p>`;
  const harm=result.castleDamage??Math.min(sim.before.castle,result.leaked);
  const damage=result.win?'':`<p class="outcome-rewards">${result.collapsed?'성이 무너졌습니다 · 1웨이브부터 다시 시작합니다 (병사·훈련·아이템 유지)':`누수 ${result.leaked} · 성 피해 ${harm} · 성 체력 ${sim.before.castle} → ${sim.castle}`}</p>`;
  const options=choice?`<div class="choices cards outcome-perks">${state.offer?perkCards():coreCards()}</div>`:'';
  const bonus=result.bossReward;
  const chest=bonus?`<div class="boss-reward">${picture('ending/trophy')}<b>보스 격파 보상</b><span>${picture('ui/ic_gold','price-icon')}+${bonus.gold}</span><span>${picture('ui/ic_gem','price-icon')}+${bonus.gem}</span>${bonus.nudge?`<span>넛지 +${bonus.nudge}</span>`:''}</div>`:'';
  app.querySelector('.shade')?.remove();
  app.insertAdjacentHTML('beforeend',`<div class="shade"><div class="outcome ${choice?'choosing':''}" role="dialog" aria-label="전투 결과"><b>${result.win?'승리!':'패배'}</b>${rewards}${chest}${lootStrip(result.loot,picture)}${damage}${status}${options}${feedback()}<div class="outcome-actions">${state.wave>10?'':autoControl()}${state.coreOffer?rerollButton():''}<button class="btn" data-act="return">${state.wave>10?(state.coreOffer?'나중에 선택':'캠페인'):'정비하기'}</button>${canGo?`<button class="btn primary" data-act="next">${result.win?'다음 웨이브':'다시 도전'}</button>`:''}</div></div></div>`);
  scheduleAuto();
}
const autoOn=()=>view==='result'&&autoPlay&&sim?.result.win&&state.wave<=10&&!saveFailed;
// 자동 진행: 3초를 센 뒤 넘어간다. 퍽·코어를 그동안 고르지 않으면 아무거나 고른다.
const autoPicks=()=>autoOn()&&!!(state.offer||state.coreOffer);
// 선택을 남긴 채 정비 화면에 있을 때(다시 열기·정비하기)도 센다. 고르기만 하고 전투는 시작하지 않는다.
const prepPicks=()=>view==='prep'&&autoPlay&&!!(state.offer||state.coreOffer)&&state.wave<=10&&!saveFailed;
const countNote=text=>`<p class="outcome-status go countdown" role="status"><b data-count>3</b> ${text}</p>`;
const PICK_NOTE='고르지 않으면 아무거나 선택하고 넘어갑니다';
function countdown(left){
  const label=app.querySelector('[data-count]');
  if(label)label.textContent=left;
  autoTimer=setTimeout(()=>{
    if(!document.querySelector('#settings').hidden||!(autoOn()||prepPicks()))return;
    if(left>1){countdown(left-1);return;}
    const options=state.offer||state.coreOffer,inResult=view==='result';
    if(options){
      const pick=options[Math.floor(Math.random()*options.length)];
      if(!action(state.offer?{type:'perk',perk:pick}:{type:'core',core:pick,rules:6})||saveFailed){render();return;}
    }
    if(inResult)nextWave(true);
    else render();
  },1000);
}
function scheduleAuto(){
  clearTimeout(autoTimer);
  if((prepPicks()||autoOn()&&(autoPicks()||canContinue()))&&document.querySelector('#settings').hidden)countdown(3);
}
function leaveResult(){
  clearTimeout(autoTimer);
  if(sim?.result.win)lastResult=null;
  sim=null;
  view=state.wave>10?'campaign':'prep';
  selected=null;
  panel='';
  tip=null;
  notice='';
}
function nextWave(automatic=false){
  if(view!=='result'||!canContinue())return;
  leaveResult();
  app.querySelector('.field')?.remove();
  if(automatic)battle(); else prepareBattle();
}
app.addEventListener('change',e=>{
  if(!e.target.matches('[data-auto]'))return;
  autoPlay=e.target.checked;
  try{localStorage.setItem('slot-defense.auto',autoPlay?'1':'0');}catch{/* 이번 실행에만 적용 */}
  if(view==='result')showResult();
});
// 끌어다 놓기: 병사 위 = 흡수, 빈 칸 = 이동, 대기석 = 회수.
const unitAt=el=>{if(!el)return null;const b=el.closest('[data-unit]');if(b)return state.army.find(u=>u.id===Number(b.dataset.unit));const t=el.closest('.tile.deploy');if(!t)return null;const i=Number(t.dataset.i);return state.army.find(u=>u.x===i%8&&u.y===Math.floor(i/8))||null;};
function dropAt(source,el){const target=unitAt(el);if(target){if(target.id===source.id)return null;const m=mergePreview(source,target);return m?{kind:'merge',target,el:el.closest('[data-unit],.tile'),text:`${unitName(target)} ${m.gain}`}:{kind:'no',el:el.closest('[data-unit],.tile'),text:'더 흡수할 수 없어요'};}
const t=el?.closest('.tile.deploy');if(t){const i=Number(t.dataset.i);return {kind:'move',x:i%8,y:Math.floor(i/8),el:t,text:''};}
return source.x!==null&&el?.closest('.dock')?{kind:'recall',el:el.closest('.dock'),text:'대기석으로'}:null;}
bindDrag(app,{source:el=>view==='prep'&&!drawer&&!panel&&!spinning&&!state.offer&&!state.coreOffer?unitAt(el):null,
art:u=>asset('units/'+unitKey(u)),hover:dropAt,
drop:(source,el)=>{const to=dropAt(source,el);if(!to||to.kind==='no'){if(to){sfx('bad');}render();return;}
if(to.kind==='merge'){if(action({type:'absorb',source:source.id,target:to.target.id}))selected=to.target.id;}else{action({type:'move',id:source.id,x:to.x??null,y:to.y??null});selected=null;}
render();if(to.kind==='merge')app.querySelector(to.target.x===null?`[data-unit="${to.target.id}"]`:`[data-i="${to.target.y*8+to.target.x}"]`)?.classList.add('merged');}});
function codexClick(d) {
  if(d.codex) { codexTab=d.codex; codexPage=0; }
  else if(d.codexPage!==undefined) codexPage=Number(d.codexPage);
  else if(d.act==='close-panel') panel='';
  else return false;
  render();
  return true;
}
function saveControl(a) {
  if(a==='export-save'){exportSave();return true;}
  if(a!=='retry-save')return false;
  if(state)persist();
  if(spinning)updateSaveStatus();else render();
  return true;
}
document.querySelector('#settings-save').addEventListener('click',e=>saveControl(e.target.closest('button')?.dataset.act));
app.addEventListener('click',e=>{
  const el=e.target.closest('button,[data-i]');
  if (!el) {
    if(tip!==null&&view!=='result'){tip=null;render();}
    return;
  }
  const d=el.dataset, a=d.act;
  if(saveControl(a))return;
  if(d.tactic && panel==='scout'){tactic=d.tactic;render();return;}
  if(a==='tactic-start' && panel==='scout'){if(applyTactic()){panel='';battle();}else render();return;}
  if(spinning)return;
  if(el.tagName==='BUTTON'&&a!=='roll'&&!d.nudge)sfx(['shop','train','codex','drawer'].includes(a)?'lock':'tap',.6);
  if(a==='settings'){document.querySelector('#settings').hidden=false;clearTimeout(autoTimer);return;}
  if(view==='result'){
    if(a==='return'){leaveResult();render();}
    else if(a==='next')nextWave();
    else if(a==='ending-next'){sim.endingDone=true;showResult();}
    else if(d.perk||d.core||a==='reroll'){
      action(d.perk?{type:'perk',perk:d.perk}:d.core?{type:'core',core:d.core,rules:6}:{type:'rerollCore'});
      render();
    }
    return;
  }
  if(a==='codex'){
    panel='codex';
    tip=null;
    notice='';
    render();
    return;
  }
  if(panel==='codex'){codexClick(d);return;}
  if(d.i!==undefined&&!drawer&&!panel){
    const i=Number(d.i), shown=view==='battle'?sim.before:state;
    const shownTerrain=tip!==i&&shown.terrain.some(t=>t.x===i%8&&t.y===Math.floor(i/8));
    const had=tip;
    tip=shownTerrain?i:null;
    if(view==='battle'||i%8>=4||had===i){render();return;}
  } else {
    tip=null;
  }
  if(view==='battle'){
    if(a==='skip')finish();
    else if(a==='speed'){
      speed=speed===1?2:speed===2?4:1;
      battleSpeed=speed;
      try{localStorage.setItem('slot-defense.speed',String(speed));}catch{/* 이번 실행에만 적용 */}
      el.textContent=`배속 ×${speed}`;
    }
    return;
  }
  if(a==='campaign'){view='campaign';panel='';notice='';render();return;}
  if(view==='campaign'){
    if(d.stagePage!==undefined){stagePage=Number(d.stagePage);render();return;}
    if(a==='retry-load'){
      readSave();
      if(!loadIssue)enterLast();
      render();
    } else if(a==='new-game'||a==='restore-save'){
      confirmNew=a==='restore-save'?'backup':'new';
      render();
    } else if(a==='cancel-new'){
      confirmNew='';
      render();
    } else if(a==='confirm-new'&&confirmNew){
      const next=confirmNew==='backup'?previous:act(createGame(Date.now()>>>0),{type:'start',campaign:'forest'});
      if(next&&persist(next,true)){
        state=next;
        confirmNew='';
        lastResult=null;
        benchPage=0;
        selected=null;
        view=state.wave>10&&!state.coreOffer?'campaign':'prep';
        settle();
      }
      render();
    } else if(!loadIssue&&(d.start||a==='continue')){
      if(d.start){
        if(!state)state=createGame(Date.now()>>>0);
        if(!action({type:'start',campaign:d.start,resume:true,rules:6})){render();return;}
      }
      view='prep';
      benchPage=0;
      selected=null;
      panel='';
      if(d.start)lastResult=null;
      settle();
      render();
    }
    return;
  }
  if(a==='drawer'){
    clearTimeout(closing);
    drawer=true;
    drawerOpen=false;
    notice='';
    render();
    app.querySelector('.drawer').getBoundingClientRect();
    drawerOpen=true;
    app.classList.add('spin');
    return;
  }
  if(a==='close-drawer'){
    if(state.pending)action({type:'resolve'});
    notice=payoutText(lastResult);
    mode='';
    drawerOpen=false;
    app.classList.remove('spin');
    closing=setTimeout(()=>{drawer=false;render();},420);
    return;
  }
  if(a==='roll'){reelAction({type:'spin'});return;}
  if(a==='blast'){mode=mode==='blast'?'':'blast';render();return;}
  if(d.nudge){const [col,dir]=d.nudge.split(':').map(Number);reelAction({type:'nudge',col,dir,rules:8});return;}
  if(d.symbol!==undefined&&mode==='blast'){
    if(action({type:'blast',index:Number(d.symbol)}))settle();
    mode='';
    render();
    return;
  }
  if(d.cardTab){cardTab=d.cardTab;render();return;}
  if(d.unit){selected=Number(d.unit);render();return;}
  if(d.i!==undefined&&!drawer&&!panel){
    const i=Number(d.i), x=i%8,y=Math.floor(i/8);
    const u=state.army.find(u=>u.x===x&&u.y===y);
    if(u&&selected===u.id){action({type:'move',id:u.id,x:null,y:null});selected=null;}
    else if(u)selected=u.id;
    else if(selected!==null)action({type:'move',id:selected,x,y});
    render();
    return;
  }
  if(a==='battle'){prepareBattle();return;}
  if(a==='bench-page'){
    benchPage=(benchPage+1)%Math.ceil(state.army.filter(u=>u.x===null).length/5);
  } else if(a==='deselect')selected=null;
  else if(a==='recall')action({type:'move',id:selected,x:null,y:null});
  else if(a==='shop'||a==='train'){
    panel=a;
    mode='';
    notice='';
  } else if(a==='bag'||a==='bag-unit'){
    panel='bag';
    bag.unit=a==='bag-unit'?selected:null;
    bag.item=null;
    mode='';
    notice='';
  } else if(d.gearItem){bag.item=d.gearItem;notice='';}
  else if(d.equip)action({type:'equip',id:bag.unit,gear:d.equip,rules:11});
  else if(d.unequip)action({type:'unequip',id:Number(d.wearer),slot:d.unequip});
  else if(a==='auto-equip'){
    const plan=autoPlan(state);
    if(plan.filter(p=>action({type:'equip',...p,rules:11},true)).length){sfx('merge');notice=`장비 ${plan.length}개를 장착했어요.`;}
  }
  else if(a==='close-panel'){
    panel='';
    mode='';
    fusion=[];
    fuseKind='';
    notice='';
  } else if(d.buy!==undefined){
    const item=ITEMS[state.shop[Number(d.buy)]];
    if(action({type:'buy',index:Number(d.buy)}))notice=`${item.name} 구매 완료`;
    else if(notice==='재화가 부족합니다.')notice=`재화가 부족합니다. ${item.name}에 골드 ${item.g} · 다이아 ${item.m} 필요`;
  } else if(d.train){
    const cost=trainCost(state,d.train);
    if(action({type:'train',cls:d.train}))notice=`${CLASSES[d.train].name} 훈련 완료 · Lv.${state.training[d.train]}`;
    else if(notice==='골드가 부족합니다.')notice=`골드가 부족합니다. ${cost} 필요`;
  } else if(a==='refresh')action({type:'shopRefresh'});
  else if(d.perk)action({type:'perk',perk:d.perk});
  else if(d.core){if(action({type:'core',core:d.core,rules:6})&&state.wave>10)view='campaign';}
  else if(a==='reroll')action({type:'rerollCore'});
  else if(d.evolve)action({type:'evolve',id:selected,choice:d.evolve});
  else if(a==='fusion'){
    panel='fusion';
    fuseKind='';
    const open=Object.keys(PRISM_RECIPES).filter(k=>recipeState(k).ok),own=state.army.find(u=>u.id===selected)?.cls;
    pickRecipe(open.find(k=>PRISM_RECIPES[k].required.includes(own))||open[0]||'');
  } else if(d.recipe){
    pickRecipe(d.recipe);
  } else if(a==='fuse-page'){
    fusionPage=(fusionPage+1)%Math.ceil(state.army.filter(canFuse).length/6);
  } else if(d.fuseKind)fuseKind=d.fuseKind;
  else if(a==='fuse-back')fuseKind='';
  else if(d.fusionUnit){
    toggleMaterial(Number(d.fusionUnit));
  } else if(d.fuse&&action({type:'fuse',ids:fusion,kind:d.fuse})){
    panel='';
    const unit=last(state.army);
    selected=unit.id;
    fusion=[];
    fuseKind='';
    notice=`${unitName(unit)} 합성 성공!`;
  }
  render();
});
const soundButton=document.querySelector('#sound-toggle');const soundLabel=()=>soundButton.textContent=soundOn()?'소리 끄기':'소리 켜기';soundLabel();soundButton.addEventListener('click',()=>{setSound(!soundOn());soundLabel();});
document.querySelector('#settings-close').addEventListener('click',()=>{
  document.querySelector('#settings').hidden=true;
  if(view==='result')showResult();
  else if(view==='prep')render();
});
render();
