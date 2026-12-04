// Campaign definitions are data so additional campaigns can use the same engine.
export const CAMPAIGNS = [
  { id:'forest', name:'가을 숲', terrain:'bush', terrainCount:2, normals:['e1','e2','e3','e4','e5','e6','e7','e8'], mid:'j1', boss:'b1', scale:1, perks:['bush'] },
  { id:'dungeon', name:'던전', terrain:'trap', terrainCount:3, normals:['d1','d2','d3','d5','d4'], mid:'j2', boss:'b2', scale:1.2, perks:['trapImmune','trapEnemies'] },
  { id:'volcano', name:'화산', terrain:'lava', terrainCount:3, normals:['x3a','x3b'], mid:'x3m', boss:'x3k', scale:1.4, perks:['lavaImmune','lavaAttack'] }
];
export const COMMON_PERKS = ['chain','refund','absorbDiscount'];
