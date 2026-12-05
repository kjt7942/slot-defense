// Campaign definitions are data so additional campaigns can use the same engine.
function later(id, name, terrain, normals, m, reward) {
  const n = { frost:4, desert:5, swamp:6, storm:7, crystal:8, abyss:9, void:10 }[id];
  const perks = { trap:['trapImmune','trapEnemies'], lava:['lavaImmune','lavaAttack'], bush:['bush'] }[terrain];
  return { id, name, terrain, terrainCount: terrain === 'bush' ? 2 : 3, normals, mid:`x${n}m`, boss:`x${n}k`, m, reward,
    minion: n < 9 ? 'e6' : 'x9a', perks };
}
export const CAMPAIGNS = [
  { id:'forest', name:'가을 숲', terrain:'bush', terrainCount:2, normals:['e1','e2','e3','e4','e5','e6','e7','e8'], mid:'j1', boss:'b1', scale:1, perks:['bush'] },
  { id:'dungeon', name:'던전', terrain:'trap', terrainCount:3, normals:['d1','d2','d3','d5','d4'], mid:'j2', boss:'b2', scale:1.2, perks:['trapImmune','trapEnemies'] },
  { id:'volcano', name:'화산', terrain:'lava', terrainCount:3, normals:['x3a','x3b'], mid:'x3m', boss:'x3k', scale:1.4, perks:['lavaImmune','lavaAttack'] },
  // 4번째부터는 이전 작품의 나머지 전장. m: 난이도 배율(시험 부대 시뮬레이션으로 맞춤), reward: 전투 골드 배율.
  later('frost','설원','trap',['x4a','x4b','e4','d3'],1.4,1.5),
  later('desert','사막 유적','trap',['x5a','x5b','d1','e7'],1.75,2),
  later('swamp','독 늪','bush',['x6a','x6b','x4a','d2'],2.1,2.5),
  later('storm','폭풍 성채','trap',['x7a','x7b','d5','e6'],2.35,3),
  later('crystal','수정 동굴','bush',['x8a','x8b','d4','x7b'],2.05,3.5),
  later('abyss','심연 지옥','lava',['x9a','x9b','x8b','d3'],2.65,4),
  later('void','공허의 옥좌','lava',['x10a','x10b','x9b','x8b'],2.85,4.5)
];
// rules 12: 장비로 강해진 만큼 적을 올리는 배율. 같은 부대를 장비 유무로 시뮬레이션해 잰
// 전력 증가(던전 1.2배 ~ 공허 2배)의 약 75%다. 가을 숲은 장비가 거의 없어 그대로 둔다.
export const GEAR_PRESSURE = { forest:1, dungeon:1.15, volcano:1.3, frost:1.4, desert:1.45,
  swamp:1.5, storm:1.55, crystal:1.6, abyss:1.65, void:1.7 };
// rules 13: 훈련·상점 아이템·별까지 키운 부대가 쉽게 깨서 GEAR_PRESSURE 위에 한 번 더 올린다.
// 공허의 옥좌 10웨이브는 훈련 25·아이템 3중첩 정도의 시험 부대가 겨우 이기는 세기다.
export const VETERAN_PRESSURE = { forest:1, dungeon:1.2, volcano:1.4, frost:1.8, desert:2,
  swamp:2.1, storm:2.3, crystal:2.4, abyss:2.7, void:3 };
export const COMMON_PERKS = ['chain','refund','absorbDiscount'];
