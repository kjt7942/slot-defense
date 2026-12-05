// 원본 slotdef3/engine.js의 수치와 슬롯 규칙.
  const CLS = ["sw", "bw", "sh", "st", "sp", "hs"];
  const CLASSES = {
    sw: { name: "전사", hp: 230, atk: 20, def: 2, spd: 8, rng: 700, x: 3300, trait: "crit", role: "melee" },
    bw: { name: "궁수", hp: 120, atk: 17, def: 0, spd: 7, rng: 3600, x: 1600, trait: "pierce", role: "ranged" },
    sh: { name: "수호병", hp: 520, atk: 9, def: 6, spd: 10, rng: 700, x: 3700, trait: "guard", role: "tank" },
    st: { name: "마법사", hp: 110, atk: 20, def: 0, spd: 12, rng: 3000, x: 900, trait: "splash", role: "magic" },
    sp: { name: "창병", hp: 270, atk: 17, def: 1, spd: 9, rng: 1400, x: 2800, trait: "thorns", role: "melee" },
    hs: { name: "기병", hp: 320, atk: 22, def: 2, spd: 7, rng: 700, x: 4200, trait: "swift", role: "melee" }
  };
  // 전직 (LV5): 능력치 배율(%) + 특성
  const EVO = {
    sw: { a: { name: "검성", hp: 120, atk: 150, spd: 100, tr: ["crit"] }, b: { name: "광전사", hp: 90, atk: 135, spd: 75, tr: ["swift"] } },
    bw: { a: { name: "석궁수", hp: 120, atk: 135, spd: 110, tr: ["pierce", "pierce"] }, b: { name: "순찰자", hp: 110, atk: 105, spd: 65, tr: ["swift"] } },
    sh: { a: { name: "성기사", hp: 130, atk: 140, spd: 100, tr: ["aura"] }, b: { name: "방벽수", hp: 190, atk: 100, spd: 100, tr: ["guard", "guard"] } },
    st: { a: { name: "화염술사", hp: 120, atk: 150, spd: 100, tr: ["splash", "splash"] }, b: { name: "성직자", hp: 150, atk: 100, spd: 100, tr: ["heal"] } },
    sp: { a: { name: "파이크병", hp: 130, atk: 130, spd: 100, tr: ["pierce"], rng: 160 }, b: { name: "투창병", hp: 100, atk: 130, spd: 90, tr: [], rng: 230 } },
    hs: { a: { name: "중기병", hp: 175, atk: 125, spd: 100, tr: ["guard"] }, b: { name: "경기병", hp: 110, atk: 120, spd: 70, tr: ["swift"] } }
  };
  const PRISM = { name: "프리즘 기사", hp: 700, atk: 40, def: 5, spd: 6, rng: 1600, x: 3000, trait: "splash", role: "melee" };
  const FUSED_PRISM = { ...PRISM, def: 6, rng: 900, spd: 8 };
  const PRISM_RECIPES = {
    knight: { ...FUSED_PRISM, required: ["sw", "sp"], description: "근접 범위 공격 · 균형형" },
    ranger: { ...FUSED_PRISM, name: "프리즘 명궁", required: ["sw", "bw"], description: "원거리 물리 강타 · 화살 관통",
      def: 3, rng: 4100, trait: "pierce", role: "ranged", hpMul: .72, atkMul: 1.8 },
    archmage: { ...FUSED_PRISM, name: "프리즘 대마도사", required: ["bw", "st"], description: "원거리 광역 마법 · 낮은 체력",
      def: 2, rng: 3500, spd: 11, trait: "splash", role: "magic", hpMul: .55, atkMul: .94 },
    saint: { ...FUSED_PRISM, name: "프리즘 성녀", required: ["st", "sh"], description: "앞뒤 3.4칸 아군 회복 · 원거리 지원",
      def: 4, rng: 2800, trait: "heal", role: "support", hpMul: .8, atkMul: .8 },
    guardian: { ...FUSED_PRISM, name: "프리즘 수호자", required: ["sh", "hs"], description: "높은 체력과 방어 · 전열 유지",
      def: 22, rng: 525, spd: 10, trait: "guard", role: "tank", hpMul: 1.37, atkMul: .85, move: 60 },
    dragoon: { ...FUSED_PRISM, name: "프리즘 용기병", required: ["sp", "hs"], description: "빠른 돌격 · 창 관통",
      rng: 1325, spd: 6, trait: "pierce", hpMul: 1.06, atkMul: 1.14, move: 82 }
  };
  const PRISM_KINDS = Object.keys(PRISM_RECIPES);
  const TRAITS = {
    crit: "4번째 공격마다 치명타(×2)", pierce: "뒤의 적도 함께 관통", guard: "방어력 +2", splash: "주변 적에게 범위 피해",
    thorns: "맞을 때 반사 피해", swift: "공격 속도 +15%", aura: "아군을 천천히 회복", heal: "같은 줄·옆 줄에서 가장 다친 아군을 치료"
  };
  const E_ = (id, name, hp, atk, def, spd, rng, mv, leak, ability) =>
    ({ id, name, hp, atk, def, spd, rng, mv, leak, ...(ability ? { ability } : {}) });
  const ENEMY_ABILITIES = {
    rage: "체력이 절반 이하일 때 공격력 50% 증가",
    shield: "전투 시작 시 최대 체력의 8%만큼 피해를 막는 방어막",
    slow: "18틱마다 주변 아군의 공격 대기 시간을 2틱 늘림. 유닛당 10틱에 한 번까지 적용",
    regen: "12틱마다 최대 체력의 1% 회복",
    summon: "전투에 등장한 뒤 45틱마다 졸개 소환. 적 하나당 최대 2마리, 웨이브당 최대 6마리",
    volley: "세 번째 공격마다 주 대상 근처의 아군 한 명도 공격"
  };
  const ENEMIES = {
    e1: E_("e1", "고블린", 90, 10, 0, 10, 600, 45, 1), e2: E_("e2", "고블린 궁수", 70, 12, 0, 12, 2600, 40, 1),
    e3: E_("e3", "멧돼지", 170, 18, 1, 12, 600, 70, 1), e4: E_("e4", "늑대", 120, 14, 0, 8, 600, 90, 1),
    e5: E_("e5", "오크 전사", 430, 26, 3, 12, 700, 35, 1), e6: E_("e6", "해골병", 210, 16, 2, 10, 700, 40, 1),
    e7: E_("e7", "주술사", 150, 20, 0, 14, 2900, 35, 1), e8: E_("e8", "트롤", 1150, 40, 4, 15, 800, 28, 2),
    j1: E_("j1", "심판관", 3600, 42, 6, 12, 950, 20, 99), b1: E_("b1", "마왕", 9500, 52, 8, 10, 1150, 18, 99),
    d1: E_("d1", "동굴 박쥐", 110, 18, 0, 8, 600, 100, 1), d2: E_("d2", "독 슬라임", 600, 16, 2, 14, 600, 30, 1),
    d3: E_("d3", "해골 기사", 500, 32, 5, 10, 700, 40, 1), d4: E_("d4", "석상 골렘", 1600, 44, 6, 15, 800, 25, 2),
    d5: E_("d5", "암흑 마법사", 180, 32, 0, 13, 2500, 35, 1), j2: E_("j2", "미노타우로스", 6500, 70, 8, 10, 1000, 22, 99),
    b2: E_("b2", "던전 드래곤", 18000, 70, 10, 10, 1500, 18, 99),
    x3a: E_("x3a", "불꽃 도마뱀", 330, 27, 2, 8, 600, 82, 1, "rage"),
    x3b: E_("x3b", "용암 골렘", 1250, 45, 8, 15, 800, 26, 2, "shield"),
    x3m: E_("x3m", "화염 거인", 9600, 72, 9, 11, 1150, 23, 99, "rage"),
    x3k: E_("x3k", "이프리트", 12500, 82, 9, 10, 1450, 21, 99, "rage"),
    x4a: E_("x4a", "서리 늑대", 355, 29, 2, 8, 600, 89, 1),
    x4b: E_("x4b", "얼음 정령", 610, 33, 3, 13, 2300, 34, 1, "slow"),
    x4m: E_("x4m", "설인", 9500, 86, 10, 12, 1150, 22, 99, "slow"),
    x4k: E_("x4k", "서리 여왕", 12200, 82, 9, 11, 1750, 20, 99, "slow"),
    x5a: E_("x5a", "모래 전갈", 410, 38, 5, 9, 650, 67, 1, "volley"),
    x5b: E_("x5b", "미라 전사", 910, 36, 7, 13, 750, 32, 2, "regen"),
    x5m: E_("x5m", "스핑크스 수호자", 10400, 85, 12, 11, 1200, 23, 99, "shield"),
    x5k: E_("x5k", "파라오", 12400, 90, 11, 10, 1550, 21, 99, "summon"),
    x6a: E_("x6a", "독 두꺼비", 375, 38, 2, 13, 2180, 35, 1, "volley"),
    x6b: E_("x6b", "부패 좀비", 910, 37, 5, 12, 700, 30, 2, "regen"),
    x6m: E_("x6m", "썩은 고목", 10400, 92, 13, 13, 1250, 21, 99, "summon"),
    x6k: E_("x6k", "늪 히드라", 12800, 138, 11, 10, 1820, 20, 99, "regen"),
    x7a: E_("x7a", "하피", 365, 39, 2, 8, 700, 86, 1),
    x7b: E_("x7b", "번개 정령", 510, 49, 3, 11, 2650, 39, 1, "volley"),
    x7m: E_("x7m", "천둥 매", 11100, 88, 10, 8, 1300, 28, 99, "volley"),
    x7k: E_("x7k", "폭풍 거인", 12900, 164, 13, 9, 2070, 22, 99, "volley"),
    x8a: E_("x8a", "수정 거미", 340, 46, 6, 9, 680, 74, 1),
    x8b: E_("x8b", "빛의 정령", 820, 51, 8, 14, 2350, 33, 1, "shield"),
    x8m: E_("x8m", "수정 거신", 11200, 150, 15, 10, 2100, 22, 99, "shield"),
    x8k: E_("x8k", "수정 바실리스크", 12800, 111, 14, 10, 1450, 21, 99, "slow"),
    x9a: E_("x9a", "임프", 350, 40, 3, 10, 1520, 56, 1, "summon"),
    x9b: E_("x9b", "지옥견", 685, 46, 7, 8, 680, 78, 1, "rage"),
    x9m: E_("x9m", "악마 기사", 11600, 112, 15, 10, 1250, 25, 99, "rage"),
    x9k: E_("x9k", "심연 군주", 13900, 120, 15, 10, 1450, 22, 99, "summon"),
    x10a: E_("x10a", "공허 감시자", 495, 45, 5, 13, 2220, 43, 1, "volley"),
    x10b: E_("x10b", "타락 천사", 850, 55, 8, 9, 890, 61, 2, "shield"),
    x10m: E_("x10m", "몰락한 대천사", 12200, 124, 16, 10, 1350, 23, 99, "regen"),
    x10k: E_("x10k", "공허의 왕", 15200, 440, 17, 7, 2680, 22, 99, "volley")
  };
  const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];


