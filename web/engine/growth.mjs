import { CLS, CLASSES, EVO, PRISM, FUSED_PRISM, PRISM_RECIPES } from './data.mjs';

export const maxLevel = unit => unit.evo || unit.cls === 'pr' ? 8 : 5;
export const levelMultiplier = level => 100 + 30 * (level - 1);
export const traitOf = unit => (unit.cls === 'pr' ? PRISM_RECIPES[unit.kind] || PRISM : CLASSES[unit.cls]).trait;
export const canStar = unit => unit.lv >= maxLevel(unit) && (!!unit.evo || unit.cls === 'pr') && (unit.star || 0) < 5;
export const starExperience = unit => unit.lv + (unit.star || 0) * ((unit.star || 0) + 1) / 2 + (unit.sxp || 0);

function inherit(unit, traits) {
  unit.tr ||= [];
  for (const trait of traits) if (unit.tr.length < unit.lv - 1 && !unit.tr.includes(trait) && trait !== traitOf(unit)) unit.tr.push(trait);
}

export function absorb(source, target) {
  if (source === target) throw new Error('same unit');
  if (target.lv >= maxLevel(target)) {
    if (!canStar(target)) throw new Error('maximum level');
    target.sxp = (target.sxp || 0) + starExperience(source);
    while ((target.star || 0) < 5 && target.sxp >= (target.star || 0) + 1) {
      target.sxp -= (target.star || 0) + 1;
      target.star = (target.star || 0) + 1;
    }
    if (target.star === 5) target.sxp = 0;
  } else target.lv = Math.min(maxLevel(target), target.lv + source.lv);
  inherit(target, [traitOf(source), ...(source.tr || [])]);
  return target;
}

export function evolve(unit, choice) {
  if (!CLS.includes(unit.cls) || unit.lv < 5 || unit.evo || !['a', 'b'].includes(choice)) throw new Error('invalid evolution');
  unit.evo = choice;
  return unit;
}

export function fusionKinds(classes) {
  if (classes.length !== 3 || new Set(classes).size !== 3 || !classes.every(c => CLS.includes(c))) return [];
  return Object.keys(PRISM_RECIPES).filter(k => PRISM_RECIPES[k].required.every(c => classes.includes(c)));
}

export function fuse(materials, kind, id, existing = []) {
  if (materials.length !== 3 || new Set(materials).size !== 3 || materials.some(u => u.lv !== 8 || !['a', 'b'].includes(u.evo))) throw new Error('invalid materials');
  const limitReached = existing.filter(u => u.fused).length >= 3;
  const alreadyOwned = existing.some(u => u.fused && (u.kind || 'knight') === kind);
  const validRecipe = fusionKinds(materials.map(u => u.cls)).includes(kind);
  if (limitReached || alreadyOwned || !validRecipe) throw new Error('invalid recipe');
  const first = materials[0], unit = { id, cls: 'pr', lv: 5, evo: '', x: first.x, y: first.y, tr: [], fused: materials.map(u => u.cls), kind };
  let totalHp = 0, largestHp = 0, damagePerTick = 0;
  for (const u of materials) {
    const base = CLASSES[u.cls], evo = EVO[u.cls][u.evo], level = levelMultiplier(u.lv);
    const traits = [base.trait, ...(u.tr || []), ...evo.tr];
    const hp = base.hp * level * evo.hp / 10000;
    totalHp += hp; largestHp = Math.max(largestHp, hp);
    const interval = Math.round(base.spd * evo.spd / 100 * (traits.includes('swift') ? .85 : 1)) + 1;
    damagePerTick += base.atk * level * evo.atk / 10000 * (traits.includes('crit') ? 1.25 : 1) / interval;
    inherit(unit, traits);
  }
  const base = PRISM_RECIPES[kind] || FUSED_PRISM;
  const interval = Math.round(base.spd * (unit.tr.includes('swift') ? .85 : 1)) + 1;
  const crit = unit.tr.includes('crit') ? 1.25 : 1;
  const level = levelMultiplier(5);
  unit.fusionPower = { hp: Math.max(largestHp, totalHp * .6) * 100 / level * (base.hpMul ?? 1), atk: damagePerTick * interval / crit * .35 * 100 / level * (base.atkMul ?? 1) };
  const star = Math.floor(materials.reduce((sum, u) => sum + (u.star || 0), 0) / 3);
  if (star) unit.star = star;
  return unit;
}
