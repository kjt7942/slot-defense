// 장비 화면: 가방(착용), 획득 표시, 장비 도감.
import { GEAR, GEAR_IDS, GEAR_SLOTS, GRADES, gearCount, gearFree, fits, autoPlan } from '../engine/gear.mjs';
import { CLASSES, EVO_SKILLS, TRAITS } from '../engine/data.mjs';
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
export const gearUsers = id => GEAR[id].cls ? GEAR[id].cls.map(c => CLASSES[c].name).join('·') : '모든 병종';

// view: {unit, item}. unit이 있으면 그 병사의 착용 화면, 없으면 보기 전용. art는 game.mjs의 그림 태그.
export function bagBody(state, view, art, unitName) {
  const u = state.army.find(v => v.id === view.unit);
  const owned = GEAR_IDS.filter(id => gearCount(state, id)).sort((a, b) => order[GEAR[a].grade] - order[GEAR[b].grade]);
  if (!owned.includes(view.item)) view.item = (u && (Object.values(u.gear || {})[0] || owned.find(id => fits(u, id)))) || owned[0];
  const list = Object.entries(GEAR_SLOTS).map(([slot, label]) => {
    const icons = owned.filter(id => GEAR[id].slot === slot).map(id => {
      const worn = u?.gear?.[slot] === id, free = gearFree(state, id);
      return `<button class="btn gear-icon ${GEAR[id].grade} ${view.item === id ? 'picked' : ''} ${u && !fits(u, id) ? 'unfit' : ''} ${free ? '' : 'used'}" data-gear-item="${id}" aria-label="${GEAR[id].name}, 남음 ${free}/${gearCount(state, id)}" aria-pressed="${view.item === id}">${art('gear/' + id)}<small>${free}/${gearCount(state, id)}</small>${worn ? '<i>착용</i>' : ''}</button>`;
    }).join('');
    return `<section><h4>${label}</h4><div>${icons || '<span>없음</span>'}</div></section>`;
  }).join('');
  let detail = '<p>아직 장비가 없어요.<br>웨이브를 막으면 하나씩 얻습니다.</p>';
  const id = view.item;
  if (id) {
    const item = GEAR[id], free = gearFree(state, id);
    const wearers = state.army.filter(v => v.gear?.[item.slot] === id).map(v => `<li><span>${unitName(v)} Lv.${v.lv}</span><button class="btn" data-unequip="${item.slot}" data-wearer="${v.id}">해제</button></li>`).join('');
    let act = '<p class="hint">병사를 누르고 [장비]를 고르면 직접 착용할 수 있어요.</p>';
    if (u) {
      if (u.gear?.[item.slot] === id) act = `<button class="btn" data-unequip="${item.slot}" data-wearer="${u.id}">${unitName(u)} 착용 해제</button>`;
      else if (!fits(u, id)) act = `<button class="btn" disabled>${unitName(u)}은(는) 착용 불가</button>`;
      else act = `<button class="btn primary" data-equip="${id}" ${free > 0 ? '' : 'disabled'}>${free > 0 ? `${unitName(u)}에게 착용` : '남은 장비 없음'}</button>`;
    }
    detail = `<div class="detail-head ${item.grade}">${art('gear/' + id)}<div><b>${item.name}</b><em>${GRADES[item.grade]} · ${GEAR_SLOTS[item.slot]}</em></div></div><p class="effect">${gearDesc(id)}</p>${item.skill ? `<p>${EVO_SKILLS[item.skill].name}: ${EVO_SKILLS[item.skill].desc}</p>` : ''}<p>착용 병종 · ${gearUsers(id)}<br>남음 ${free} / 보유 ${gearCount(state, id)}<br>얻는 곳 · ${sourceName(id)}</p>${act}${wearers ? `<ul>${wearers}</ul>` : ''}`;
  }
  const who = u ? `<b>${unitName(u)}</b> Lv.${u.lv} 착용 중` : '보유 장비';
  const auto = autoPlan(state).length;
  return `<div class="bag-main"><div class="bag-list">${list}</div><aside class="bag-detail">${detail}</aside></div><div class="close-row"><span>${who}</span><button class="btn primary" data-act="auto-equip" ${auto ? '' : 'disabled'}>자동 장착${auto ? ` ${auto}` : ''}</button><button class="btn" data-act="close-panel">닫기</button></div>`;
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
    return `<figure class="codex-card gear-card ${GEAR[id].grade} ${has ? '' : 'unknown'}">${art('gear/' + id)}<figcaption><b>${has ? GEAR[id].name : '???'}</b><small>${GRADES[GEAR[id].grade]} · ${GEAR_SLOTS[GEAR[id].slot]}<br>${has ? gearDesc(id) : sourceName(id)}<br>${gearUsers(id)}</small></figcaption></figure>`;
  }).join('');
  return `${selector}<p class="gear-count">수집 ${found}/${GEAR_IDS.length}</p><div class="codex-grid">${cards}</div>`;
}
