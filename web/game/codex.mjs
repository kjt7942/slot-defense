import { EVO_SKILLS, CLS, CLASSES, EVO, PRISM_RECIPES, ENEMIES, ENEMY_ABILITIES, TRAITS } from '../engine/data.mjs';
import { CAMPAIGNS } from '../engine/campaigns.mjs';

export function codexBody(tab, page, asset, enemyScale, gear) {
  const art = (key,name,sub,scale=1) => `<figure class="codex-card"><i class="unit walk" aria-hidden="true" style="--codex-scale:${scale};background-image:url('${asset('anim/'+key)}')"></i><figcaption><b>${name}</b><small>${sub}</small></figcaption></figure>`;
  const tabs = `<nav class="codex-tabs" aria-label="도감 분류">${[['ally','아군 진화'],['prism','프리즘 합성'],['enemy','적'],['gear','장비']].map(([key,label])=>`<button class="btn ${tab===key?'primary':''}" data-codex="${key}" aria-pressed="${tab===key}">${label}</button>`).join('')}</nav>`;
  const selector = (names,label) => `<nav class="compact-nav" aria-label="${label}">${names.map((name,index)=>`<button class="btn ${page===index?'primary':''}" data-codex-page="${index}" aria-pressed="${page===index}">${name}</button>`).join('')}</nav>`;
  let body;
  if (tab==='gear') body=gear(page);
  else if (tab==='ally') {
    const c=CLS[page], base=CLASSES[c];
    const evolutions=['a','b'].map(v=>art(`${c}_${v}`,EVO[c][v].name,`<img class="codex-skill" src="${asset('skill/'+EVO_SKILLS[`${c}_${v}`].icon)}" alt=""><em>${EVO_SKILLS[`${c}_${v}`].name}</em> ${EVO_SKILLS[`${c}_${v}`].desc}`+[...new Set(EVO[c][v].tr)].filter(t=>t!==base.trait).map(t=>'<br>'+TRAITS[t]).join('')+(c==='sp'&&v==='a'?'<br>긴 무기: 옆 줄 적도 공격':''))).join('');
    body=selector(CLS.map(c=>CLASSES[c].name),'병종')+
      `<div class="codex-tree">${art(c,base.name,TRAITS[base.trait])}<em>Lv.5<br>전직 ➜</em><div>${evolutions}</div></div><p>일반 흡수는 기본·계승 특성을 전달합니다. 전직 특성은 프리즘 합성에서 계승 후보에 포함됩니다. 전직 고유 스킬은 합성하면 사라집니다.</p>`;
  } else if (tab==='prism') {
    const recipes=Object.entries(PRISM_RECIPES), [key,recipe]=recipes[page];
    body=selector(recipes.map(([,r])=>r.name.replace(/^프리즘 /,'')),'합성 결과')+
      `<div class="codex-tree codex-recipe">${recipe.required.map(c=>art(c,CLASSES[c].name,'필수')).join('<em>+</em>')}<em>➜</em>${art(key==='knight'?'pr':'pr_'+key,recipe.name,recipe.description)}</div><p>서로 다른 병종의 전직 Lv.8 병사 3명이 필요합니다. 필수 두 병종과 다른 병종 한 명을 고르세요.</p>`;
  } else {
    const pages=CAMPAIGNS.flatMap(c=>{
      const enemies=[...c.normals,c.mid,c.boss];
      return Array.from({length:Math.ceil(enemies.length/4)},(_,i)=>({campaign:c,label:`${c.name}${enemies.length>4?' '+(i+1):''}`,ids:enemies.slice(i*4,(i+1)*4)}));
    });
    const {campaign,ids}=pages[page];
    body=selector(pages.map(p=>p.label),'전장과 페이지')+`<div class="codex-grid">${ids.map(id=>{
      const e=ENEMIES[id], role=id===campaign.boss?' (보스)':id===campaign.mid?' (중간 보스)':'';
      return art(id,e.name+role,`체력 ${e.hp} · 공격 ${e.atk} · 방어 ${e.def}${e.ability?'<br>'+ENEMY_ABILITIES[e.ability]:''}${id==='d1'?'<br>뒷줄 아군을 노림 · 근접 판정':''}`,enemyScale(id));
    }).join('')}</div>`;
  }
  return tabs+`<div class="codex-body">${body}</div>`;
}
