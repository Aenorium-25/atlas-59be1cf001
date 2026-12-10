/* Anne'atomie : module Quiz (fichier isolé).
   Dépend seulement de window.AA, exposé par index.html une fois le modèle chargé (événement aa:ready) :
   AA.D, AA.select, et pour le quiz : AA.H (crochets look/pick), AA.meshes, AA.paint(), AA.frame(ids,droiteSeule), AA.home()
   Hypothèses (à valider par Arnaud) :
   - H1 : pour un muscle, on n'affiche que sa couche (superficielle OU profonde), sinon un muscle profond serait caché.
   - H2 : les 3 mauvaises réponses viennent d'abord de la même sous-région, puis de la même région.
   - H3 : en « Localiser », la caméra cadre la région entière (pas la structure, sinon c'est donné).
   - H4 : 10 questions par série, meilleur score gardé sur l'appareil.
*/
(function(){
'use strict';
if(!window.THREE)return;
let A=null;
const COL={S:0xd0675c,P:0x8a5aa0},BONE=0xd8d0bb,ART=0x4f8fd6,AMBER=0xf5a623,WRONG=0xf08a3c;
const SYS={mus:'Muscles',os:'Os',art:'Articulations'};
const ORDER=['Cou','Dos','Thorax','Abdomen','Pelvis','Bassin','Colonne vertébrale','Membre supérieur','Membre inférieur'];
const LS='anneatomie-quiz';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]];}return a;};
const load=()=>{try{return JSON.parse(localStorage.getItem(LS)||'{}')}catch(e){return{}}};
const store=o=>{try{localStorage.setItem(LS,JSON.stringify(o))}catch(e){}};

// ---------- Styles (préfixe qz-)
const css=document.createElement('style');css.textContent=`
body.qz-on header,body.qz-on footer,body.qz-on .tools,body.qz-on #plan,body.qz-on #drawer,body.qz-on #cq,body.qz-on #info{visibility:hidden}
.qz-top,.qz-bot,.qz-sheet{position:fixed;left:0;right:0;z-index:20;background:var(--panel);color:var(--ink);font-family:Figtree,system-ui,sans-serif}
.qz-top{top:0;padding:calc(env(safe-area-inset-top) + 10px) 14px 10px;border-bottom:1px solid var(--line);display:flex;align-items:center;gap:10px}
.qz-bot{bottom:0;padding:14px 16px calc(env(safe-area-inset-bottom) + 14px);border-top:1px solid var(--line);max-height:58vh;overflow-y:auto}
.qz-sheet{inset:0;overflow-y:auto;background:var(--bg);padding:calc(env(safe-area-inset-top) + 16px) 18px calc(env(safe-area-inset-bottom) + 24px)}
.qz-wrap{max-width:520px;margin:0 auto}
.qz-x{flex:none;width:44px;height:44px;border-radius:22px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font-size:18px;cursor:pointer}
.qz-meta{flex:1;font-size:13px;color:var(--mute)}
.qz-bar{height:6px;border-radius:3px;background:var(--line);margin-top:6px;overflow:hidden}.qz-bar i{display:block;height:100%;background:var(--amber);transition:width .3s}
.qz-score{font-size:13px;color:var(--mute);text-align:right}.qz-score b{display:block;font-size:16px;color:var(--ink)}
.qz-q{font-size:19px;font-weight:800;margin:0 0 10px;line-height:1.25}.qz-q em{font-style:normal;color:var(--name)}
.qz-sub{font-size:13px;color:var(--mute);margin:-6px 0 10px}
.qz-ans{display:flex;flex-direction:column;gap:8px}
.qz-a{display:flex;align-items:center;gap:8px;width:100%;min-height:48px;padding:8px 14px;border-radius:14px;border:1px solid var(--line);background:var(--bg);color:var(--ink);font:600 16px Figtree,sans-serif;text-align:left;cursor:pointer}
.qz-a span:first-child{flex:1}.qz-a small{font-size:12px;font-weight:700}
.qz-a.ok{border:2px solid #3fae7a;background:color-mix(in srgb,#3fae7a 18%,var(--bg))}
.qz-a.ko{border:2px solid #f08a3c;background:color-mix(in srgb,#f08a3c 18%,var(--bg))}
.qz-fb{margin:10px 0 0;font-weight:700}.qz-fb.ok{color:#3fae7a}.qz-fb.ko{color:#f08a3c}
.qz-row{display:flex;gap:8px;margin-top:12px}
.qz-btn{flex:1;min-height:50px;border-radius:14px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:600 16px Figtree,sans-serif;cursor:pointer}
.qz-btn.main{background:var(--amber);border-color:var(--amber);color:#1b1200}
.qz-btn:disabled{opacity:.45;cursor:default}
.qz-sheet h2{font-size:24px;margin:0 0 4px;font-weight:800}
.qz-sheet h3{font-size:14px;color:var(--mute);font-weight:600;margin:18px 0 6px}
.qz-seg{display:flex;flex-wrap:wrap;gap:6px}
.qz-seg button{min-height:42px;padding:0 14px;border-radius:12px;border:1px solid var(--line);background:var(--panel);color:var(--ink);font:600 15px Figtree,sans-serif;cursor:pointer}
.qz-seg button[aria-pressed=true]{background:var(--amber);border-color:var(--amber);color:#1b1200}
.qz-note{color:var(--mute);font-size:14px;margin:12px 0 0}
.qz-big{font-size:56px;font-weight:800;line-height:1;margin:10px 0 2px}
.qz-err{list-style:none;padding:0;margin:0}.qz-err li{padding:9px 0;border-bottom:1px solid var(--line)}
.qz-err b{color:var(--name)}.qz-err span{display:block;font-size:13px;color:var(--mute)}
.qz-x:focus-visible,.qz-a:focus-visible,.qz-btn:focus-visible,.qz-seg button:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
`;document.head.append(css);

