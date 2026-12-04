// 도감: 아군 진화 트리와 캠페인별 적.
import { CLS, CLASSES, EVO, PRISM_RECIPES, ENEMIES, ENEMY_ABILITIES, TRAITS } from '../engine/data.mjs';
import { CAMPAIGNS } from '../engine/campaigns.mjs';
export function codexBody(tab,asset,enemyScale){
  const art=(key,name,sub,scale=1)=>`<figure class="codex-card"><i class="unit walk" style="transform:scale(${scale});transform-origin:50% 90%;background-image:url('${asset('anim/'+key)}')"></i><figcaption><b>${name}</b><small>${sub}</small></figcaption></figure>`;
  const tabs=`<div class="codex-tabs">${[['ally','아군 진화'],['prism','프리즘 합성'],['enemy','적']].map(([k,n])=>`<button class="btn ${tab===k?'primary':''}" data-codex="${k}">${n}</button>`).join('')}</div>`;
  let body='';
  if(tab==='ally')body=CLS.map(c=>`<div class="codex-tree">${art(c,CLASSES[c].name,TRAITS[CLASSES[c].trait])}<em>Lv.5<br>전직 ➜</em><div>${['a','b'].map(v=>art(`${c}_${v}`,EVO[c][v].name,EVO[c][v].tr.map(t=>TRAITS[t]).filter((x,i,a)=>a.indexOf(x)===i).join(' · ')||'원거리 공격')).join('')}</div></div>`).join('');
  if(tab==='prism')body=`<p>전직한 Lv.8 병사 3명(서로 다른 병종)을 합성합니다. 필수 두 병종 + 아무 병종 하나.</p>`+Object.entries(PRISM_RECIPES).map(([k,r])=>`<div class="codex-tree">${r.required.map(c=>art(c,CLASSES[c].name,'필수')).join('<em>+</em>')}<em>➜</em>${art(k==='knight'?'pr':'pr_'+k,r.name,r.description)}</div>`).join('');
  if(tab==='enemy')body=CAMPAIGNS.map(c=>`<h3>${c.name}</h3><div class="codex-grid">${[...c.normals,c.mid,c.boss].map(id=>{const e=ENEMIES[id];return art(id,e.name+(id===c.boss?' (보스)':id===c.mid?' (중간 보스)':''),`기본 체력 ${e.hp} · 공격 ${e.atk} · 방어 ${e.def}${e.ability?'<br>'+ENEMY_ABILITIES[e.ability]:''}`,enemyScale(id));}).join('')}</div>`).join('');
  return tabs+`<div class="codex-body">${body}</div>`;
}
