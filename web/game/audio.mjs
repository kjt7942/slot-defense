// 배경음악과 효과음. 파일과 출처는 web/audio/*/CREDITS.md. slotdef3의 bgm.js·sfx.js를 합친 것.
const KEY='slot-defense.sound';
const NAMES='tap lock spin_start spin_stop merge relic coin wave_start boss_roar melee_hit arrow fire_cast fire_boom enemy_die enemy_die_big unit_die bad victory defeat'.split(' ');
let on=true,ctx=null,voices=0,track=null,music=null;
const buffers={},last={};
try{on=localStorage.getItem(KEY)!=='0';}catch{/* 저장할 수 없으면 켠 상태 */}
export const soundOn=()=>on;
function sync(){if(!music)return;if(!on||document.hidden)music.pause();else if(music.paused)music.play().catch(()=>{});}
function init(){
  if(!ctx){if(!window.AudioContext)return false;ctx=new AudioContext();
    for(const n of NAMES)fetch(`./audio/sfx/${n}.mp3`).then(r=>r.arrayBuffer()).then(d=>ctx.decodeAudioData(d)).then(b=>{buffers[n]=b;}).catch(()=>{});}
  if(ctx.state==='suspended')ctx.resume().catch(()=>{});
  return true;
}
export function setSound(v){on=v;try{localStorage.setItem(KEY,v?'1':'0');}catch{/* 이번 실행에만 적용 */}sync();}
export function playMusic(name){if(name!==track){music?.pause();track=name;music=name?new Audio(`./audio/bgm/${name}.mp3`):null;if(music){music.loop=true;music.volume=.4;}}sync();}
export function sfx(name,vol=1){
  if(!on||!ctx||!buffers[name])return;
  const now=Date.now();if((last[name]||0)+60>now||voices>=10)return;
  const src=ctx.createBufferSource(),gain=ctx.createGain();src.buffer=buffers[name];src.playbackRate.value=.96+Math.random()*.08;gain.gain.value=vol*.7;
  src.connect(gain);gain.connect(ctx.destination);last[name]=now;voices++;src.onended=()=>{voices--;};src.start();
}
// 자동재생 차단: 첫 입력에서 오디오를 연다.
for(const t of ['pointerdown','keydown'])document.addEventListener(t,()=>{init();setTimeout(sync,0);},true);
document.addEventListener('visibilitychange',sync);