// ---------- État
const S=Object.assign({sys:'mus',plan:'',reg:'',mode:'nom',n:10},load().cfg||{});
let Q=null; // série en cours : {items:[{t,mode,choices}],k,score,ans,wrong,errors}
let top,bot,sheet;
const el=(cls,html)=>{const e=document.createElement('div');e.className=cls;if(html!=null)e.innerHTML=html;document.body.append(e);return e;};
const D=()=>A?A.D:[];

function pool(){return D().filter(d=>d.sys===S.sys&&(!S.reg||d.reg===S.reg)&&(S.sys!=='mus'||!S.plan||d.lay===S.plan));}
function regions(){const r=new Set(D().filter(d=>d.sys===S.sys).map(d=>d.reg));return ORDER.filter(x=>r.has(x)).concat([...r].filter(x=>!ORDER.includes(x)));}

function distractors(t){
  const all=D().filter(d=>d.sys===t.sys&&d.i!==t.i&&d.n!==t.n);
  const tiers=[all.filter(d=>d.sub&&d.sub===t.sub),all.filter(d=>d.reg===t.reg),all];
  const out=[],seen=new Set([t.n]);
  for(const tier of tiers){for(const d of shuffle(tier.slice())){if(out.length>=3)break;if(!seen.has(d.n)){seen.add(d.n);out.push(d);}}}
  return out;}

