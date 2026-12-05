// 병사에게 장착하는 장비. 상점의 부대 전체 아이템(economy.mjs의 ITEMS)과는 별개다.
// 수치: atk·hp·spd·rng·boss·leech·regen은 %, def는 고정값. tr은 특성, skill은 전직 고유 스킬 효과.
export const GEAR_SLOTS = { weapon:'무기', armor:'갑옷', accessory:'장신구', tome:'마법서', skill:'스킬서' };
export const GRADES = { common:'일반', rare:'레어', treasure:'보물' };

const G = (slot, grade, name, stats, from) => ({ slot, grade, name, ...stats, ...(from ? { from } : {}) });
const C = (slot, name, stats) => G(slot, 'common', name, stats);
const R = (from, slot, name, stats) => G(slot, 'rare', name, stats, from);
const T = (from, slot, name, stats) => G(slot, 'treasure', name, stats, from);

export const GEAR = {
  rusty_sword: C('weapon', '낡은 장검', { atk:8 }),
  iron_axe: C('weapon', '무쇠 도끼', { atk:12, spd:-4 }),
  hunter_dagger: C('weapon', '사냥꾼 단검', { atk:4, spd:6 }),
  long_pole: C('weapon', '긴 자루 창날', { atk:5, rng:10 }),
  leather_vest: C('armor', '가죽 조끼', { hp:10 }),
  chain_mail: C('armor', '사슬 갑옷', { hp:6, def:2 }),
  padded_coat: C('armor', '누빔 외투', { hp:14, spd:-3 }),
  wooden_shield: C('armor', '나무 방패', { def:3 }),
  copper_ring: C('accessory', '구리 반지', { atk:4, hp:4 }),
  swift_anklet: C('accessory', '바람 발찌', { spd:8 }),
  herb_pouch: C('accessory', '약초 주머니', { regen:1 }),
  hawk_feather: C('accessory', '매의 깃털', { rng:15 }),
  ember_primer: C('tome', '불씨 입문서', { atk:6, boss:8 }),
  ward_primer: C('tome', '보호 입문서', { hp:6, def:1 }),
  mend_primer: C('tome', '치유 입문서', { regen:1, hp:5 }),
  manual_bind: C('skill', '속박술 교본', { skill:'bw_b' }),
  manual_brace: C('skill', '저지술 교본', { skill:'sp_a' }),

  maple_bow: R('forest', 'weapon', '단풍 활대', { atk:16, rng:20 }),
  bark_armor: R('forest', 'armor', '고목 껍질 갑옷', { hp:22, regen:1 }),
  acorn_charm: R('forest', 'accessory', '황금 도토리', { hp:12, spd:10 }),
  bone_cleaver: R('dungeon', 'weapon', '해골 절단검', { atk:22, tr:['crit'] }),
  golem_plate: R('dungeon', 'armor', '석상 판금', { hp:15, def:5 }),
  tome_taunt: R('dungeon', 'skill', '도발의 비전서', { skill:'sh_b', def:2 }),
  magma_blade: R('volcano', 'weapon', '용암 대검', { atk:25, tr:['splash'] }),
  salamander_mail: R('volcano', 'armor', '도마뱀 비늘 갑옷', { hp:24, tr:['thorns'] }),
  tome_flame: R('volcano', 'tome', '화염의 마법서', { atk:14, skill:'st_a' }),
  frost_spear: R('frost', 'weapon', '서리 창', { atk:20, rng:15, skill:'bw_b' }),
  yeti_fur: R('frost', 'armor', '설인 털가죽', { hp:32 }),
  ice_pendant: R('frost', 'accessory', '얼음 결정 목걸이', { def:4, boss:15 }),
  scimitar: R('desert', 'weapon', '사막 곡도', { atk:20, spd:10 }),
  scarab: R('desert', 'accessory', '황금 풍뎅이', { atk:10, leech:6 }),
  tome_sand: R('desert', 'skill', '갑옷 파쇄서', { skill:'sp_b', atk:8 }),
  venom_fang: R('swamp', 'weapon', '독니 단검', { atk:18, skill:'st_a' }),
  hydra_hide: R('swamp', 'armor', '히드라 가죽', { hp:26, regen:2 }),
  toad_idol: R('swamp', 'accessory', '두꺼비 우상', { hp:15, leech:7 }),
  thunder_pike: R('storm', 'weapon', '번개 장창', { atk:26, tr:['pierce'] }),
  eagle_cloak: R('storm', 'armor', '천둥매 망토', { hp:18, spd:14 }),
  tome_storm: R('storm', 'tome', '폭풍의 마법서', { spd:15, tr:['splash'] }),
  crystal_staff: R('crystal', 'weapon', '수정 지팡이', { atk:24, rng:25 }),
  mirror_mail: R('crystal', 'armor', '거울 수정 갑옷', { def:6, tr:['thorns'] }),
  tome_light: R('crystal', 'tome', '빛의 마법서', { hp:15, tr:['aura'] }),
  demon_claw: R('abyss', 'weapon', '악마의 발톱', { atk:28, leech:8 }),
  hell_collar: R('abyss', 'accessory', '지옥견 목줄', { atk:14, spd:14 }),
  tome_frenzy: R('abyss', 'skill', '광기의 금서', { skill:'sw_b', atk:10 }),
  void_edge: R('void', 'weapon', '공허의 칼날', { atk:30, boss:20 }),
  fallen_wing: R('void', 'armor', '타락한 날개 갑주', { hp:30, def:4 }),
  tome_execute: R('void', 'skill', '처형의 비전서', { skill:'sw_a', atk:12 }),

  demon_crown: T('forest', 'accessory', '마왕의 뿔관', { atk:22, hp:22, boss:20 }),
  dragon_scale: T('dungeon', 'armor', '용비늘 갑옷', { hp:45, def:7, tr:['thorns'] }),
  ifrit_core: T('volcano', 'tome', '이프리트의 화염핵', { atk:30, tr:['splash'], skill:'st_a' }),
  queen_scepter: T('frost', 'weapon', '서리 여왕의 홀', { atk:35, rng:30, skill:'bw_b' }),
  pharaoh_mask: T('desert', 'accessory', '파라오의 황금 가면', { atk:25, def:4, leech:10 }),
  hydra_heart: T('swamp', 'accessory', '히드라의 심장', { hp:40, regen:3 }),
  giant_hammer: T('storm', 'weapon', '폭풍 거인의 망치', { atk:45, tr:['splash'], skill:'hs_a' }),
  basilisk_eye: T('crystal', 'tome', '바실리스크의 눈', { atk:25, rng:25, skill:'sp_b' }),
  abyss_seal: T('abyss', 'skill', '심연 군주의 인장', { atk:25, spd:12, skill:'hs_b', leech:6 }),
  void_sword: T('void', 'weapon', '공허왕의 대검', { atk:55, boss:25, tr:['pierce'], skill:'sw_a' }),
};
// 무기·갑옷·마법서·스킬서를 쓸 수 있는 병종. 장신구는 누구나 착용한다.
const USERS = {
  rusty_sword:'sw sh hs',
  iron_axe:'sw sh',
  hunter_dagger:'sw bw st',
  long_pole:'sp hs',
  leather_vest:'sw bw sp hs',
  chain_mail:'sw sh sp hs',
  padded_coat:'bw st sh',
  wooden_shield:'sw sh',
  ember_primer:'sw bw st',
  ward_primer:'sh sp hs',
  mend_primer:'sw sh st',
  manual_bind:'bw st',
  manual_brace:'sw sh sp hs',
  maple_bow:'bw',
  bark_armor:'sw sh sp',
  bone_cleaver:'sw hs',
  golem_plate:'sw sh',
  tome_taunt:'sw sh',
  magma_blade:'sw',
  salamander_mail:'sw sp hs',
  tome_flame:'st',
  frost_spear:'sp hs',
  yeti_fur:'bw sh sp hs',
  scimitar:'sw hs',
  tome_sand:'bw sp',
  venom_fang:'sw bw',
  hydra_hide:'bw sh sp hs',
  thunder_pike:'sp hs',
  eagle_cloak:'bw st hs',
  tome_storm:'bw st',
  crystal_staff:'st',
  mirror_mail:'sw sh hs',
  tome_light:'sh st',
  demon_claw:'sw sp hs',
  tome_frenzy:'sw hs',
  void_edge:'sw bw sp',
  fallen_wing:'bw st sp hs',
  tome_execute:'sw sp hs',
  dragon_scale:'sw sh sp hs',
  ifrit_core:'st',
  queen_scepter:'st',
  giant_hammer:'sw sh hs',
  basilisk_eye:'bw st',
  abyss_seal:'sw sp hs',
  void_sword:'sw',
};
for (const [id, list] of Object.entries(USERS)) GEAR[id].cls = list.split(' ');

