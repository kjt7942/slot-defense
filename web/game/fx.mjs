// 타격 연출: slotdef3의 attackFx를 옮겨 온 것(효과음 제외).
import { sfx } from './audio.mjs';
let speed=1;
export const setFxSpeed=v=>{speed=v;};
function effect(field,cls,p,ms,paint,done){
  if(!field.isConnected||field.childElementCount>=60){if(done)done();return;}
  const el=document.createElement('div'),duration=ms/speed;
  el.className=cls;el.style.left=p.x+'%';el.style.top=p.y+'%';el.style.setProperty('--fx-time',duration+'ms');
  if(paint)paint(el);
  field.appendChild(el);setTimeout(()=>{el.remove();if(done&&field.isConnected)done();},duration);
}
export function burst(field,kind,p,size,ms,angle=0){
  // 적 처치 시 호출되는 큰 foe-hit만 별도의 짧은 소멸 연출로 구분한다.
  if(kind==='foe-hit'&&size>=10)kind+=' defeat';
  effect(field,'s3-fx '+kind,p,ms,el=>{el.style.setProperty('--fx-size',size+'cqw');el.style.setProperty('--fx-angle',angle+'rad');});
}
const numberSlots=new WeakMap();
export function dmgNum(field,p,n,cls=''){
  const now=performance.now();
  let slots=numberSlots.get(field);
  if(!slots||now-slots.time>180){
    slots={time:now,counts:new Map()};
    numberSlots.set(field,slots);
  }
  const key=Math.round(p.x/6)+':'+Math.round(p.y/10);
  const count=slots.counts.get(key)||0;
  slots.counts.set(key,count+1);
  if(count>=4)return;
  effect(field,'dn '+cls,{x:p.x+(count%2?-3:3),y:p.y-8-Math.floor(count/2)*7},650,el=>el.textContent=n);
}
const battleDelay=(field,fn,ms)=>setTimeout(()=>{if(field.isConnected)fn();},ms);
const shakeTimers=new WeakMap();
const shake=field=>{const f=field.closest('.field');if(!f)return;f.classList.add('s3-impact-shake');clearTimeout(shakeTimers.get(f));shakeTimers.set(f,setTimeout(()=>{f.classList.remove('s3-impact-shake');shakeTimers.delete(f);},170));};
const play=()=>{};
const impactKind={sw:"sword",bw:"bow",sh:"shield",st:"arcane",sp:"thrust",hs:"charge",pr:"prism"};
const prismImpact={ranger:"bow",archmage:"arcane",saint:"holy",guardian:"shield",dragoon:"charge"};
const projectileKind={bow:"arrow",arcane:"orb",fire:"fireball",holy:"light",javelin:"spear",prism:"rainbow"};
function projectile(field,kind,a,b,size,angle,done){
  effect(field,"s3-projectile "+kind,a,240,el=>{
    el.style.setProperty("--fx-size",size+"cqw");el.style.setProperty("--fx-angle",angle+"rad");
    el.style.setProperty("--fx-x",(b.x-a.x)*field.clientWidth/100+"px");
    el.style.setProperty("--fx-y",(b.y-a.y)*field.clientHeight/100+"px");
  },done);
}
export function attackFx(field,u,a,b,attacker,target,dmg,aoe,crit,pierce){
  const kind=prismImpact[u.kind]||(u.cls==="st"&&u.evo==="a"?"fire":u.cls==="st"&&u.evo==="b"?"holy":u.cls==="sp"&&u.evo==="b"?"javelin":impactKind[u.cls]);
  const variant=prismImpact[u.kind]?" prism-"+u.kind:"";
  const magic=["arcane","fire","holy"].includes(kind), ranged=projectileKind[kind], scale=1+u.lv*.035+(u.evo ? .12 : 0);
  const angle=Math.atan2((b.y-a.y)*field.clientHeight,(b.x-a.x)*field.clientWidth);
  const strong=crit||dmg>=u.lv*30+30;
  const impact=()=>{
    const size=(magic?18+aoe/110:kind==="prism"?10+aoe/250:crit?15:11)*scale;
    burst(field,kind+variant+(crit?" critical":""),b,size,magic?500:360,angle);
    if(magic){
      burst(field,kind+" wave"+variant,b,size*1.18,490);
    }else{
      if(pierce)burst(field,"piercing"+variant,b,size*1.5,290,angle);
      if(kind==="shield"&&u.evo)burst(field,"aura",b,size*1.3,420);
      if(u.kind==="guardian")burst(field,"shield prism-guardian",b,size*1.8,470);
    }
    sfx(magic?'fire_boom':ranged?'arrow':'melee_hit',.7);
    if(strong)shake(field);
    dmgNum(field,b,dmg===0?"막음":crit?"💥"+dmg:dmg,dmg===0?"blocked":strong?"big":"");
    play(field,target,"hurt",220);
  };
  if(ranged){
    play(field,attacker,"cast",260);
    if(magic||kind==="prism")sfx('fire_cast',.6);
    if(magic)burst(field,kind+" cast-ring"+variant,a,13*scale,260);
    projectile(field,ranged+variant,a,b,(magic?10:7)*scale,angle,impact);
  }else{
    play(field,attacker,"atk");
    if(kind==="charge")burst(field,"rush"+variant,a,14*scale,320,angle);
    battleDelay(field,impact,95/speed);
  }
}

export function bossFx(field,kind,source,targets,area) {
  if (kind==='fireball') {
    for(const target of targets) {
      const angle=Math.atan2((target.y-source.y)*field.clientHeight,(target.x-source.x)*field.clientWidth);
      projectile(field,'fireball boss-fireball',source,target,9,angle,()=>burst(field,'fire boss-spark',target,20,430,angle));
    }
  } else if (kind==='line'||kind==='area') {
    if(!area)return;
    const line=kind==='line';
    const left=line?0:area.x*12.5, top=area.y*100/3;
    const width=line?100:area.width*12.5, height=(line?1:area.height)*100/3;
    effect(field,'boss-strike '+kind,{x:left,y:top},520,el=>{
      el.style.width=width+'%';
      el.style.height=height+'%';
    });
    if(!line)burst(field,'fire boss-spark',{x:left+width/2,y:top+height/2},23,490);
  } else {
    for(const target of targets) {
      const angle=Math.atan2((target.y-source.y)*field.clientHeight,(target.x-source.x)*field.clientWidth);
      burst(field,kind==='charge'?'charge boss-spark':'shield boss-spark',target,18,400,angle);
    }
  }
  if(targets.length)shake(field);
}