// ---------- Rendu 3D pendant le quiz (crochets branchés quand le modèle est prêt)
function hook(){if(!window.AA||!AA.H)return;A=AA;
A.H.look=d=>{
  if(!Q||!Q.items[Q.k])return;
  const t=Q.items[Q.k].t,showT=Q.items[Q.k].mode==='nom'||Q.ans!=null;
  if(d.i===t.i&&showT)return{c:AMBER,o:1,v:true};
  if(Q.wrong!=null&&d.i===Q.wrong)return{c:WRONG,o:1,v:true};
  if(d.sys==='mus'){if(t.sys!=='mus')return{v:false};return d.lay===t.lay?{c:COL[d.lay],o:1,v:true}:{v:false};}
  if(d.sys==='os')return t.sys==='os'?{c:BONE,o:1,v:true}:{c:BONE,o:t.sys==='mus'?.16:.4,v:true};
  return t.sys==='art'?{c:ART,o:1,v:true}:{v:false};};
A.H.pick=ray=>{
  if(!Q)return false;const it=Q.items[Q.k];if(!it||it.mode!=='loc'||Q.ans!=null)return true;
  const t=it.t;
  const ok=m=>{const d=D()[m.userData.i];return d.sys===t.sys&&(t.sys!=='mus'||d.lay===t.lay);};
  const hit=ray.intersectObjects(A.meshes.filter(m=>m.visible&&ok(m)))[0];
  if(!hit)return true;
  const i=hit.object.userData.i;answer(i===t.i,i);return true;};
A.openQuiz=open;}
if(window.AA&&AA.H)hook();else addEventListener('aa:ready',hook);

// ---------- Écrans
function open(){
  if(!A||!D().length){b.textContent='Chargement…';setTimeout(()=>b.textContent='Quiz',1500);return;}
  document.body.classList.add('qz-on');A.select(null,false,'');setup();}
function close(){
  Q=null;[top,bot,sheet].forEach(e=>e&&e.remove());top=bot=sheet=null;
  document.body.classList.remove('qz-on');A.paint();A.home();}

function seg(name,opts,cur){return`<div class="qz-seg" role="group" aria-label="${esc(name)}">${opts.map(([v,t])=>`<button data-v="${esc(v)}" aria-pressed="${v===cur}">${esc(t)}</button>`).join('')}</div>`;}
function setup(){
  [top,bot].forEach(e=>e&&e.remove());top=bot=null;
  if(!sheet)sheet=el('qz-sheet');
  if(!regions().includes(S.reg))S.reg='';
  const n=pool().length,best=(load().best||{})[key()];
  sheet.innerHTML=`<div class="qz-wrap">
   <div style="display:flex;justify-content:space-between;align-items:center"><h2>Quiz</h2><button class="qz-x" data-act="quit" aria-label="Quitter le quiz">✕</button></div>
   <p class="qz-note" style="margin-top:0">Questions sur le modèle 3D, noms actuels seulement.</p>
   <h3>Système</h3>${seg('Système',[['mus','Muscles'],['os','Os'],['art','Articulations']],S.sys)}
   ${S.sys==='mus'?`<h3>Plan</h3>${seg('Plan',[['','Tous'],['S','Superficiels'],['P','Profonds']],S.plan)}`:''}
   <h3>Région</h3>${seg('Région',[['','Tout le corps']].concat(regions().map(r=>[r,r])),S.reg)}
   <h3>Type de question</h3>${seg('Type',[['nom','Nommer'],['loc','Localiser'],['mix','Les deux']],S.mode)}
   <p class="qz-note">${S.mode==='nom'?'Une structure est surlignée : choisissez son nom.':S.mode==='loc'?'Un nom est donné : touchez la structure sur le modèle.':'Alternance des deux.'}</p>
   <h3>Nombre de questions</h3>${seg('Nombre',[['10','10'],['20','20'],['all','Toutes ('+n+')']],String(S.n))}
   <p class="qz-note">${n<4?'Pas assez de structures dans cette sélection (il en faut au moins 4).':n+' structures dans cette sélection.'+(best!=null?' Meilleur score : '+best+' %.':'')}</p>
   <div class="qz-row"><button class="qz-btn main" data-act="go" ${n<4?'disabled':''}>Commencer</button></div></div>`;
  const groups=sheet.querySelectorAll('.qz-seg'),keys=['sys'].concat(S.sys==='mus'?['plan']:[]).concat(['reg','mode','n']);
  groups.forEach((g,gi)=>g.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const k=keys[gi];
    S[k]=k==='n'&&b.dataset.v!=='all'?+b.dataset.v:b.dataset.v;if(k==='sys'){S.plan='';S.reg='';}saveCfg();setup();}));
  sheet.querySelector('[data-act=quit]').onclick=close;
  sheet.querySelector('[data-act=go]').onclick=()=>start(pool());}
