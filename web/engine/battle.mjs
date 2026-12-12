import { CLASSES, EVO, PRISM, PRISM_RECIPES, ENEMIES } from './data.mjs';
import { levelMultiplier } from './growth.mjs';
import { gearTotals } from './gear.mjs';

export const TICKS_PER_SECOND = 10;
const alive = u => u.hp > 0;
const LAST_COLUMN = 7;
const cell = x => Math.max(0, Math.min(LAST_COLUMN, Math.floor(x / 100)));
// 줄을 넘나들며 싸우면 y가 소수가 되므로 칸 판정은 가까운 줄로 한다.
const row = u => Math.round(u.y);
const at = (a, b) => row(a) === b.y && cell(a.x) === b.x;
const LANE = 100, MELEE_ROW = .5, AGGRO = 230, SPACE = 40;
const gap = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * LANE);
const nearestOf = (from, list) => list.reduce((best, v) => !best || gap(from, v) < gap(from, best) ? v : best, null);
// body: 큰 적의 몸집. 몸 가장자리에 닿으면 때릴 수 있어 여러 명이 둘러싼다.
const reaches = (from, to, range, ranged, body = 0) => ranged ? gap(from, to) <= range + body : Math.abs(from.y - to.y) <= MELEE_ROW + body / LANE && Math.abs(from.x - to.x) <= range + body;
const damage = (atk, def) => Math.max(1, Math.round(atk - def));

// plain: 화면에서 기본 능력치를 따로 보여 줄 때, 특성(방어 강화·신속)의 수치 효과를 뺀다.
export function buildUnit(u, bonuses = {}, plain = false) {
  const base = u.fused ? { ...PRISM_RECIPES[u.kind], ...u.fusionPower } : u.cls === 'pr' ? PRISM : CLASSES[u.cls];
  if (!base) throw new Error('unknown unit');
  const evo = u.evo ? EVO[u.cls]?.[u.evo] : null;
  const gear = gearTotals(u);
  const tr = [base.trait, ...(u.tr || []), ...(evo?.tr || []), ...gear.tr];
  const levels = u.fused ? u.fused.map(cls => bonuses.training?.[cls] || 0) : [bonuses.training?.[u.cls] || 0];
  const training = 1 + .04 * levels.reduce((a, b) => a + b, 0) / levels.length;
  const mul = levelMultiplier(u.lv || 1) / 100 * (1 + .1 * (u.star || 0)) * training;
  const mhp = Math.round(base.hp * mul * (evo?.hp || 100) / 100 * (1 + ((bonuses.hp || 0) + gear.hp) / 100) * (u.hpx || 100) / 100);
  return {
    ...u, x: u.x * 100 + 50, mhp, hp: mhp,
    atk: Math.round(base.atk * mul * (evo?.atk || 100) / 100 * (1 + ((bonuses.atk || 0) + gear.atk) / 100)),
    def: base.def + (bonuses.def || 0) + gear.def + (plain ? 0 : tr.filter(t => t === 'guard').length * 2),
    spd: Math.max(2, Math.round(base.spd * (evo?.spd || 100) / 100 *
      (1 - ((bonuses.spd || 0) + gear.spd) / 100) * (!plain && tr.includes('swift') ? .85 : 1))),
    rng: base.rng * (evo?.rng || 100) / 100 / 10 * (1 + gear.rng / 100),
    ranged: ['ranged', 'magic', 'support'].includes(base.role) || base.rng * (evo?.rng || 100) / 100 > 1500,
    boss: gear.boss, leech: gear.leech, regen: gear.regen,
    // 전직 고유 스킬(합성 프리즘 제외)과 장비 스킬. 같은 스킬은 겹치지 않는다.
    skills: [...new Set([...(!u.fused && u.evo ? [`${u.cls}_${u.evo}`] : []), ...gear.skills])],
    tr, cd: 0, hits: 0
  };
}

