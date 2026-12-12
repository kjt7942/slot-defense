import { ENEMIES, CLS, LINES } from './data.mjs';
import { evaluateGrid, nudge, blast, WILD } from './slots.mjs';
import { absorb, evolve, fuse, maxLevel, canStar } from './growth.mjs';
import { fight } from './battle.mjs';
import { CAMPAIGNS, COMMON_PERKS, GEAR_PRESSURE, VETERAN_PRESSURE } from './campaigns.mjs';
import { CORES, CORE_IDS, ITEMS, ITEM_IDS } from './economy.mjs';
import { GEAR, GEAR_IDS, BAG_LIMIT, gearCount, gearFree, fits } from './gear.mjs';

const findCampaign = id => {
  const campaign = CAMPAIGNS.find(c => c.id === id);
  if (!campaign) throw new Error('unknown campaign');
  return campaign;
};
// Campaign state and actions contain plain objects, arrays and primitive values.
function copyPlain(value) {
  if (Array.isArray(value)) return value.map(copyPlain);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(Object.entries(value).map(([key, entry]) => [key, copyPlain(entry)]));
}
function copy(value) {
  return typeof structuredClone === 'function' ? structuredClone(value) : copyPlain(value);
}
function random(s) {
  s.rng = (s.rng + 0x6d2b79f5) >>> 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const placed = s => s.army.filter(u => u.x != null && u.y != null);
const hasCore = (s, id) => s.cores.includes(id);
const itemCount = (s, id) => s.items.filter(item => item === id).length;
const consumable = item => !!(item.gold || item.gem);
const itemMaxed = (s, id) => !consumable(ITEMS[id]) && itemCount(s, id) >= 3;
export const itemSum = (s, key) => ITEM_IDS.reduce((total, id) =>
  total + (ITEMS[id][key] || 0) * Math.min(3, itemCount(s, id)), 0);
export const trainCost = (s, cls) => 100 + 65 * s.training[cls] + 4 * s.training[cls] ** 2;
export const shopRefreshCost = s => 50 + 30 * s.shopRefreshes + 12 * s.shopRefreshes * (s.shopRefreshes - 1);
export const spinPrice = s => {
  const free = (hasCore(s, 'dice') ? 1 : 0) + itemSum(s, 'free');
  if (s.spins < free) return 0;
  const base = Math.max(10, 26 + 7 * s.spins + Math.floor((s.wave - 1) / 4) - itemSum(s, 'cheap'));
  return Math.floor(base * (s.discount ? .5 : 1));
};
function sample(s, values, count) {
  const pool = [...values], selected = [];
  while (selected.length < count && pool.length) {
    selected.push(pool.splice(Math.floor(random(s) * pool.length), 1)[0]);
  }
  return selected;
}
function rollShop(s) {
  s.shop = sample(s, ITEM_IDS.filter(id => !itemMaxed(s, id)), 5);
  s.bought = [];
}
function offerCores(s) {
  s.coreOffer = sample(s, CORE_IDS.filter(id => !hasCore(s, id)), 3);
}
function symbol(s) {
  const active = s.campaign !== 'forest' ? 6 : s.wave <= 2 ? 4 : s.wave <= 4 ? 5 : 6;
  const weights = Array(active).fill(10);
  if (hasCore(s, 'crown')) {
    const counts = CLS.map(cls => s.army.filter(u => u.cls === cls).length);
    const best = counts.slice(0, active).indexOf(Math.max(...counts.slice(0, active)));
    if (counts[best] > 0) weights[best] += 8;
  }
  weights.push(hasCore(s, 'clover') ? 6 : 2);
  let n = Math.floor(random(s) * weights.reduce((a, b) => a + b, 0));
  for (let i = 0; i < weights.length; i++) {
    if (n < weights[i]) return i === active ? WILD : i;
    n -= weights[i];
  }
}
function grid(s) { return Array.from({ length: 9 }, () => symbol(s)); }
function addUnit(s, cls) {
  if (s.army.length >= 15 + (hasCore(s, 'compass') ? 1 : 0)) {
    const candidates = s.army.filter(u => u.lv < maxLevel(u));
    const same = candidates.filter(u => u.cls === cls).sort((a, b) => b.lv - a.lv)[0];
    let target = same || candidates.sort((a, b) => a.lv - b.lv)[0];
    if (!target) {
      target = s.army.filter(canStar).sort((a, b) =>
        (b.cls === cls) - (a.cls === cls) || (a.star || 0) - (b.star || 0) ||
        (b.sxp || 0) - (a.sxp || 0))[0];
    }
    if (target) absorb({ cls, lv: 1, tr: [] }, target);
    else s.gold += 50;
    return false;
  }
  const pos = Array.from({length:12},(_,i)=>({x:3-Math.floor(i/3), y:i%3})).find(p => !placed(s).some(u => u.x === p.x && u.y === p.y));
  const deploy = placed(s).length < 9 && pos;
  s.army.push({ id:s.nextId++, cls, lv:1, evo:'', tr:[], x:deploy ? pos.x : null,
    y:deploy ? pos.y : null, hpx: hasCore(s, 'anvil') ? 120 : 100 });
  return true;
}
function terrainFor(s, c) {
  const seed = ((s.seed ^ Math.imul(CAMPAIGNS.indexOf(c)+1, 0x9e3779b1)) >>> 0);
  const temp = {rng:seed}, cells = Array.from({length:12},(_,i)=>({x:i%4,y:Math.floor(i/4)})), out=[];
  while (out.length < c.terrainCount) {
    const p=cells.splice(Math.floor(random(temp)*cells.length),1)[0];
    const index=(p.y*4+p.x+(c.id==='volcano'?s.wave-1:0))%12;
    out.push({ x:index%4, y:Math.floor(index/4), type:c.terrain });
  }
  return out;
}
function payout(s, cost = 0, only = null) {
  const result = only ? only(evaluateGrid(s.grid)) : evaluateGrid(s.grid);
  const previous = s.lastWin;
  if (result.jack >= 0) addUnit(s, 'pr');
  for (const [index, line] of result.lines.entries()) {
    const cls = CLS[line.cls];
    addUnit(s, cls);
    if (hasCore(s, 'horseshoe')) s.gold += 30;
    if (hasCore(s, 'lantern') && s.lastWin === cls) addUnit(s, cls);
    if (index === 0 && s.perks.includes('chain') && previous === cls) addUnit(s, cls);
    s.lastWin = cls;
  }
  if (!only && !result.lines.length && hasCore(s, 'mirror')) {
    const counts = s.grid.map(symbol => s.grid.filter(value => value === symbol).length);
    if (counts.some(count => count >= 4)) s.gem++;
  }
  if (!only && !result.lines.length && s.perks.includes('refund') && !s.refunded) {
    s.gold += cost;
    s.refunded = true;
  }
  return result;
}
function resolveGrid(s) {
  if (!s.pending) return;
  settlePay(s, s.pendingCost);
}
function settlePay(s, cost, only = null) {
  const before = copy(s.army), gold = s.gold, gem = s.gem;
  const result = payout(s, cost, only);
  const previous = new Map(before.map(u => [u.id, u]));
  s.lastPayout = {
    grid: [...s.grid], lines: result.lines, jack: result.jack,
    recruited: s.army.filter(u => !previous.has(u.id)).map(u => ({id:u.id, cls:u.cls})),
    absorbed: s.army.filter(u => {
      const old = previous.get(u.id);
      return old && (old.lv !== u.lv || old.star !== u.star || old.sxp !== u.sxp);
    }).map(u => ({id:u.id, cls:u.cls})),
    gold: s.gold - gold, gem: s.gem - gem
  };
  s.pending = false;
  s.pendingCost = 0;
}
function nudgePaid(s, a) {
  const old = s.grid, before = evaluateGrid(old);
  s.grid = nudge(old, a.col, a.dir);
  s.nudges--;
  const changed = line => LINES[line.li].some(i => old[i] !== s.grid[i]);
  settlePay(s, 0, result => ({
    lines: result.lines.filter(changed),
    jack: result.jack >= 0 && result.jack !== before.jack ? result.jack : -1
  }));
}
// 캠페인마다 따로 이어지는 값. 병사·훈련·아이템·다이아·클리어 기록은 모든 전장이 함께 쓴다.
// 골드도 shareGold 이후에는 함께 쓴다.
const RUN_KEYS = ['wave','gold','castle','perks','offer','cores','coreOffer','attempts','replay','refunded','blastUsed',
  'nudges','spins','fresh','discount','lastWin','grid','terrain','shop','bought','shopRefreshes','carried'];
// rules 6: 전장을 끝내며 고른 코어는 다음에 들어가는 전장에서 효력을 낸다.
function takeCarried(s) {
  const id = s.carryCore;
  if (!id || s.wave > 10) return;
  delete s.carryCore;
  if (hasCore(s, id)) return;
  s.cores.push(id);
  s.carried = [...(s.carried || []), id];
  if (id === 'hourglass') s.nudges++;
}
function start(s, id, resume, rules = 0) {
  resolveGrid(s);
  // 골드를 함께 쓰는 저장은 전장을 옮기거나 다시 시작해도 가진 골드를 그대로 둔다.
  const kept = s.sharedGold && s.campaign ? s.gold : null;
  enter(s, id, resume, rules);
  if (kept !== null) s.gold = kept;
}
function enter(s, id, resume, rules) {
  const c = findCampaign(id);
  // resume이 없는 예전 저장 기록은 옛 규칙(항상 1웨이브)으로 재생한다.
  if (resume) {
    s.progress ||= {};
    if (s.campaign && (s.wave <= 10 || s.coreOffer)) s.progress[s.campaign] = copy(Object.fromEntries(RUN_KEYS.filter(k => s[k] !== undefined).map(k => [k, s[k]])));
    const saved = s.progress[id];
    delete s.progress[id];
    delete s.carried;
    if (saved) {
      Object.assign(s, copy(saved), { campaign: id, lastBattle: null, pending: false, pendingCost: 0 });
      if (rules >= 6) takeCarried(s);
      return;
    }
  }
  s.cores = [];
  s.campaign = id;
  s.wave = 1;
  Object.assign(s, {
    campaign: id, wave: 1, gold: 450, castle: 5, perks: [], offer: null,
    attempts: 0, replay: !!s.cleared[id], refunded: false, blastUsed: false,
    nudges: 1, spins: 0, discount: false, lastWin: null, grid: grid(s),
    terrain: terrainFor(s, c), lastBattle: null, pending: false, pendingCost: 0,
    coreOffer: null, shopRefreshes: 0
  });
  rollShop(s);
  if (rules >= 6) takeCarried(s);
}
export function createGame(seed = 1) {
  if (!Number.isInteger(seed)) throw new Error('integer seed required');
  const s = { version:3, seed:seed>>>0, rng:seed>>>0, nextId:1, army:[], campaign:null,
    cleared:{}, history:[], cores:[], items:[], gem:1,
    training:Object.fromEntries(CLS.map(cls => [cls, 0])) };
  for (const cls of ['sw','bw']) addUnit(s,cls);
  return s;
}
function laterWave(s, c) {
  const wave = s.wave, count = 2 + Math.floor(wave * .6), m = c.m;
  const scaled = (id, y, hp, atk) => ({ id, y, hpScale: hp / ENEMIES[id].hp, atkScale: atk / ENEMIES[id].atk, minion: c.minion });
  const out = Array.from({ length: count }, (_, i) => {
    const id = c.normals[(wave - 1 + i) % Math.min(c.normals.length, 2 + Math.floor(wave / 2))];
    return { id, y: i % 3, hpScale: 5.5 * m * (.75 + wave * .025), atkScale: 2.3 * m ** .8, minion: c.minion };
  });
  if (wave === 5) out.push(scaled(c.mid, wave % 3, 3200 * m, 105 * m ** .8));
  if (wave === 10) out.push(scaled(c.boss, wave % 3, 3800 * m, 100 * m ** .8));
  return out;
}
export function waveEnemies(s,c,rules = 0) {
  const list = baseWave(s, c, rules);
  const f = (rules >= 12 ? GEAR_PRESSURE[c.id] : 1) * (rules >= 13 ? VETERAN_PRESSURE[c.id] : 1);
  // 새 규칙에서는 초반 숲의 모집 운을 완화하고, 보스 사이에 밀집 공세와 숨 돌릴 틈을 번갈아 둔다.
  const rhythm = rules >= 14 ? [1, 1, 1, 1, 1, 1, 1.08, .94, 1.12, .96, 1][s.wave] ?? 1 : 1;
  const opening = rules >= 14 && c.id === 'forest' ? [1, .8, .85, .93][s.wave] ?? 1 : 1;
  const interval = rules >= 14 ? ({4:20, 6:10, 7:20, 8:10, 9:20}[s.wave] || 15) : 15;
  return list.map((e, i) => ({ ...e, hpScale: e.hpScale * f * rhythm * opening,
    atkScale: e.atkScale * f ** .8 * opening, ...(rules >= 14 ? { spawnDelay: i && (s.wave === 5 || s.wave === 10) && i === list.length - 1 ? 25 : interval } : {}) }));
}
function baseWave(s,c,rules) {
  if (c.m) return laterWave(s, c);
  const wave = s.wave, count = 2 + Math.floor(wave * .6), out=[];
  for (let i = 0; i < count; i++) {
    const enemyIndex = (wave - 1 + i) % Math.min(c.normals.length, 2 + Math.floor(wave / 2));
    const healthMultiplier = c.id === 'volcano' ? 6 : c.id === 'dungeon' ? 2.3 : 1;
    const attackMultiplier = c.id === 'volcano' ? 3.2 : c.id === 'dungeon' ? 1.7 : 1;
    out.push({
      id: c.normals[enemyIndex], y: i % 3,
      hpScale: c.scale * (.55 + wave * .025) * healthMultiplier,
      atkScale: c.scale * .65 * attackMultiplier
    });
  }
  if (wave === 5 || wave === 10) {
    const bossMultiplier = c.id === 'volcano' ? 3 : c.id === 'dungeon' ? 1.7 : 1;
    // rules 6: 뒤로 전장이 더 늘어나므로 화산 최종 보스를 중간 단계 세기로 낮춘다.
    const eased = rules >= 6 && c.id === 'volcano' && wave === 10;
    out.push({id:wave===5?c.mid:c.boss, y:wave%3,
      hpScale:c.scale * .08 * (eased ? 2.4 : bossMultiplier), atkScale:c.scale * .4 * (eased ? 2 : bossMultiplier)});
  }
  return out;
}
// rules 10: 웨이브를 막으면 일반 장비, 5·10웨이브 보스는 그 전장의 레어, 최종 보스는 보물도 준다.
// 레어는 아직 없는 것부터 나와 모으기 쉽다.
function loot(s, campaign, wave) {
  const pick = ids => ids[Math.floor(random(s) * ids.length)];
  const of = grade => GEAR_IDS.filter(id => GEAR[id].grade === grade && (grade === 'common' || GEAR[id].from === campaign));
  const gain = id => {
    const fresh = !gearCount(s, id);
    s.bag ||= {};
    s.bag[id] = Math.min(BAG_LIMIT, gearCount(s, id) + 1);
    return { id, fresh };
  };
  const out = [];
  if (wave === 10) out.push(gain(pick(of('treasure'))));
  if (wave === 5 || wave === 10) {
    const rares = of('rare'), missing = rares.filter(id => !gearCount(s, id));
    out.push(gain(pick(missing.length ? missing : rares)));
  }
  out.push(gain(pick(of('common'))));
  return out;
}
function options(s,c) {
  const pool = [...c.perks,...COMMON_PERKS].filter(p=>!s.perks.includes(p)), out=[];
  while (out.length < 3 && pool.length) out.push(pool.splice(Math.floor(random(s)*pool.length),1)[0]);
  return out;
}
function apply(s,a) {
  if (!a || typeof a.type !== 'string') throw new Error('invalid action');
  if (a.type === 'start') { start(s,a.campaign,a.resume,a.rules); return; }
  if (!s.campaign) throw new Error('start campaign first');
  const c = findCampaign(s.campaign);
  // 장비 착용은 전투 보상 선택과 상관없이 언제든 바꿀 수 있다.
  // 전장별로 나뉘어 있던 골드를 한 번 합치고, 이후로는 모든 전장이 함께 쓴다.
  if (a.type === 'shareGold') {
    if (s.sharedGold) return;
    for (const run of Object.values(s.progress || {})) { s.gold += run.gold || 0; delete run.gold; }
    s.sharedGold = true;
    return;
  }
  // rules 11: 병종 제한 전에 착용한 장비 중 맞지 않는 것을 가방으로 돌린다.
  if (a.type === 'refit') {
    for (const u of s.army) for (const [slot, id] of Object.entries(u.gear || {})) if (!fits(u, id)) delete u.gear[slot];
    return;
  }
  if (a.type === 'equip' || a.type === 'unequip') {
    const u = s.army.find(u => u.id === a.id);
    if (!u) throw new Error('unknown unit');
    if (a.type === 'equip') {
      const item = GEAR[a.gear];
      if (!item) throw new Error('invalid gear');
      if (a.rules >= 11 && !fits(u, a.gear)) throw new Error('wrong class');
      if (u.gear?.[item.slot] === a.gear) return;
      if (gearFree(s, a.gear) < 1) throw new Error('no gear');
      u.gear = { ...u.gear, [item.slot]: a.gear };
    } else {
      if (!u.gear?.[a.slot]) throw new Error('invalid gear');
      delete u.gear[a.slot];
    }
    return;
  }
  if (s.offer && a.type !== 'perk') throw new Error('choose perk');
  // 자동 진행은 코어 선택을 미루고 전투를 이어 갈 수 있다.
  if (s.coreOffer && !['perk','core','rerollCore','battle'].includes(a.type)) throw new Error('choose core');
  if (s.wave > 10 && !['core','rerollCore'].includes(a.type)) throw new Error('campaign complete');
  const unit = id => { const u=s.army.find(u=>u.id===id); if(!u) throw new Error('unknown unit'); return u; };
  switch(a.type) {
    case 'perk': if (!s.offer?.includes(a.perk)) throw new Error('invalid perk'); s.perks.push(a.perk); s.offer=null; break;
    case 'move': {
      const u=unit(a.id);
      if (a.x === null && a.y === null) { u.x=null; u.y=null; break; }
      const invalidPosition = !Number.isInteger(a.x) || a.x < 0 || a.x > 3 ||
        !Number.isInteger(a.y) || a.y < 0 || a.y > 2;
      const occupied = placed(s).some(v => v !== u && v.x === a.x && v.y === a.y);
      if (invalidPosition || occupied || (u.x === null && placed(s).length >= 9)) {
        throw new Error('invalid position');
      }
      u.x=a.x; u.y=a.y; break;
    }
    case 'spin': {
      resolveGrid(s);
      const cost = spinPrice(s);
      if (s.gold < cost) throw new Error('gold');
      s.gold -= cost;
      s.spins++;
      s.discount = false;
      s.grid = grid(s);
      s.pending = true;
      s.pendingCost = cost;
      s.fresh = true;
      break;
    }
    case 'nudge':
      if (!s.pending && !(a.rules >= 8 && s.fresh)) throw new Error('no pending spin');
      if (s.nudges <= 0) throw new Error('no nudge');
      // rules 8: 이미 받은 결과도 남은 넛지로 움직일 수 있고, 새로 맞은 줄만 추가로 지급한다.
      if (!s.pending) { nudgePaid(s, a); break; }
      s.grid = nudge(s.grid, a.col, a.dir);
      s.nudges--;
      break;
    case 'blast': {
      if(!s.pending) throw new Error('no pending spin');
      if(s.blastUsed) throw new Error('blast used');
      if(!Number.isInteger(a.index) || a.index < 0 || a.index > 8) throw new Error('invalid index');
      if(s.grid[a.index] === WILD) throw new Error('cannot blast wild');
      s.grid = blast(s.grid, a.index, symbol(s));
      s.blastUsed = true;
      break;
    }
    case 'resolve': resolveGrid(s); break;
    case 'buy': {
      const id = s.shop[a.index], item = ITEMS[id];
      if (!item || s.bought.includes(a.index) || itemMaxed(s, id)) throw new Error('invalid item');
      if (s.gold < item.g || s.gem < item.m) throw new Error('cost');
      s.gold += (item.gold || 0) - item.g;
      s.gem += (item.gem || 0) - item.m;
      s.bought.push(a.index);
      if (!consumable(item)) s.items.push(id);
      break;
    }
    case 'shopRefresh': {
      const cost = shopRefreshCost(s);
      if (s.gold < cost) throw new Error('gold');
      s.gold -= cost;
      s.shopRefreshes++;
      rollShop(s);
      break;
    }
    case 'train': {
      if (!CLS.includes(a.cls) || s.training[a.cls] >= 35) throw new Error('invalid training');
      const cost = trainCost(s, a.cls);
      if (s.gold < cost) throw new Error('gold');
      s.gold -= cost;
      s.training[a.cls]++;
      break;
    }
    case 'core': {
      if (!s.coreOffer?.includes(a.core) || !CORES[a.core]) throw new Error('invalid core');
      s.cores.push(a.core);
      if (a.core === 'hourglass') s.nudges++;
      s.coreOffer = null;
      if (a.rules >= 6 && s.wave > 10) s.carryCore = a.core;
      break;
    }
    case 'rerollCore': {
      if (!s.coreOffer || s.gem < 1) throw new Error('gem');
      s.gem--;
      offerCores(s);
      break;
    }
    case 'absorb': { const src=unit(a.source), dst=unit(a.target); absorb(src,dst); s.army.splice(s.army.indexOf(src),1); if(s.perks.includes('absorbDiscount')) s.discount=true; break; }
    case 'evolve': evolve(unit(a.id),a.choice); break;
    case 'fuse': {
      if (!Array.isArray(a.ids)) throw new Error('invalid materials');
      const materials = a.ids.map(unit);
      const result = fuse(materials, a.kind, s.nextId, s.army);
      s.nextId++;
      const ids = new Set(a.ids);
      s.army = s.army.filter(u => !ids.has(u.id));
      s.army.push({ ...result, xp: 0 });
      break;
    }
    case 'battle': {
      resolveGrid(s);
      s.fresh = false;
      if (!placed(s).length) throw new Error('no deployed units');
      const result=fight({units:placed(s),enemies:waveEnemies(s,c,a.rules),terrain:s.terrain,perks:s.perks, prismSkills:a.rules>=2, roam:a.rules>=3, bigBodies:a.rules>=4, rules:a.rules,
        bonuses:{ atk:itemSum(s,'atk')+(hasCore(s,'banner')?12:0), hp:itemSum(s,'hp'),
          def:itemSum(s,'def'), spd:itemSum(s,'spd'), training:s.training }});
      s.lastBattle=result; s.attempts++;
      const factor = s.replay ? .5 : 1;
      const reward = Math.floor((150 + 30 * (s.wave - 1)) * (c.reward || 1));
      const modifiedReward = reward * (1 + itemSum(s, 'bonus') / 100);
      s.gold += Math.floor(modifiedReward * factor * (result.win ? 1 : .5));
      if (!result.win) {
        // rules 6: 보스 누수는 성 피해 3으로 제한하고, 성이 무너지면 1웨이브부터 다시 한다.
        const harm = a.rules >= 6 && result.leaked >= 99 ? 3 : result.leaked;
        if (a.rules >= 6) result.castleDamage = Math.min(s.castle, harm);
        s.castle = Math.max(0, s.castle - harm);
        if (!s.castle && a.rules >= 6) {
          const carried = s.carried || [];
          delete s.carried;
          start(s, s.campaign);
          // 골드가 바닥난 채 처음부터 하게 되어 막히지 않도록 시작 골드는 보장한다.
          s.gold = Math.max(s.gold, 450);
          for (const id of carried) { s.carryCore = id; takeCarried(s); }
          result.collapsed = true;
          s.lastBattle = result;
          break;
        }
        if (!s.castle) s.castle = 5;
        if (a.rules >= 6) s.blastUsed = false;
        s.spins = 0;
        s.nudges = 1 + (hasCore(s, 'hourglass') ? 1 : 0);
        s.shopRefreshes = 0;
        rollShop(s);
        break;
      }
      if (s.wave > 1 && (s.wave - 1) % 2 === 0) s.gem++;
      if (hasCore(s, 'gemstone')) s.gem++;
      const finished=s.wave; s.wave++; s.attempts=0; s.refunded=false; s.blastUsed=false; s.nudges=1; s.spins=0; s.terrain=terrainFor(s,c);
      if(finished===3 || finished===7) s.offer=options(s,c);
      s.nudges = 1 + (hasCore(s, 'hourglass') ? 1 : 0);
      if (hasCore(s, 'skull_coin') && finished < 10) s.gold += 45;
      s.shopRefreshes = 0;
      rollShop(s);
      if (finished === 5 || finished === 10) offerCores(s);
      // rules 9: 보스를 잡으면 전투 골드를 두 몫 더 주고, 다이아와 넛지를 얹는다. 다시 도전은 절반.
      if (a.rules >= 9 && (finished === 5 || finished === 10)) {
        const last = finished === 10;
        const bonus = { gold: Math.floor(modifiedReward * factor * (last ? 4 : 2)), gem: Math.floor((last ? 12 : 5) * factor), nudge: last ? 0 : 2 };
        s.gold += bonus.gold; s.gem += bonus.gem; s.nudges += bonus.nudge;
        result.bossReward = bonus;
      }
      if (a.rules >= 10) result.loot = loot(s, c.id, finished);
      if(finished===10) s.cleared[c.id]=true;
      break;
    }
    default: throw new Error('unknown action');
  }
}
export function act(state, action) {
  const s=copy(state); apply(s,action); s.history.push(copy(action)); return s;
}
export function save(state) { return {version:3,seed:state.seed,actions:copy(state.history)}; }
export function replay(record) {
  if(record.version!==3 || !Array.isArray(record.actions)) throw new Error('invalid save');
  return record.actions.reduce((state,action)=>act(state,action),createGame(record.seed));
}