function key(){return[S.sys,S.plan,S.reg,S.mode].join('|');}
function saveCfg(){const o=load();o.cfg={sys:S.sys,plan:S.plan,reg:S.reg,mode:S.mode,n:S.n};store(o);}

function start(list,retry){
  const ts=shuffle(list.slice()).slice(0,S.n==='all'?list.length:S.n);
  Q={items:ts.map((t,k)=>{const mode=S.mode==='mix'?(k%2?'loc':'nom'):S.mode;return{t,mode,choices:mode==='nom'?shuffle([t].concat(distractors(t))):null};}),
     k:0,score:0,ans:null,wrong:null,errors:[],retry:!!retry};
  if(sheet){sheet.remove();sheet=null;}
  top=el('qz-top');bot=el('qz-bot');ask();}

function ask(){
  const it=Q.items[Q.k],t=it.t,tot=Q.items.length;Q.ans=null;Q.wrong=null;
  top.innerHTML=`<button class="qz-x" aria-label="Quitter le quiz">✕</button>
   <div class="qz-meta">${esc(SYS[S.sys])}${S.reg?' · '+esc(S.reg):''} · question ${Q.k+1} sur ${tot}<div class="qz-bar"><i style="width:${Q.k/tot*100}%"></i></div></div>
   <div class="qz-score">Score<b>${Q.score} / ${Q.k}</b></div>`;
  const qx=top.querySelector('button');qx.onclick=()=>{if(Q.k===0&&Q.ans==null||qx.dataset.sure)close();else{qx.dataset.sure=1;qx.textContent='Sûr ?';qx.style.width='auto';qx.style.padding='0 10px';setTimeout(()=>{if(qx.isConnected){delete qx.dataset.sure;qx.textContent='✕';qx.style.cssText='';}},2500);}};
  const lay=t.lay?(t.lay==='S'?' (superficiel)':' (profond)'):'';
  if(it.mode==='nom'){
    bot.innerHTML=`<p class="qz-q">${t.sys==='art'?'Quelle est l’articulation surlignée ?':t.sys==='os'?'Quel est l’os surligné ?':'Quel est le muscle surligné ?'}</p>
     <div class="qz-ans">${it.choices.map((d,j)=>`<button class="qz-a" data-j="${j}"><span>${esc(d.n)}</span><small></small></button>`).join('')}</div><div class="qz-next"></div>`;
    bot.querySelectorAll('.qz-a').forEach(b=>b.onclick=()=>{if(Q.ans!=null)return;const d=it.choices[+b.dataset.j];answer(d.i===t.i,d.i,b);});
    A.frame([t.i],true);
  }else{
    bot.innerHTML=`<p class="qz-q">Touchez ${t.sys==='art'?'l’articulation':t.sys==='os'?'l’os':'le muscle'} : <em>${esc(t.n)}</em></p>
     <p class="qz-sub">${esc(t.reg)}${lay} · un doigt pour tourner, deux pour zoomer</p>
     <div class="qz-row"><button class="qz-btn" data-act="skip">Je ne sais pas</button></div><div class="qz-next"></div>`;
    bot.querySelector('[data-act=skip]').onclick=()=>answer(false,null);
    A.frame(D().filter(d=>d.sys===t.sys&&d.reg===t.reg&&(t.sys!=='mus'||d.lay===t.lay)).map(d=>d.i),false);
  }
  A.paint();}