// The result contains a complete event stream, including telegraphs before damage.
export function fight({ units, enemies, terrain = [], perks = [], bonuses = {}, maxTicks = 3000, prismSkills = false, roam = false, bigBodies = false, rules = 0 }) {
  const us = units.map(unit => buildUnit(unit, bonuses)), es = [], events = [];
  const updatedTactics = rules >= 5;
  let spawn = 0, leaked = 0, tick = 0, nextSpawn = 1;
  // 합성 프리즘 고유 능력(이전 작품에서 이식). 예전 저장 기록은 옛 규칙으로 재생해야 한다.
  const kindOf = u => prismSkills && u.fused ? u.kind : '';
  const emit = (type, data = {}) => events.push({ tick, type, ...data });
  // rules 8 전직 고유 스킬과 장비 스킬.
  const knows = (u, key) => rules >= 8 && u.skills.includes(key);
  const boss = e => e.leak >= 99;
  const has = p => perks.includes(p);
  function hitUnit(u, amount, ranged = false, source = '') {
    if (!alive(u)) return;
    let n = amount;
    if (us.some(v => v !== u && alive(v) && knows(v, 'sh_a') && gap(v, u) <= 120)) n *= .85;
    if (ranged && terrain.some(t => t.type === 'bush' && at(u, t))) n *= has('bush') ? .5 : .75;
    n = damage(n, u.def + (tick < u.blessedUntil ? 3 : 0)); u.hp -= n; emit('damageUnit', { id: u.id, amount: n, source });
  }
  function hitEnemy(e, amount, source = '') {
    if (!alive(e)) return;
    let n = damage(amount, e.def), blocked = Math.min(e.shield, n);
    e.shield -= blocked; e.hp -= n - blocked;
    emit('damageEnemy', { id: e.i, amount: n - blocked, source });
    if (!alive(e)) emit('kill', { id: e.i });
  }
  function spawnEnemy(spec, index) {
    const base = ENEMIES[spec.id]; if (!base) throw new Error('unknown enemy');
    const mhp = Math.max(1, Math.round(base.hp * (spec.hpScale ?? 1)));
    const e = {
      ...base, i: index, x: 795, y: spec.y ?? index % 3, mhp, hp: mhp,
      atk: Math.round(base.atk * (spec.atkScale ?? 1)),
      shield: base.ability === 'shield' ? Math.floor(mhp * .08) : 0,
      cd: 0, hits: 0, age: 0, pending: null, summons: 0, minion: spec.minion
    };
    es.push(e); emit('spawn', { id: index, enemy: e.id, y: e.y });
  }
  function attack(e, u, multiplier = 1) {
    const rage = e.ability === 'rage' && e.hp * 2 <= e.mhp ? 1.5 : 1;
    hitUnit(u, e.atk * multiplier * rage, e.rng > 1500, e.id);
    if (u.tr.includes('thorns') && Math.abs(e.x - u.x) <= 100) hitEnemy(e, e.atk * .4, 'thorns');
  }
  const bodyOf = e => !bigBodies ? 0 : e.leak >= 99 ? 120 : e.leak >= 2 ? 40 : 0;
  const sidesteps = new WeakMap();
  // 같은 편끼리 겹치지 않게, 막히면 옆으로 돌아간다.
  function step(u, dx, dy, pace, allies) {
    const length = Math.hypot(dx, dy * LANE); if (!length) return;
    const k = Math.min(1, pace / length), mx = dx * k, my = dy * k, side = pace / LANE;
    const detour = updatedTactics && allies.length > 0;
    const direction = detour ? sidesteps.get(u) || Math.sign(my || 1) : 0;
    const choices = detour
      ? [[mx, my], [mx, 0], [0, direction * side], [0, -direction * side]]
      : [[mx, my], [mx, 0], [0, my || side], [0, my ? 0 : -side]];
    for (const [sx, sy] of choices) {
      if (!sx && !sy) continue;
      const to = { x: allies.length ? Math.max(50, Math.min(750, u.x + sx)) : u.x + sx, y: Math.max(0, Math.min(2, u.y + sy)) };
      if (detour && to.x === u.x && to.y === u.y) continue;
      if (allies.some(v => v !== u && alive(v) && gap(to, v) < SPACE && gap(to, v) < gap(u, v))) continue;
      if (detour) {
        // Keep circling the same way until forward movement opens up.
        if (to.x !== u.x) sidesteps.delete(u);
        else if (mx) sidesteps.set(u, Math.sign(sy));
      }
      u.x = to.x; u.y = to.y; return;
    }
  }
  const impact = ({ id, x, y }) => ({ id, x, y });
  function strike(u, target, others) {
    u.hits++; let atk = u.atk * (u.tr.includes('crit') && u.hits % 4 === 0 ? 2 : 1);
    if (terrain.some(t => t.type === 'lava' && at(u,t))) atk *= has('lavaAttack') ? 1.4 : 1.2;
    const kind = kindOf(u);
    if (kind === 'dragoon' && u.charge) { atk *= 1 + u.charge / 150; u.charge = 0; }
    const behind = others.filter(e => Math.abs(e.y - target.y) < .5 && e.x > target.x).sort((a,b) => a.x - b.x);
    const around = reach => others.filter(e => gap(e, target) <= reach);
    let first = atk;
    if (knows(u, 'sw_a') && target.hp < target.mhp * .3) first *= 1.5;
    if (knows(u, 'bw_a') && boss(target)) first *= 1.3;
    if (knows(u, 'sp_a') && target.mv >= 60) first *= 1.5;
    if (knows(u, 'sp_b')) first += target.def;
    if (knows(u, 'hs_a') && u.hits === 1) { first *= 2; if (!boss(target)) target.stunUntil = tick + 10; }
    if (knows(u, 'bw_b')) target.boundUntil = tick + 20;
    // 화상: 주 대상과 폭발에 휘말린 적에게 붙고, 겹치지 않고 갱신된다.
    if (knows(u, 'st_a')) for (const e of [target, ...around(100)]) e.burn = { until: tick + 30, next: e.burn?.next ?? tick + 10, amount: Math.max(e.burn?.amount || 0, u.atk * .15) };
    if (u.boss && boss(target)) first *= 1 + u.boss / 100;
    const before = Math.max(0, target.hp);
    hitEnemy(target, kind === 'archmage' ? first + target.def / 2 : first, String(u.id));
    if (u.leech) u.hp = Math.min(u.mhp, u.hp + Math.round((before - Math.max(0, target.hp)) * u.leech / 100));
    if (kind === 'archmage') {
      for (const e of around(110)) hitEnemy(e, atk * .6, String(u.id));
      // rules 7: 물려받은 관통은 폭발 범위 밖의 뒤쪽 적 하나를 더 맞힌다.
      const far = rules >= 7 && u.tr.includes('pierce') && behind.find(e => gap(e, target) > 110);
      if (far) hitEnemy(far, atk * .6, String(u.id));
    }
    else if (kind === 'ranger' || kind === 'dragoon') {
      const next = behind.find(e => e.x - target.x < (kind === 'ranger' ? 190 : 160));
      if (next) hitEnemy(next, atk * .6, String(u.id));
      // rules 7: 물려받은 범위 공격도 전용 스킬과 함께 발동한다.
      if (rules >= 7 && u.tr.includes('splash')) for (const e of around(100)) if (e !== next) hitEnemy(e, atk * .6, String(u.id));
    } else {
      if (u.tr.includes('pierce') && behind[0]) hitEnemy(behind[0], atk * .6, String(u.id));
      if (u.tr.includes('splash')) for (const e of around(100)) hitEnemy(e, atk * .6, String(u.id));
    }
    if (u.tr.includes('aura')) for (const v of us.filter(v => alive(v) && v !== u && Math.abs(v.y-u.y) <= 1)) v.hp = Math.min(v.mhp, v.hp + Math.max(2, Math.round(v.mhp*.03)));
    u.cd = knows(u, 'sw_b') && u.hp * 2 < u.mhp ? Math.max(1, Math.round((u.spd + 1) / 1.3) - 1) : u.spd;
    if (knows(u, 'hs_b') && !alive(target)) u.cd = 0;
  }
  // 치료 병사는 치료할 대상이 있으면 치료하고 true.
  function support(u) {
    if (kindOf(u) === 'saint') {
      let healed = false;
      for (const v of us.filter(v => alive(v) && v.hp < v.mhp && Math.abs(v.x - u.x) <= 340)) {
        const amount = Math.min(v.mhp - v.hp, Math.round(v.mhp * .015 + u.atk * (v === u ? .2 : .36)));
        v.hp += amount; healed = true; emit('heal', { id: v.id, amount, source: String(u.id) });
      }
      if (healed) u.cd = u.spd;
      return healed;
    }
    if (!u.tr.includes('heal')) return false;
    const target = us.filter(v => alive(v) && v.hp < v.mhp && Math.abs(v.y - u.y) <= 1).sort((a,b) => a.hp / a.mhp - b.hp / b.mhp)[0];
    if (!target) return false;
    target.hp = Math.min(target.mhp, target.hp + Math.max(4, Math.round(u.atk * 1.4))); u.cd = u.spd;
    if (knows(u, 'st_b')) target.blessedUntil = tick + 30;
    return true;
  }
  // 가장 가까운 적을 향해 다가가 공격한다.
  function actUnit(u) {
    const foes = es.filter(alive), target = nearestOf(u, foes);
    const crowd = target && !u.ranged && bodyOf(target) && Math.abs(target.x - u.x) > u.rng * .8 + bodyOf(target) * .4;
    if (target && (crowd || !reaches(u, target, u.rng, u.ranged, bodyOf(target)))) {
      const from = { x: u.x, y: u.y }, pace = { guardian: 6, dragoon: 8.2 }[kindOf(u)] || 4;
      const stop = target.x + (u.x > target.x ? 1 : -1) * Math.min(u.rng * .8 + bodyOf(target) * .4, Math.abs(target.x - u.x));
      // 큰 적 앞에서는 위·가운데·아래로 갈라져 둘러싼다.
      const lane = !u.ranged && bodyOf(target) ? Math.max(0, Math.min(2, target.y + (u.id % 3 - 1) * .9)) : target.y;
      step(u, (u.ranged ? target.x : stop) - u.x, lane - u.y, pace, us);
      if (kindOf(u) === 'dragoon') u.charge = Math.min(60, (u.charge || 0) + gap(from, u));
    }
    if (u.cd > 0) { u.cd--; return; }
    if (support(u)) return;
    const inRange = es.filter(e => alive(e) && reaches(u, e, u.rng, u.ranged, bodyOf(e)));
    const hit = nearestOf(u, inRange);
    if (hit) strike(u, hit, es.filter(e => alive(e) && e !== hit && (reaches(u, e, u.rng, u.ranged, bodyOf(e)) || gap(e, hit) <= 190)));
  }
  // 가까운 아군이 있으면 다가가 싸우고, 없으면 성을 향해 걷는다.
  function actEnemy(e) {
    if (tick < e.stunUntil) return;
    const range = e.id === 'd1' ? 800 : e.rng / 10, ranged = range > 150;
    const seen = us.filter(u => alive(u) && u.x <= e.x + 20 && gap(e, u) <= Math.max(AGGRO, range));
    const taunter = nearestOf(e, seen.filter(u => knows(u, 'sh_b') && gap(e, u) <= 200));
    const target = taunter || (e.id === 'd1' ? seen.sort((a,b) => a.x - b.x || a.id - b.id)[0] : nearestOf(e, seen));
    const ready = target && reaches(e, target, range, ranged);
    if (e.cd > 0) e.cd--;
    else if (ready) enemyStrike(e, target);
    if (e.pending || ready) return;
    const pace = Math.max(1, e.mv / 10) * (tick < e.boundUntil ? .7 : 1);
    const dx = target ? -Math.min(pace, Math.max(0, e.x - target.x - range * .8)) : -pace;
    const dy = (target ? target.y : row(e)) - e.y;
    step(e, dx, Math.sign(dy) * Math.min(Math.abs(dy), pace / LANE), pace, []);
  }
  let summoned = 0;
  // 소환: 45틱마다 졸개. 적 하나당 2마리, 웨이브당 6마리이며 졸개는 다시 소환하지 않는다.
  function summon(e) {
    if (e.ability !== 'summon' || !e.minion || e.summons >= 2 || summoned >= 6 || e.age % 45 !== 0) return;
    const base = ENEMIES[e.minion], boss = e.leak >= 99;
    e.summons++;
    spawnEnemy({ id: e.minion, y: row(e), hpScale: e.mhp * (boss ? .12 : .5) / base.hp, atkScale: e.atk * (boss ? .4 : .7) / base.atk }, 1000 + summoned++);
    es[es.length - 1].x = Math.min(795, e.x + 30);
  }
  function enemyStrike(e, target) {
    e.hits++; e.cd = e.spd;
    if (e.id === 'b1' || e.id === 'x3m' || e.id === 'x3k') {
      const area = e.id === 'b1' ? { kind:'line', y:row(target) } : { kind:'area', ...rectangle() };
      e.pending = { ...area, at: tick + 10 }; emit('telegraph', { enemy:e.id, ...e.pending });
    } else if (e.id === 'j2') {
      const rows = [0,1,2].map(y => ({y, x: Math.max(-1, ...us.filter(u => alive(u) && row(u) === y).map(u => u.x))})).filter(r => r.x >= 0).sort((a,b) => a.x-b.x || a.y-b.y);
      if (rows[0]) {
        e.y = rows[0].y;
        target = us.filter(u => alive(u) && row(u) === e.y).sort((a,b) => b.x-a.x)[0];
        const targets = [impact(target)];
        attack(e, target);
        target.x = Math.max(50, target.x - 100);
        emit('bossAttack', { enemy: e.id, kind: 'charge', target: target.id, source: e.id, targets });
      }
    } else if (e.id === 'b2') {
      const rear = us.filter(alive).sort((a,b) => a.x-b.x || a.hp-b.hp);
      const minX = rear[0]?.x; target = rear.filter(u => u.x === minX).sort((a,b) => a.hp-b.hp)[0] || target;
      attack(e, target, 1.5);
      emit('bossAttack', { enemy: e.id, kind: 'fireball', target: target.id, source: e.id, targets: [impact(target)] });
    } else {
      const smash = e.id === 'j1' && e.hits % 3 === 0;
      attack(e, target, smash ? 2 : 1);
      // 연속 공격: 세 번째마다 주 대상 곁의 아군 한 명도 맞는다.
      if (e.ability === 'volley' && e.hits % 3 === 0) {
        const other = us.find(u => u !== target && alive(u) && gap(u, target) <= 120);
        if (other) attack(e, other);
      }
      if (smash) emit('bossAttack', { enemy: e.id, kind: 'smash', source: e.id, targets: [impact(target)] });
    }
  }
  function rectangle() {
    let best = { x: 0, y: 0, count: -1 };
    for (let y = 0; y < 2; y++) for (let x = 0; x < (updatedTactics ? LAST_COLUMN : 4); x++) {
      const count = us.filter(u => alive(u) && row(u) >= y && row(u) <= y + 1 && cell(u.x) >= x && cell(u.x) <= x + 1).length;
      if (count > best.count) best = { x, y, count };
    }
    return best;
  }
  for (tick = 1; tick <= maxTicks; tick++) {
    if (spawn < enemies.length && tick === nextSpawn) {
      spawnEnemy(enemies[spawn], spawn); spawn++;
      nextSpawn = tick + (rules >= 14 ? Math.max(1, enemies[spawn]?.spawnDelay || 15) : 15);
    }
    if (tick % 40 === 30) for (const t of terrain.filter(t => t.type === 'trap')) emit('telegraph', { kind: 'trap', x: t.x, y: t.y, at: tick + 10 });
    if (tick % 40 === 0) for (const t of terrain.filter(t => t.type === 'trap')) {
      for (const u of us.filter(u => alive(u) && at(u, t))) if (!has('trapImmune')) hitUnit(u, u.mhp * .06 + u.def, false, 'trap');
      if (has('trapEnemies')) for (const e of es.filter(e => alive(e) && at(e, t))) hitEnemy(e, e.mhp * .06 + e.def, 'trap');
    }
    if (tick % 10 === 0 && !has('lavaImmune')) {
      for (const t of terrain.filter(t => t.type === 'lava')) {
        for (const u of us.filter(u => alive(u) && at(u, t))) {
          hitUnit(u, u.mhp * .02 + u.def, false, 'lava');
        }
      }
    }
    if (tick % 10 === 0) for (const u of us.filter(u => alive(u) && u.regen)) u.hp = Math.min(u.mhp, u.hp + Math.max(1, Math.round(u.mhp * u.regen / 100)));
    for (const u of us.filter(alive)) {
      if (roam) { actUnit(u); continue; }
      const nearest = es.filter(e => alive(e) && Math.abs(e.y-u.y) <= (u.ranged ? 1 : 0) && e.x >= u.x).sort((a,b) => a.x-b.x)[0];
      if (nearest && nearest.x-u.x > u.rng) {
        const front = us.filter(v => alive(v) && v !== u && v.y === u.y && v.x > u.x).sort((a,b) => a.x-b.x)[0];
        const from = u.x, pace = { guardian: 6, dragoon: 8.2 }[kindOf(u)] || 4;
        u.x = Math.max(u.x, Math.min(u.x+pace, nearest.x-u.rng, front ? front.x-100 : 750));
        if (kindOf(u) === 'dragoon') u.charge = Math.min(60, (u.charge || 0) + u.x - from);
      }
      if (u.cd > 0) { u.cd--; continue; }
      if (kindOf(u) === 'saint') {
        let healed = false;
        for (const v of us.filter(v => alive(v) && v.hp < v.mhp && Math.abs(v.x - u.x) <= 340)) {
          const amount = Math.min(v.mhp - v.hp, Math.round(v.mhp * .015 + u.atk * (v === u ? .2 : .36)));
          v.hp += amount; healed = true; emit('heal', { id: v.id, amount, source: String(u.id) });
        }
        if (healed) { u.cd = u.spd; continue; }
      } else if (u.tr.includes('heal')) {
        const target = us.filter(v => alive(v) && v.hp < v.mhp && Math.abs(v.y - u.y) <= 1).sort((a,b) => a.hp / a.mhp - b.hp / b.mhp)[0];
        if (target) { target.hp = Math.min(target.mhp, target.hp + Math.max(4, Math.round(u.atk * 1.4))); u.cd = u.spd; continue; }
      }
      const targets = es.filter(e => alive(e) && Math.abs(e.y - u.y) <= (u.ranged ? 1 : 0) && e.x >= u.x - 20 && e.x - u.x <= u.rng).sort((a,b) => a.x - b.x || a.i - b.i);
      const target = targets[0]; if (!target) continue;
      u.hits++; let atk = u.atk * (u.tr.includes('crit') && u.hits % 4 === 0 ? 2 : 1);
      if (terrain.some(t => t.type === 'lava' && at(u,t))) atk *= has('lavaAttack') ? 1.4 : 1.2;
      const kind = kindOf(u);
      if (kind === 'dragoon' && u.charge) { atk *= 1 + u.charge / 150; u.charge = 0; }
      if (kind === 'ranger' || kind === 'archmage' || kind === 'dragoon') {
        // 명궁·용기병은 뒤의 적을 꿰뚫고, 대마도사는 방어를 절반 무시하며 넓게 터진다.
        hitEnemy(target, kind === 'archmage' ? atk + target.def / 2 : atk, String(u.id));
        const behind = es.filter(e => alive(e) && e !== target && Math.abs(e.y - u.y) <= (u.ranged ? 1 : 0));
        if (kind === 'archmage') for (const e of behind.filter(e => Math.abs(e.x - target.x) <= 110)) hitEnemy(e, atk * .6, String(u.id));
        else {
          const reach = kind === 'ranger' ? 190 : 160;
          const next = behind.filter(e => e.x > target.x && e.x - target.x < reach).sort((a,b) => a.x - b.x)[0];
          if (next) hitEnemy(next, atk * .6, String(u.id));
        }
      } else {
      hitEnemy(target, atk, String(u.id));
      if (u.tr.includes('pierce') && targets[1]) hitEnemy(targets[1], atk * .6, String(u.id));
      if (u.tr.includes('splash')) for (const e of targets.slice(1).filter(e => Math.abs(e.x - target.x) <= 100)) hitEnemy(e, atk * .6, String(u.id));
      }
      if (u.tr.includes('aura')) for (const v of us.filter(v => alive(v) && v !== u && Math.abs(v.y-u.y) <= 1)) v.hp = Math.min(v.mhp, v.hp + Math.max(2, Math.round(v.mhp*.03)));
      u.cd = u.spd;
    }
    for (const e of es.filter(alive)) {
      e.age++;
      summon(e);
      if (e.burn && tick >= e.burn.next) {
        hitEnemy(e, e.burn.amount + e.def, 'burn');
        e.burn.next += 10;
        if (e.burn.next > e.burn.until) e.burn = null;
        if (!alive(e)) continue;
      }
      if (e.ability === 'regen' && e.age % 12 === 0) e.hp = Math.min(e.mhp, e.hp + Math.max(1, Math.floor(e.mhp / 100)));
      if (e.ability === 'slow' && e.age % 18 === 0) for (const u of us.filter(u => alive(u) && Math.abs(u.y-e.y) <= 1 && Math.abs(u.x-e.x) <= 150)) u.cd += 2;
      if (e.pending && tick >= e.pending.at) {
        const p = e.pending; e.pending = null;
        const hit = us.filter(u => alive(u) && (p.kind === 'line' ? row(u) === p.y : row(u) >= p.y && row(u) <= p.y+1 && cell(u.x) >= p.x && cell(u.x) <= p.x+1));
        for (const u of hit) attack(e, u, 1.25);
        const area = p.kind === 'line' ? { kind: p.kind, y: p.y } : { kind: p.kind, x: p.x, y: p.y, width: 2, height: 2 };
        emit('bossAttack', { enemy: e.id, kind: p.kind, source: e.id, targets: hit.map(impact), area });
      }
      if (roam) {
        actEnemy(e);
        if (alive(e) && e.x <= 0) { e.hp = 0; leaked += e.leak; emit('leak', { id:e.i, amount:e.leak }); }
        continue;
      }
      if (e.cd > 0) { e.cd--; continue; }
      const inLane = us.filter(u => alive(u) && u.y === e.y && u.x <= e.x + 20).sort((a,b) => b.x-a.x || a.id-b.id);
      let target = e.id === 'd1' ? inLane[inLane.length - 1] : inLane[0];
      if (target && e.x - target.x <= (e.id === 'd1' ? 800 : e.rng / 10)) {
        enemyStrike(e, target);
      } else if (!e.pending) {
        e.x -= Math.max(1, e.mv / 10);
        if (e.x <= 0) { e.hp = 0; leaked += e.leak; emit('leak', { id:e.i, amount:e.leak }); }
      }
    }
    // A frame is an observation of the simulation, not another source of
    // combat rules.  Keeping it in the event stream lets clients replay the
    // actual movement, healing, damage and deaths without approximating them.
    emit('frame', {
      units: us.map(u => ({ id: u.id, x: u.x, y: u.y, hp: u.hp, mhp: u.mhp })),
      enemies: es.map(e => ({ id: e.i, enemy: e.id, x: e.x, y: e.y, hp: e.hp, mhp: e.mhp, shield: e.shield }))
    });
    if (leaked || (spawn === enemies.length && !es.some(alive))) break;
  }
  return { win: !leaked && tick <= maxTicks, leaked, ticks: Math.min(tick,maxTicks), units: us, enemies: es, events };
}
