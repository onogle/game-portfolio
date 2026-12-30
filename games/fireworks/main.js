import {createGame,scoreAt} from './ignite.js';
import {aggregate,parseLedger,recordAttempt} from './practiceSync.js';
const c=document.querySelector('canvas'), status=document.querySelector('#status');
const key='portfolio-ignite-practice-v2';let ledger={};try{ledger=parseLedger(JSON.parse(localStorage.getItem(key)||'{}'))}catch{};
const players=new Map();let game,frame,epoch=performance.now(),elapsed=0,paused=document.hidden;
const now=()=>paused?elapsed:elapsed+performance.now()-epoch;
const audioCues=new Set(['drop','miss','launch','boom','perfect']);function cue(name){if(!audioCues.has(name))return;try{let a=players.get(name);if(!a){a=new Audio('./assets/'+name+'.wav');a.preload='auto';a.volume=name==='boom'?.74:.58;players.set(name,a)}a.currentTime=0;a.play().catch(()=>{})}catch{}}
function save(stats){ledger=recordAttempt(ledger,'full',stats);try{localStorage.setItem(key,JSON.stringify(ledger))}catch{};game.updateStats(aggregate(ledger));if(stats.last!==null){status.textContent='本次 '+scoreAt(.5+stats.last/100)+' 分';}}
function render(){frame=undefined;const t=now();game.draw(t);if(!paused&&game.needsAnimation(t))frame=requestAnimationFrame(render)}
function startFrame(){if(frame!==undefined)cancelAnimationFrame(frame);if(!paused)render()}
function resize(){const r=c.getBoundingClientRect(),ratio=Math.min(2,Math.max(1,devicePixelRatio||1));c.width=Math.round(r.width*ratio);c.height=Math.round(r.height*ratio);const ctx=c.getContext('2d');ctx.scale(c.width/r.width,c.height/r.height);if(game)game.bind(ctx,r.width,r.height);else game=createGame(ctx,r.width,r.height,cue,aggregate(ledger),save);startFrame()}
function tap(){if(paused)return;const t=now();if(game.tap(t)){for(const a of players.values()){a.pause();a.currentTime=0}}startFrame()}
c.addEventListener('click',tap);c.addEventListener('keydown',e=>{if(e.key===' '||e.key==='Enter'){e.preventDefault();tap()}});window.addEventListener('resize',resize);document.addEventListener('visibilitychange',()=>{if(document.hidden&&!paused){elapsed=now();paused=true;cancelAnimationFrame(frame);frame=undefined;for(const a of players.values())a.pause()}else if(!document.hidden&&paused){paused=false;epoch=performance.now();startFrame()}});resize();