function answer(ok,i,btn){
  const it=Q.items[Q.k],t=it.t;Q.ans=i;if(ok)Q.score++;else{Q.wrong=i!=null&&i!==t.i?i:null;Q.errors.push({t,mode:it.mode,got:i!=null?D()[i].n:null});}
  if(it.mode==='nom'){bot.querySelectorAll('.qz-a').forEach(b=>{const d=it.choices[+b.dataset.j];b.disabled=true;
    if(d.i===t.i){b.classList.add('ok');b.querySelector('small').textContent='Bonne réponse';}
    else if(b===btn){b.classList.add('ko');b.querySelector('small').textContent='Votre choix';}});}
  else{const s=bot.querySelector('[data-act=skip]');if(s)s.closest('.qz-row').remove();
    if(!ok)A.frame([t.i],true);}
  const last=Q.k+1>=Q.items.length;
  bot.querySelector('.qz-next').innerHTML=`${it.mode==='loc'?`<p class="qz-fb ${ok?'ok':'ko'}">${ok?'Exact !':(i!=null?'Non, vous avez touché : '+esc(D()[i].n)+'. ':'')+'La bonne structure est surlignée en ambre.'}</p>`:''}
   <div class="qz-row"><button class="qz-btn main">${last?'Voir le résultat':'Question suivante'}</button></div>`;
  const nx=bot.querySelector('.qz-next .qz-btn');nx.onclick=()=>{if(last)end();else{Q.k++;ask();}};nx.focus({preventScroll:true});
  top.querySelector('.qz-score b').textContent=Q.score+' / '+(Q.k+1);
  top.querySelector('.qz-bar i').style.width=(Q.k+1)/Q.items.length*100+'%';
  A.paint();}

function end(){
  const tot=Q.items.length,pc=Math.round(Q.score/tot*100),o=load();o.best=o.best||{};
  let rec=false;if(!Q.retry&&(o.best[key()]==null||pc>o.best[key()])){o.best[key()]=pc;rec=true;}store(o);
  const errs=Q.errors;top.remove();bot.remove();top=bot=null;
  sheet=el('qz-sheet');
  sheet.innerHTML=`<div class="qz-wrap"><h2>Résultat</h2>
   <div class="qz-big">${Q.score} / ${tot}</div><p class="qz-note" style="margin-top:4px">${pc} %${rec?' · nouveau record':''}</p>
   ${errs.length?`<h3>À revoir (${errs.length})</h3><ul class="qz-err">${errs.map(e=>`<li><b>${esc(e.t.n)}</b><span>${esc(e.t.reg)}${e.t.lay?(e.t.lay==='S'?' · superficiel':' · profond'):''}${e.got?' · vous avez répondu : '+esc(e.got):' · pas de réponse'}</span></li>`).join('')}</ul>`:'<p class="qz-note">Aucune erreur, bravo !</p>'}
   <div class="qz-row">${errs.length?'<button class="qz-btn main" data-act="err">Refaire les erreurs</button>':''}<button class="qz-btn${errs.length?'':' main'}" data-act="again">Nouvelle série</button></div>
   <div class="qz-row"><button class="qz-btn" data-act="quit">Retour à l’atlas</button></div></div>`;
  const ts=errs.map(e=>e.t);Q=null;A.paint();
  const b=sheet.querySelector('[data-act=err]');if(b)b.onclick=()=>{const n=S.n;S.n='all';start([...new Set(ts)],true);S.n=n;};
  sheet.querySelector('[data-act=again]').onclick=setup;
  sheet.querySelector('[data-act=quit]').onclick=close;}

// ---------- Bouton d'entrée (ajouté dans la barre d'outils de la visionneuse)
const tools=document.querySelector('.tools');
const b=document.createElement('button');b.className='btn';b.id='bQuiz';b.textContent='Quiz';b.onclick=open;
if(tools)tools.prepend(b);else{b.style.cssText='position:fixed;right:12px;bottom:110px;z-index:4';document.body.append(b);}
})();
