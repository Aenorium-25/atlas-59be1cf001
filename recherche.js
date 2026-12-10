/* Anne'atomie : écran Recherche (module autonome).
   Dépend seulement de window.AA, exposé par index.html une fois le modèle chargé :
     AA.D        tableau des structures {i, n, sys:'mus'|'os'|'art', reg, sub, lay:'S'|'P'|undefined}
     AA.show(i)  rend la structure visible (calque + plan), la surligne et zoome dessus
   Si AA.show n'existe pas, on retombe sur AA.setSys / AA.setPlan / AA.select. */
(() => {
'use strict';
const SYS = {mus: 'Muscles', os: 'Squelette', art: 'Articulations'};
const FILTRES = [['', 'Tous'], ['mus', 'Muscles'], ['os', 'Os'], ['art', 'Articulations']];
const LAY = {S: 'Superficiel', P: 'Profond'};
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// Normalisation : sans accents, minuscules, ligatures dépliées, ponctuation (- ' ’ .) supprimée.
// On garde une table position normalisée -> position d'origine pour surligner la partie trouvée.
function fold(s) {
  let out = '', map = [];
  for (let k = 0; k < s.length; k++) {
    let c = s[k].normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (c === 'œ') c = 'oe'; else if (c === 'æ') c = 'ae';
    if (/[\s\-'’.,()]/.test(c)) { if (/\s/.test(c) && out && out[out.length - 1] !== ' ') { out += ' '; map.push(k); } continue; }
    for (const ch of c) { out += ch; map.push(k); }
  }
  return {t: out.trim(), map};
}
const key = s => fold(s).t.replace(/ /g, '');          // forme compacte : « sterno cleido » = « sternocléido »

function lev(a, b, max) {                              // distance d'édition bornée (fautes de frappe)
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({length: b.length + 1}, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]; let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

// Groupes fonctionnels courants (noms actuels) : taper le groupe trouve ses muscles.
const GROUPES = {
  'quadriceps': ['Droit fémoral', 'Vaste latéral', 'Vaste médial', 'Vaste intermédiaire'],
  'ischio-jambiers': ['Biceps fémoral', 'Semi-tendineux', 'Semi-membraneux'],
  'triceps sural': ['Gastrocnémien', 'Soléaire'],
  'coiffe des rotateurs': ['Supra-épineux', 'Infra-épineux', 'Petit rond', 'Subscapulaire'],
  'abdominaux': ["Droit de l'abdomen", "Oblique externe de l'abdomen", "Oblique interne de l'abdomen", "Transverse de l'abdomen"]
};
function groupe(raw) {                                  // noms (forme compacte) des membres des groupes visés
  const out = new Map(), rk = raw.replace(/ /g, '');
  if (rk.length < 4) return out;
  for (const [g, ms] of Object.entries(GROUPES)) if (key(g).startsWith(rk) || rk.startsWith(key(g))) ms.forEach(m => out.set(key(m), g));
  return out;
}

// ---------- Interface
const css = `
#rch{position:fixed;inset:0;z-index:20;display:flex;flex-direction:column;background:var(--bg,#0f1418);color:var(--ink,#eef2f4);font-family:Figtree,system-ui,sans-serif}
#rch[hidden]{display:none}
#rch .rh{display:flex;align-items:center;gap:10px;padding:calc(env(safe-area-inset-top) + 12px) 16px 10px}
#rch label{flex:1;display:flex;align-items:center;gap:8px;background:var(--panel,#182027);border:1px solid var(--line,#2a343d);border-radius:12px;padding:0 12px;min-height:46px}
#rch input{flex:1;border:0;background:transparent;color:inherit;font:16px Figtree,system-ui,sans-serif;outline:none;min-height:44px}
#rch input::-webkit-search-cancel-button{display:none}
#rch .x{border:0;background:none;color:var(--mute,#93a1ac);font-size:20px;min-width:32px;min-height:44px;cursor:pointer}
#rch .cancel{border:0;background:none;color:var(--name,#5fd3a8);font:600 16px Figtree,sans-serif;min-height:44px;padding:0 4px;cursor:pointer}
#rch .chips{display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;padding:0 16px 10px}
#rch .chips::-webkit-scrollbar{display:none}
#rch .chips button{flex:none;min-height:36px;padding:0 12px;border-radius:18px;border:1px solid var(--line,#2a343d);background:var(--panel,#182027);color:inherit;font:600 14px Figtree,sans-serif;cursor:pointer}
#rch .chips button[aria-pressed=true]{background:var(--amber,#f5a623);border-color:var(--amber,#f5a623);color:#1b1200}
#rch .chips small{font-weight:400;opacity:.75;margin-left:4px}
#rch .count{padding:2px 20px 8px;font-size:13px;color:var(--mute,#93a1ac)}
#rch .res{flex:1;min-height:0;overflow-y:auto;padding:0 16px calc(env(safe-area-inset-bottom) + 20px)}
#rch .res ul{list-style:none;margin:0;padding:0;background:var(--panel,#182027);border:1px solid var(--line,#2a343d);border-radius:16px;overflow:hidden}
#rch .res li+li{border-top:1px solid var(--line,#2a343d)}
#rch .hit{display:flex;align-items:center;gap:10px;width:100%;text-align:left;border:0;background:none;color:inherit;padding:10px 14px;min-height:56px;cursor:pointer;font:inherit}
#rch .hit:focus-visible,#rch .chips button:focus-visible,#rch .cancel:focus-visible{outline:2px solid var(--amber,#f5a623);outline-offset:-2px}
#rch .hit[aria-selected=true]{background:color-mix(in srgb,var(--amber,#f5a623) 16%,transparent)}
#rch .dot{flex:none;width:10px;height:10px;border-radius:50%}
#rch .txt{flex:1}
#rch .nm{display:block;font-size:16px;font-weight:600;color:var(--name,#5fd3a8)}
#rch .nm mark{background:color-mix(in srgb,var(--amber,#f5a623) 35%,transparent);color:inherit;border-radius:3px}
#rch .pt{display:block;font-size:12.5px;color:var(--mute,#93a1ac);margin-top:2px;line-height:1.35}
#rch .tg{font-size:12px;font-weight:700;border-radius:20px;padding:1px 8px;color:#fff;white-space:nowrap}
#rch .tg.S{background:var(--sup,#d0675c)}#rch .tg.P{background:var(--deep,#8a5aa0)}
#rch .msg{color:var(--mute,#93a1ac);font-size:14px;line-height:1.45;margin:14px 4px 0}
#rch .msg b{color:var(--ink,#eef2f4)}
#rch-open{display:inline-flex;align-items:center;justify-content:center}
`;
const st = document.createElement('style'); st.textContent = css; document.head.append(st);

const box = document.createElement('section');
box.id = 'rch'; box.hidden = true; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Recherche');
box.innerHTML = `
<div class="rh">
  <label><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true" style="opacity:.6"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>
  <input id="rch-q" type="search" placeholder="Muscle, os, articulation…" aria-label="Rechercher une structure" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" aria-controls="rch-list">
  <button class="x" type="button" aria-label="Effacer" hidden>×</button></label>
  <button class="cancel" type="button">Annuler</button>
</div>
<div class="chips" role="group" aria-label="Filtrer par calque"></div>
<div class="count" aria-live="polite"></div>
<div class="res"><ul id="rch-list" role="listbox" aria-label="Résultats"></ul><p class="msg"></p></div>`;
document.body.append(box);
const q = box.querySelector('#rch-q'), ul = box.querySelector('#rch-list'), count = box.querySelector('.count'),
      msg = box.querySelector('.msg'), chips = box.querySelector('.chips'), clear = box.querySelector('.x');

// Bouton d'ouverture : dans la barre d'outils de la visionneuse si elle existe, sinon flottant.
const open = document.createElement('button');
open.id = 'rch-open'; open.className = 'btn'; open.type = 'button'; open.setAttribute('aria-label', 'Rechercher');
open.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/></svg>';
const tools = document.querySelector('#view .tools');
if (tools) tools.prepend(open);
else { open.style.cssText = 'position:fixed;right:12px;top:calc(env(safe-area-inset-top) + 76px);z-index:6'; document.body.append(open); }

let filtre = '', items = [], cur = 0, lastFocus = null;
try { const s = JSON.parse(sessionStorage.getItem('aa-recherche') || '{}'); filtre = s.f || ''; q.value = s.q || ''; } catch (e) {}
const persist = () => { try { sessionStorage.setItem('aa-recherche', JSON.stringify({f: filtre, q: q.value})); } catch (e) {} };

// Index construit à partir des structures du modèle (les noms viennent du modèle : un renommage s'y propage seul).
let IDX = null;
function index() {
  const D = (window.AA && window.AA.D) || [];
  if (IDX && IDX.n === D.length) return IDX;
  IDX = {n: D.length, rows: D.map(d => {
    const f = fold(d.n);
    return {d, f, k: key(d.n), words: f.t.split(' '),
      path: [SYS[d.sys] || '', d.reg, d.sub && d.sub !== d.reg ? d.sub : ''].filter(Boolean).join(' › '),
      ctx: fold([d.reg, d.sub].filter(Boolean).join(' ')).t};
  })};
  return IDX;
}

function score(r, toks) {
  // Chaque mot tapé doit se retrouver dans le nom (ou, à défaut, dans la région) ; l'ordre est libre.
  let s = 0; const hl = [];
  for (const t of toks) {
    const tk = t.replace(/ /g, '');
    let p = r.f.t.indexOf(t);
    if (p >= 0) { s += p === 0 ? 100 : (r.f.t[p - 1] === ' ' ? 60 : 30); hl.push([p, t.length]); continue; }
    if (r.k.includes(tk)) { s += r.k.startsWith(tk) ? 80 : 25; continue; }
    if (r.ctx.includes(t)) { s += 5; continue; }
    return null;
  }
  return {s: s - r.f.t.length * .2, hl};
}
function fuzzy(r, toks) {
  // Tolérance aux fautes : chaque mot tapé ressemble à un mot du nom (1 faute dès 4 lettres, 2 dès 8).
  let s = 0;
  for (const t of toks) {
    const max = t.length >= 8 ? 2 : t.length >= 4 ? 1 : 0; if (!max) return null;
    let best = 9;
    for (const w of r.words) { best = Math.min(best, lev(t, w, max), w.length > t.length ? lev(t, w.slice(0, t.length), max) : 9); if (!best) break; }
    if (best > max) return null; s -= best;
  }
  return {s: s * 10 - r.f.t.length * .2, hl: []};
}
function mark(r, hl) {
  if (!hl.length) return esc(r.d.n);
  const on = new Array(r.d.n.length).fill(false);
  for (const [p, l] of hl) for (let k = p; k < p + l; k++) if (r.f.map[k] != null) on[r.f.map[k]] = true;
  let out = '', inside = false;
  for (let k = 0; k < r.d.n.length; k++) {
    if (on[k] !== inside) { out += on[k] ? '<mark>' : '</mark>'; inside = on[k]; }
    out += esc(r.d.n[k]);
  }
  return out + (inside ? '</mark>' : '');
}
const COLOR = d => d.sys === 'os' ? '#d8d0bb' : d.sys === 'art' ? '#4f8fd6' : d.lay === 'P' ? 'var(--deep,#8a5aa0)' : 'var(--sup,#d0675c)';

function run() {
  const I = index(), raw = fold(q.value).t, toks = raw ? raw.split(' ').filter(Boolean) : [];
  clear.hidden = !q.value; persist();
  const per = {'': 0, mus: 0, os: 0, art: 0};
  let found = [], approx = false;
  if (toks.length) {
    const G = groupe(raw);
    for (const r of I.rows) {
      let m = score(r, toks);
      if (!m && G.has(r.k)) m = {s: 70, hl: [], g: G.get(r.k)};
      if (m) found.push({r, ...m});
    }
    if (!found.length) { approx = true; for (const r of I.rows) { const m = fuzzy(r, toks); if (m) found.push({r, ...m}); } }
    found.sort((a, b) => b.s - a.s || a.r.d.n.localeCompare(b.r.d.n, 'fr'));
  } else {
    found = I.rows.map(r => ({r, s: 0, hl: []})).sort((a, b) => a.r.d.n.localeCompare(b.r.d.n, 'fr'));
  }
  for (const x of found) { per[''] ++; per[x.r.d.sys]++; }
  items = found.filter(x => !filtre || x.r.d.sys === filtre);
  chips.innerHTML = FILTRES.map(([v, l]) => `<button type="button" data-f="${v}" aria-pressed="${v === filtre}">${l}<small>${per[v]}</small></button>`).join('');
  cur = 0;
  ul.innerHTML = items.slice(0, 200).map((x, k) => `<li><button type="button" class="hit" role="option" id="rch-o${k}" data-i="${x.r.d.i}" aria-selected="${k === cur}">
    <span class="dot" style="background:${COLOR(x.r.d)}"></span>
    <span class="txt"><span class="nm">${mark(x.r, x.hl)}</span><span class="pt">${esc(x.r.path)}${x.g ? ' · groupe ' + esc(x.g) : ''}</span></span>
    ${x.r.d.lay ? `<span class="tg ${x.r.d.lay}">${LAY[x.r.d.lay]}</span>` : ''}</button></li>`).join('');
  ul.hidden = !items.length;
  const n = items.length;
  if (!I.rows.length) { count.textContent = ''; msg.innerHTML = 'Le modèle 3D est encore en chargement…'; return; }
  count.textContent = !toks.length ? `${n} structure${n > 1 ? 's' : ''}` : n ? `${n} résultat${n > 1 ? 's' : ''}${approx ? ' approchés' : ''}` : 'Aucun résultat';
  msg.innerHTML = toks.length && !n
    ? (found.length ? `Rien dans ce calque : essayez <b>Tous</b>.` : 'Aucune structure ne correspond. Vérifiez l’orthographe ou tapez le début du nom.')
    : approx ? 'Pas de correspondance exacte : voici les noms les plus proches.'
    : 'La recherche ignore les accents, les tirets et l’ordre des mots. Toucher un résultat l’affiche en ambre sur le modèle.';
}

function show(i) {
  const A = window.AA; if (!A) return;
  if (typeof A.show === 'function') A.show(i);
  else {
    const d = A.D[i];
    if (A.setSys) A.setSys(d.sys);
    if (d.sys === 'mus' && A.setPlan && A.state && A.state().plan && A.state().plan !== d.lay) A.setPlan('');
    A.select(i, true, '');
  }
}
function openUI() {
  lastFocus = document.activeElement; box.hidden = false; run();
  q.focus(); q.select();
}
function closeUI() { box.hidden = true; (lastFocus && lastFocus.focus ? lastFocus : open).focus(); }
function pick(i) { closeUI(); show(i); }
function move(dk) {
  if (!items.length) return;
  cur = Math.max(0, Math.min(Math.min(items.length, 200) - 1, cur + dk));
  ul.querySelectorAll('.hit').forEach((b, k) => b.setAttribute('aria-selected', String(k === cur)));
  const el = ul.querySelector('#rch-o' + cur); if (el) el.scrollIntoView({block: 'nearest'});
}

open.addEventListener('click', openUI);
box.querySelector('.cancel').addEventListener('click', closeUI);
clear.addEventListener('click', () => { q.value = ''; run(); q.focus(); });
q.addEventListener('input', run);
q.addEventListener('keydown', e => {
  if (e.key === 'ArrowDown') { e.preventDefault(); move(1); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); move(-1); }
  else if (e.key === 'Enter' && items[cur]) { e.preventDefault(); pick(items[cur].r.d.i); }
});
box.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); closeUI(); } });
chips.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { filtre = b.dataset.f; run(); } });
ul.addEventListener('click', e => { const b = e.target.closest('.hit'); if (b) pick(+b.dataset.i); });
addEventListener('aa:ready', () => { IDX = null; if (!box.hidden) run(); });

// Accès pour les autres écrans (ex. un onglet « Recherche ») et pour les tests.
window.AARecherche = {open: openUI, close: closeUI, search: (t, f) => { q.value = t; filtre = f || ''; run(); return items.map(x => x.r.d.n); }};
})();
