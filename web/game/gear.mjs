// 장비 화면: 가방(착용), 획득 표시, 장비 도감.
import { GEAR, GEAR_IDS, GEAR_SLOTS, GRADES, gearCount, gearFree } from '../engine/gear.mjs';
import { EVO_SKILLS, TRAITS } from '../engine/data.mjs';
import { CAMPAIGNS } from '../engine/campaigns.mjs';

const STAT = { atk:v=>`공격 ${v>0?'+':''}${v}%`, hp:v=>`체력 +${v}%`, def:v=>`방어 +${v}`, spd:v=>`공속 ${v>0?'+':''}${v}%`,
  rng:v=>`사거리 +${v}%`, boss:v=>`보스 피해 +${v}%`, leech:v=>`흡혈 ${v}%`, regen:v=>`초당 체력 ${v}% 회복` };
const TRAIT_NAMES = { crit:'치명타', pierce:'관통', splash:'범위 공격', thorns:'가시', aura:'회복 오라' };
export function gearDesc(id) {
  const item = GEAR[id];
  return [...Object.keys(STAT).filter(k => item[k]).map(k => STAT[k](item[k])),
    ...(item.tr || []).map(t => TRAIT_NAMES[t] || TRAITS[t]),
    ...(item.skill ? [EVO_SKILLS[item.skill].name] : [])].join(' · ');
}
const sourceName = id => {
  const item = GEAR[id];
  if (item.grade === 'common') return '모든 전장의 웨이브 승리';
  const name = CAMPAIGNS.find(c => c.id === item.from).name;
  return item.grade === 'rare' ? `${name} 보스` : `${name} 최종 보스`;
};
const order = { treasure:0, rare:1, common:2 };
const PAGE = 6;

// view: {unit, slot, page}. art(path, cls)는 game.mjs의 그림 태그, unitArt(u)는 병사 그림 경로.
export function bagBody(state, view, art, unitArt, unitName) {
  const units = [...state.army].sort((a, b) => Number(a.x === null) - Number(b.x === null) || b.lv - a.lv || a.id - b.id);
  const u = units.find(v => v.id === view.unit) || units[0];
  view.unit = u.id;
  const roster = units.map(v => `<button class="btn gear-unit ${v.id === u.id ? 'picked' : ''}" data-gear-unit="${v.id}" aria-label="${unitName(v)} Lv.${v.lv}" aria-pressed="${v.id === u.id}">${art(unitArt(v))}<small>${v.x === null ? '대기' : '출전'}</small></button>`).join('');
  const slots = Object.entries(GEAR_SLOTS).map(([slot, label]) => {
    const id = u.gear?.[slot], free = GEAR_IDS.some(g => GEAR[g].slot === slot && gearFree(state, g) > 0);
    return `<button class="btn gear-slot ${view.slot === slot ? 'picked' : ''} ${id ? GEAR[id].grade : 'none'}" data-gear-slot="${slot}" aria-pressed="${view.slot === slot}">${id ? art('gear/' + id) : '<i>+</i>'}<span><b>${label}</b><small>${id ? GEAR[id].name : free ? '장착 가능' : '비어 있음'}</small></span></button>`;
  }).join('');
  const owned = GEAR_IDS.filter(id => GEAR[id].slot === view.slot && gearCount(state, id))
    .sort((a, b) => order[GEAR[a].grade] - order[GEAR[b].grade]);
  const pages = Math.max(1, Math.ceil(owned.length / PAGE));
  view.page = Math.min(view.page, pages - 1);
  const items = owned.slice(view.page * PAGE, (view.page + 1) * PAGE).map(id => {
    const item = GEAR[id], worn = u.gear?.[view.slot] === id, free = gearFree(state, id);
    return `<button class="btn gear-item ${item.grade} ${worn ? 'picked' : ''}" ${worn ? `data-unequip="${view.slot}"` : free > 0 ? `data-equip="${id}"` : 'disabled'}>${art('gear/' + id)}<span><b>${item.name}</b><small>${gearDesc(id)}</small><em>${GRADES[item.grade]} · ${worn ? '착용 중 · 눌러 해제' : `남음 ${free}/${gearCount(state, id)}`}</em></span></button>`;
  }).join('') || `<p>아직 ${GEAR_SLOTS[view.slot]} 장비가 없어요. 웨이브를 막으면 하나씩 얻습니다.</p>`;
  const pager = pages > 1 ? `<button class="btn" data-gear-page="${(view.page + 1) % pages}">${view.page + 1}/${pages} ›</button>` : '';
  return `<div class="gear-roster">${roster}</div><p class="gear-who"><b>${unitName(u)}</b> Lv.${u.lv} · 병사가 흡수·합성으로 사라지면 장비는 가방으로 돌아옵니다.</p><div class="gear-slots">${slots}</div><div class="gear-items">${items}</div><div class="close-row">${pager}<button class="btn" data-act="close-panel">닫기</button></div>`;
}

export function lootStrip(loot, art) {
  if (!loot?.length) return '';
  return `<div class="loot" aria-label="획득한 장비">${loot.map(({ id, fresh }) => `<figure class="${GEAR[id].grade}">${art('gear/' + id)}<figcaption><b>${GEAR[id].name}${fresh ? '<i>NEW</i>' : ''}</b><small>${GRADES[GEAR[id].grade]} · ${GEAR_SLOTS[GEAR[id].slot]}</small></figcaption></figure>`).join('')}</div>`;
}

// 도감의 장비 탭: 일반 한 묶음과 전장별 묶음. 얻지 못한 것은 어둡게 가리고 얻는 곳을 알려 준다.
export function gearCodex(state, page, art) {
  const commons = GEAR_IDS.filter(id => GEAR[id].grade === 'common');
  const groups = [
    ...Array.from({ length: Math.ceil(commons.length / 6) }, (_, i) => ({ label: `일반 ${i + 1}`, ids: commons.slice(i * 6, (i + 1) * 6) })),
    ...CAMPAIGNS.map(c => ({ label: c.name, ids: GEAR_IDS.filter(id => GEAR[id].from === c.id) }))
  ];
  const { ids } = groups[page] || groups[0];
  const found = GEAR_IDS.filter(id => gearCount(state, id)).length;
  const selector = `<nav class="compact-nav" aria-label="장비 분류">${groups.map((g, i) => `<button class="btn ${page === i ? 'primary' : ''}" data-codex-page="${i}" aria-pressed="${page === i}">${g.label}</button>`).join('')}</nav>`;
  const cards = ids.map(id => {
    const has = gearCount(state, id);
    return `<figure class="codex-card gear-card ${GEAR[id].grade} ${has ? '' : 'unknown'}">${art('gear/' + id)}<figcaption><b>${has ? GEAR[id].name : '???'}</b><small>${GRADES[GEAR[id].grade]} · ${GEAR_SLOTS[GEAR[id].slot]}<br>${has ? gearDesc(id) : sourceName(id)}</small></figcaption></figure>`;
  }).join('');
  return `${selector}<p class="gear-count">수집 ${found}/${GEAR_IDS.length}</p><div class="codex-grid">${cards}</div>`;
}