export const GEAR_IDS = Object.keys(GEAR);
export const BAG_LIMIT = 99;

export const gearCount = (s, id) => s.bag?.[id] || 0;
export const gearWorn = (s, id) => s.army.filter(u => Object.values(u.gear || {}).includes(id)).length;
// 가방에 남아 지금 장착할 수 있는 개수. 흡수·합성으로 사라진 병사의 장비는 자동으로 돌아온다.
export const gearFree = (s, id) => gearCount(s, id) - gearWorn(s, id);

export function gearTotals(unit) {
  const total = { atk:0, hp:0, def:0, spd:0, rng:0, boss:0, leech:0, regen:0, tr:[], skills:[] };
  for (const id of Object.values(unit.gear || {})) {
    const item = GEAR[id];
    if (!item) continue;
    for (const key of ['atk','hp','def','spd','rng','boss','leech','regen']) total[key] += item[key] || 0;
    total.tr.push(...(item.tr || []));
    if (item.skill) total.skills.push(item.skill);
  }
  return total;
}

// 합성 프리즘은 재료 병종 중 하나라도 맞으면, 슬롯에서 나온 프리즘은 무엇이든 쓴다.
export function fits(unit, id) {
  const list = GEAR[id]?.cls;
  if (!list) return !!GEAR[id];
  if (unit.fused) return unit.fused.some(c => list.includes(c));
  return unit.cls === 'pr' || list.includes(unit.cls);
}
export const misfits = s => s.army.some(u => Object.values(u.gear || {}).some(id => !fits(u, id)));