// rules 8: 전직마다 고유 스킬. 특성(tr)과 달리 흡수·합성으로 옮겨 가지 않는다(옛 저장 기록의 특성 목록을 바꾸지 않는다).
const evoSkill = (icon, name, desc) => ({ icon, name, desc });
const EVO_SKILLS = {
  sw_a: evoSkill('execute', '처형', '체력 30% 아래 적에게 피해 +50%'), sw_b: evoSkill('frenzy', '광폭화', '체력 절반 아래면 공속 +30%'),
  bw_a: evoSkill('sniper', '저격', '보스에게 피해 +30%'), bw_b: evoSkill('bind', '속박 화살', '맞은 적 이동 30% 감소'),
  st_a: evoSkill('burn', '화상', '3초 동안 추가 피해'), st_b: evoSkill('bless', '축복', '치료한 아군 방어 +3'),
  sh_a: evoSkill('oath', '수호 서약', '곁의 아군 피해 15% 감소'), sh_b: evoSkill('taunt', '도발', '주변 적이 자신을 공격'),
  sp_a: evoSkill('brace', '저지', '빠른 적에게 피해 +50%'), sp_b: evoSkill('armorbreak', '갑옷 관통', '적 방어력 무시'),
  hs_a: evoSkill('stun', '기절 돌격', '첫 공격 2배 · 1초 기절'), hs_b: evoSkill('chase', '추격', '처치하면 바로 다음 공격')
};

export { EVO_SKILLS, CLS, CLASSES, EVO, PRISM, FUSED_PRISM, PRISM_RECIPES, PRISM_KINDS, TRAITS, ENEMY_ABILITIES, ENEMIES, LINES };
