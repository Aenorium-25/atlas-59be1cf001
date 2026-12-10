/* ===== Module Calques =====
   Calques : musS (muscles superficiels), musP (muscles profonds), os, art. 0 opaque, 1 transparent, 2 masqué.
   API : Calques.k(d) -> calque d'une structure ; Calques.mode(k), Calques.shown(k), Calques.set(k,m)
         ('mus' = les deux calques de muscles) ; Calques.alpha() (opacité des calques transparents) ;
         Calques.onChange(fn), Calques.open(bool).
   Dissection : chaque muscle a une couche de 1 (surface) à 4 (contre l'os). Le réglage Profondeur n
         n'affiche que les muscles de couche >= n (les os et articulations restent).
   Outils sur la structure touchée : Masquer, Isoler (seule visible), Focus (les autres à S.fa %, appui long),
         Tout réafficher. Le cœur appelle Calques.vis(d) (visible ?), Calques.op(d) (opacité),
         Calques.solid(d) (bloque le toucher ?), Calques.selected(i), Calques.hide(i), Calques.reveal(d). */
window.Calques=(()=>{
  const st=document.createElement('style');st.textContent=`/* ===== Module Calques (écran Calques : opaque / transparent / masqué) ===== */
#bCq{display:flex;align-items:center;gap:8px}
#bCq .dots{display:flex;gap:4px}
#bCq .dots i{width:10px;height:10px;border-radius:50%;display:block}
#bCq .dots i.t{opacity:.45}#bCq .dots i.m{opacity:.15;outline:1px solid var(--mute);outline-offset:-1px}
#cq{position:fixed;z-index:6;background:var(--panel);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid var(--line);display:flex;flex-direction:column;transition:transform .25s ease;overflow-y:auto}
@media(min-width:760px){#cq{top:70px;left:12px;width:380px;max-height:calc(100% - 190px);border-radius:16px}#cq:not(.open){transform:translateX(-420px)}}
@media(max-width:759px){#cq{left:0;right:0;bottom:0;max-height:75%;border-radius:18px 18px 0 0;padding-bottom:env(safe-area-inset-bottom)}#cq:not(.open){transform:translateY(105%)}}
@media(prefers-reduced-motion:reduce){#cq{transition:none}}
#cq:not(.open){visibility:hidden;transition:transform .25s ease,visibility 0s .25s}
.cq-h{display:flex;align-items:center;justify-content:space-between;padding:12px 14px 4px}
.cq-h h2{font-size:22px;font-weight:800;margin:0}
.cq-p{margin:0 14px 10px;font-size:14px;color:var(--mute)}
.cq-pre{display:flex;flex-wrap:wrap;gap:8px;padding:0 14px 12px}
.cq-pre button{min-height:38px;padding:0 12px;border-radius:19px;border:1px solid var(--line);background:none;color:var(--ink);font:600 13px Figtree,sans-serif;cursor:pointer}
.cq-box{margin:0 14px 12px;background:color-mix(in srgb,var(--line) 45%,transparent);border-radius:14px}
.cq-tr{padding:12px 14px}
.cq-tr label{display:flex;justify-content:space-between;font-size:14px;font-weight:600}
.cq-tr output{color:var(--mute);font-weight:400}
.cq-tr input{width:100%;margin-top:10px;accent-color:var(--amber);min-height:30px}
.cq-row{display:flex;align-items:center;gap:10px;padding:8px 10px 8px 14px;border-bottom:1px solid var(--line)}
.cq-row:last-child{border-bottom:0}
.cq-row>i{width:11px;height:11px;border-radius:50%;flex:none}
.cq-row>span{flex:1;font-size:15px;font-weight:600;line-height:1.2}
.cq-row .seg{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));width:min(216px,56vw);flex:none}
.cq-row .seg button{padding:0 4px;font-size:13px;min-height:40px}
.cq-row .seg button[aria-pressed=true]{background:var(--amber);color:#1b1205}
#cq button:focus-visible,#cq input:focus-visible{outline:2px solid var(--amber);outline-offset:2px}

#plan{display:flex;align-items:center}
#plan .lbl{font:600 12px Figtree,sans-serif;color:var(--mute);padding:0 6px 0 8px}
#plan button{min-width:38px}
#cqAct{position:absolute;left:12px;right:12px;bottom:34px;display:flex;gap:6px;flex-wrap:wrap;justify-content:center;z-index:1;pointer-events:none}
#cqAct button{pointer-events:auto}
#cqAct[hidden]{display:none}
#cqAct button{border:1px solid var(--line);background:var(--panel);color:var(--ink);font:600 14px Figtree,sans-serif;min-height:44px;padding:0 14px;border-radius:22px;cursor:pointer;box-shadow:0 2px 8px #0004}
#cqAct button[aria-pressed=true]{background:var(--amber);border-color:var(--amber);color:#1b1205}
#cqAct button:focus-visible,#plan button:focus-visible{outline:2px solid var(--amber);outline-offset:2px}
#cqToast{position:absolute;left:12px;top:60px;white-space:nowrap;max-width:calc(100% - 90px);overflow:hidden;text-overflow:ellipsis;background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:8px 14px;font-size:14px;pointer-events:none;opacity:0;transition:opacity .2s}
#cqToast.on{opacity:1}
body.qz-on #cqAct,body.qz-on #cqToast{display:none}
`;document.head.append(st);
  const KEY='anneatomie.calques',DEF={v:{musS:0,musP:0,os:2,art:1},a:30,fa:6,cut:1};
  const L=[['musS','Muscles superficiels','var(--sup)'],['musP','Muscles profonds','var(--deep)'],['os','Os','#d9cfb4'],['art','Articulations','#4f8fd6']];
  const N=['Opaque','Transp.','Masqué'];
  let S;try{S=Object.assign({},DEF,JSON.parse(localStorage.getItem(KEY)||'{}'));if(S.v.mus!=null){S.v.musS=S.v.musP=S.v.mus;delete S.v.mus;}S.v=Object.assign({},DEF.v,S.v);}catch(e){S=JSON.parse(JSON.stringify(DEF));}
  S.cut=Math.min(4,Math.max(1,+S.cut||1));S.fa=Math.min(40,Math.max(0,S.fa==null?6:+S.fa));
  // Couches de dissection, région par région (hypothèses de Claude d'après les plans classiques de dissection, à valider).
  const DT={"1": "Platysma|Trapèze|Grand dorsal|Grand pectoral|Droit de l'abdomen|Pyramidal de l'abdomen|Oblique externe de l'abdomen|Sphincter externe de l'anus|Deltoïde|Biceps brachial|Triceps brachial|Rond pronateur|Fléchisseur radial du carpe|Long palmaire|Fléchisseur ulnaire du carpe|Brachio-radial|Long extenseur radial du carpe|Court extenseur radial du carpe|Extenseur des doigts|Extenseur du petit doigt|Extenseur ulnaire du carpe|Anconé|Court abducteur du pouce|Court fléchisseur du pouce|Abducteur du petit doigt|Court fléchisseur du petit doigt|Grand glutéal|Tenseur du fascia lata|Sartorius|Droit fémoral|Vaste latéral|Vaste médial|Gracile|Pectiné|Long adducteur|Biceps fémoral|Semi-tendineux|Tibial antérieur|Long extenseur des orteils|Long fibulaire|Gastrocnémien|Court extenseur des orteils|Court extenseur de l'hallux|Abducteur de l'hallux|Court fléchisseur des orteils|Abducteur du petit orteil", "2": "Sterno-cléido-mastoïdien|Sterno-hyoïdien|Omo-hyoïdien|Élévateur de la scapula|Grand rhomboïde|Petit rhomboïde|Dentelé postérieur supérieur|Dentelé postérieur inférieur|Petit pectoral|Subclavier|Dentelé antérieur|Oblique interne de l'abdomen|Élévateur de l'anus|Coccygien|Grand rond|Supra-épineux|Infra-épineux|Petit rond|Brachial|Coraco-brachial|Fléchisseur superficiel des doigts|Long abducteur du pouce|Court extenseur du pouce|Long extenseur du pouce|Extenseur de l'index|Opposant du pouce|Opposant du petit doigt|Lombricaux de la main|Moyen glutéal|Vaste intermédiaire|Court adducteur|Semi-membraneux|Long extenseur de l'hallux|Troisième fibulaire|Court fibulaire|Soléaire|Plantaire|Carré plantaire|Lombricaux du pied", "3": "Sterno-thyroïdien|Thyro-hyoïdien|Scalène ventral|Scalène moyen|Scalène dorsal|Splénius de la tête|Splénius du cou|Ilio-costal des lombes|Ilio-costal du thorax|Ilio-costal du cou|Longissimus du thorax|Longissimus du cou|Longissimus de la tête|Épineux du thorax|Épineux du cou|Épineux de la tête|Intercostaux externes|Élévateurs des côtes|Transverse de l'abdomen|Subscapulaire|Fléchisseur profond des doigts|Long fléchisseur du pouce|Supinateur|Adducteur du pouce|Ilio-psoas|Petit glutéal|Piriforme|Jumeau supérieur|Jumeau inférieur|Obturateur interne|Carré fémoral|Grand adducteur|Poplité|Long fléchisseur des orteils|Long fléchisseur de l'hallux|Court fléchisseur de l'hallux|Adducteur de l'hallux|Court fléchisseur du petit orteil|Opposant du petit orteil", "4": "Long du cou|Long de la tête|Droit antérieur de la tête|Droit latéral de la tête|Semi-épineux du thorax|Semi-épineux du cou|Multifide|Rotateurs|Interépineux|Intertransversaires latéraux des lombes|Droit postérieur majeur de la tête|Droit postérieur mineur de la tête|Oblique inférieur de la tête|Oblique supérieur de la tête|Intercostaux internes|Intercostaux intimes|Transverse du thorax|Diaphragme|Carré des lombes|Carré pronateur|Interosseux palmaires|Interosseux dorsaux de la main|Obturateur externe|Tibial postérieur|Interosseux plantaires|Interosseux dorsaux du pied"},DEPTH={};for(const k in DT)DT[k].split('|').forEach(n=>DEPTH[n]=+k);
  const depth=d=>DEPTH[d.n]||(d.lay==='P'?2:1);
  let hid=new Set(),iso=null,foc=null,sel=null;
  const fns=[],save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
  const fire=()=>{save();draw();fns.forEach(f=>f());};
  const mode=k=>k==='mus'?Math.min(S.v.musS,S.v.musP):S.v[k];
  const k=d=>d.sys==='mus'?(d.lay==='P'?'musP':'musS'):d.sys;
  const vis=d=>mode(k(d))!==2&&!hid.has(d.i)&&(iso==null||iso===d.i)&&!(d.sys==='mus'&&depth(d)<S.cut);
  const op=d=>foc!=null&&d.i!==foc?S.fa/100:mode(k(d))===1?S.a/100:1;
  let el,btn,dep,act,toast,tt;
  function say(t){if(!toast)return;toast.textContent=t;toast.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>toast.classList.remove('on'),1800);}
  function build(){
    btn=document.getElementById('bCq');el=document.getElementById('cq');const view=document.getElementById('view');
    el.innerHTML=`<div class="cq-h"><h2>Calques</h2><button class="btn" data-x>OK</button></div>
<p class="cq-p">Chaque calque peut être opaque, transparent (on voit à travers) ou masqué.</p>
<div class="cq-pre"><button data-def aria-describedby="cqDef">Défaut</button><span id="cqDef" class="cq-p" style="margin:0;align-self:center;font-size:12px">Remet les réglages de départ</span></div>
<div class="cq-box cq-tr"><label for="cqA"><span>Niveau de transparence</span><output id="cqO"></output></label>
<input id="cqA" type="range" min="10" max="70" step="5" aria-describedby="cqD"><div id="cqD" class="cq-p" style="margin:4px 0 0;font-size:12px">Visibilité des calques réglés sur « Transp. ».</div></div>
<div class="cq-box cq-tr"><label for="cqF"><span>Transparence du mode focus</span><output id="cqFO"></output></label>
<input id="cqF" type="range" min="0" max="40" step="2" aria-describedby="cqFD"><div id="cqFD" class="cq-p" style="margin:4px 0 0;font-size:12px">Visibilité des autres structures quand une structure est en focus (0 % : invisibles).</div></div>
<div class="cq-box">${L.map(([k,t,c])=>`<div class="cq-row"><i style="background:${c}"></i><span id="cqL${k}">${t}</span><div class="seg" role="group" aria-labelledby="cqL${k}">${N.map((n,i)=>`<button data-k="${k}" data-m="${i}">${n}</button>`).join('')}</div></div>`).join('')}</div>`;
    el.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;
      if(b.dataset.x!=null)return open(false);
      if(b.dataset.def!=null){S=JSON.parse(JSON.stringify(DEF));hid.clear();iso=foc=null;return fire();}
      if(b.dataset.k){S.v[b.dataset.k]=+b.dataset.m;fire();}});
    el.querySelector('#cqA').addEventListener('input',e=>{S.a=+e.target.value;fire();});
    el.querySelector('#cqF').addEventListener('input',e=>{S.fa=+e.target.value;fire();});
    btn.addEventListener('click',()=>open(!el.classList.contains('open')));
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&el.classList.contains('open'))open(false);});
    // Profondeur de dissection (id #plan : même place que l'ancien filtre, masqué pendant le quiz)
    dep=document.createElement('div');dep.id='plan';dep.className='seg';dep.setAttribute('role','group');dep.setAttribute('aria-label','Profondeur de dissection');
    dep.innerHTML='<span class="lbl" aria-hidden="true">Profondeur</span>'+[1,2,3,4].map(n=>`<button data-c="${n}" aria-label="${n===1?'Toutes les couches':'À partir de la couche '+n}">${n}</button>`).join('');
    dep.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;S.cut=+b.dataset.c;fire();say(S.cut===1?'Toutes les couches de muscles':'Couches 1'+(S.cut>2?' à '+(S.cut-1):'')+' retirées');});
    act=document.createElement('div');act.id='cqAct';act.hidden=true;
    act.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const a=b.dataset.a;
      if(a==='hide'&&sel!=null){hid.add(sel);if(foc===sel)foc=null;if(iso===sel)iso=null;say('Masqué. « Tout réafficher » pour le revoir.');}
      else if(a==='iso'){iso=iso===sel?null:sel;foc=null;}
      else if(a==='foc'){foc=foc===sel?null:sel;iso=null;}
      else if(a==='all'){hid.clear();iso=foc=null;}
      fire();});
    toast=document.createElement('div');toast.id='cqToast';toast.setAttribute('role','status');
    if(view){view.append(dep,act,toast);}
    draw();}
  function draw(){if(!el)return;
    el.querySelectorAll('[data-k]').forEach(b=>b.setAttribute('aria-pressed',String(S.v[b.dataset.k]===+b.dataset.m)));
    el.querySelector('#cqA').value=S.a;el.querySelector('#cqO').textContent=S.a+' %';
    el.querySelector('#cqF').value=S.fa;el.querySelector('#cqFO').textContent=S.fa+' %';
    btn.querySelector('.dots').innerHTML=L.map(([k,,c])=>`<i class="${['','t','m'][S.v[k]]}" style="background:${c}"></i>`).join('');
    btn.setAttribute('aria-label','Calques : '+L.map(([k,t])=>t+' '+N[S.v[k]].toLowerCase().replace('transp.','transparent')).join(', '));
    dep.hidden=mode('mus')===2;dep.querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.c===S.cut)));
    const any=hid.size||iso!=null||foc!=null,h=[];
    if(sel!=null){h.push('<button data-a="hide">Masquer</button>',`<button data-a="iso" aria-pressed="${iso===sel}">Isoler</button>`,`<button data-a="foc" aria-pressed="${foc===sel}">Focus</button>`);}
    if(any)h.push(`<button data-a="all">Tout réafficher${hid.size?' ('+hid.size+')':''}</button>`);
    act.innerHTML=h.join('');act.hidden=!h.length;}
  function open(o){el.classList.toggle('open',o);btn.setAttribute('aria-expanded',String(o));if(o)setTimeout(()=>el.querySelector('[aria-pressed=true]')?.focus(),50);else btn.focus();}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',build);else build();
  return{k,mode,alpha:()=>S.a/100,shown:k=>mode(k)!==2,onChange:f=>fns.push(f),open,
    set:(k,m)=>{if(k==='mus')S.v.musS=S.v.musP=m;else S.v[k]=m;fire();},
    depth,vis,op,solid:d=>op(d)===1,
    selected:i=>{sel=i;draw();},
    focus:i=>{foc=foc===i?null:i;iso=null;fire();say(foc==null?'Focus annulé':'Focus activé');},
    hide:i=>{hid.add(i);if(foc===i)foc=null;if(iso===i)iso=null;fire();say('Masqué. « Tout réafficher » pour le revoir.');},
    // rend visible une structure demandée par la recherche ou le quiz
    reveal:d=>{let ch=false;if(hid.delete(d.i))ch=true;if(iso!=null&&iso!==d.i){iso=null;ch=true;}if(foc!=null&&foc!==d.i){foc=null;ch=true;}
      if(d.sys==='mus'&&depth(d)<S.cut){S.cut=depth(d);ch=true;}if(ch)fire();}};
})();