const POWER = { treasure:3, rare:2, common:1 };
const score = id => POWER[GEAR[id].grade] * 1000 +
  ['atk','hp','spd','rng','boss','leech'].reduce((n, k) => n + (GEAR[id][k] || 0), 0) +
  (GEAR[id].def || 0) * 4 + (GEAR[id].regen || 0) * 8;

// 자동 장착: 빈 칸만 채운다. 출전 병사, 높은 별·레벨 순으로 가장 좋은 남은 장비를 준다.
export function autoPlan(s) {
  const left = Object.fromEntries(GEAR_IDS.map(id => [id, gearFree(s, id)]));
  const units = [...s.army].sort((a, b) => Number(a.x === null) - Number(b.x === null) ||
    (b.star || 0) - (a.star || 0) || b.lv - a.lv || a.id - b.id);
  const ranked = [...GEAR_IDS].sort((a, b) => score(b) - score(a));
  const plan = [];
  for (const u of units) for (const slot of Object.keys(GEAR_SLOTS)) {
    if (u.gear?.[slot]) continue;
    const id = ranked.find(id => GEAR[id].slot === slot && left[id] > 0 && fits(u, id));
    if (!id) continue;
    left[id]--;
    plan.push({ id: u.id, gear: id });
  }
  return plan;
}
