// 배경음악과 효과음. 파일과 출처는 web/audio/*/CREDITS.md. slotdef3의 bgm.js·sfx.js를 합친 것.
const KEY='slot-defense.sound';
const NAMES='tap lock spin_start spin_stop merge relic coin wave_start boss_roar melee_hit arrow fire_cast fire_boom enemy_die enemy_die_big unit_die bad victory defeat'.split(' ');
let on=true,ctx=null,voices=0,track=null,music=null,unlocked=false,pending=null;
const buffers={},last={},samples={heal:'relic'};
try{on=localStorage.getItem(KEY)!=='0';}catch{/* 저장할 수 없으면 켠 상태 */}
export const soundOn=()=>on;
function sync(){if(!music)return;if(!on||document.hidden)music.pause();else if(music.paused)music.play().catch(()=>{});}
function prepare(){
  if(!window.AudioContext)return;
  try{ctx=new AudioContext();}catch{return;}
  for(const name of NAMES)fetch(`./audio/sfx/${name}.mp3`)
    .then(response=>response.arrayBuffer())
    .then(data=>ctx.decodeAudioData(data))
    .then(buffer=>{
      buffers[name]=buffer;
      if(pending?.sample===name){
        const request=pending;
        pending=null;
        if(Date.now()<request.expires)sfx(request.name,request.vol);
      }
    })
    .catch(()=>{});
}
export function setSound(v){on=v;if(!on)pending=null;try{localStorage.setItem(KEY,v?'1':'0');}catch{/* 이번 실행에만 적용 */}sync();}
export function playMusic(name){if(name!==track){music?.pause();track=name;music=name?new Audio(`./audio/bgm/${name}.mp3`):null;if(music){music.loop=true;music.volume=.4;}}sync();}
export function sfx(name,vol=1){
  if(!on||!ctx||!unlocked)return;
  const now=Date.now(),sample=samples[name]||name;
  if(!buffers[sample]){
    if((!pending||now>=pending.expires)&&NAMES.includes(sample))pending={name,sample,vol,expires:now+500};
    return;
  }
  if((last[name]||0)+60>now||voices>=10)return;
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffers[sample];src.playbackRate.value=.96+Math.random()*.08;gain.gain.value=vol*.7;
  src.connect(gain);gain.connect(ctx.destination);last[name]=now;voices++;src.onended=()=>{voices--;};src.start();
}
prepare();
// 버퍼는 미리 준비하고 첫 입력에서 오디오를 연다.
for(const t of ['pointerdown','keydown','click'])document.addEventListener(t,()=>{
  unlocked=true;
  if(!ctx)prepare();
  if(ctx?.state==='suspended')ctx.resume().catch(()=>{});
  setTimeout(sync,0);
},true);
document.addEventListener('visibilitychange',sync);
