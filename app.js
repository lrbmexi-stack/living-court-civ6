/* ============================================================
   THE LIVING COURT
   ============================================================ */
'use strict';
const $ = (s,r=document)=>r.querySelector(s);
const $$ = (s,r=document)=>[...r.querySelectorAll(s)];
const view = $('#view');

const VICTORY = {
  Science:'#4FC8ED', Culture:'#C97CFF', Domination:'#FF5C5C',
  Religious:'#F4D9A6', Diplomatic:'#7BE0C4'
};
const LINE_LABELS = [
  ['greeting','Greeting'],['first_meet','First meeting'],['declare_war','Declares war'],
  ['denounce','Denounces you'],['make_peace','Makes peace'],['kudo','Approves'],['defeat','Defeated']
];

let DB = null, BYID = {};
const passport = new Set(JSON.parse(localStorage.getItem('lc_passport')||'[]'));

/* ---------- color helpers ---------- */
function hex2rgb(h){h=(h||'').replace('#','');if(h.length===3)h=h.split('').map(c=>c+c).join('');const n=parseInt(h||'808080',16);return [(n>>16)&255,(n>>8)&255,n&255];}
function rgb2hex(r){return '#'+r.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');}
function lum(rgb){const a=rgb.map(v=>{v/=255;return v<=.03928?v/12.92:Math.pow((v+.055)/1.055,2.4);});return .2126*a[0]+.7152*a[1]+.0722*a[2];}
function mix(a,b,t){return a.map((v,i)=>v+(b[i]-v)*t);}
// produce a color that reads legibly as an accent on the current theme ground
function legible(hex){
  const dark = document.documentElement.getAttribute('data-theme')!=='light';
  let rgb = hex2rgb(hex); let L = lum(rgb);
  if(dark){ // need it bright enough on dark ground
    let guard=0; while(L < 0.34 && guard++<8){ rgb = mix(rgb,[255,255,255],0.22); L=lum(rgb); }
  } else { // need it dark enough on light ground
    let guard=0; while(L > 0.34 && guard++<8){ rgb = mix(rgb,[20,16,12],0.22); L=lum(rgb); }
  }
  return rgb2hex(rgb);
}
function setLeaderVars(el,L){
  el.style.setProperty('--cc', L.colors.primary||'#C9A24B');
  el.style.setProperty('--cc2', L.colors.secondary||'#333');
  el.style.setProperty('--cc-legible', legible(L.colors.primary||'#C9A24B'));
}

/* ---------- heraldry ---------- */
function heraldry(L,size){
  const p=L.colors.primary||'#C9A24B', s=L.colors.secondary||'#2a2a2a';
  const init=(L.name||'?').replace(/[^A-Za-z]/g,'')[0]||'✶';
  const vt=(L.synergy&&L.synergy.victory_types&&L.synergy.victory_types[0])||'';
  const emblem={Science:'✦',Culture:'❧',Domination:'⚔',Religious:'☩',Diplomatic:'⚖'}[vt]||'✶';
  const lp=legible(p);
  return `<svg class="heraldry" viewBox="0 0 200 267" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Heraldic crest of ${L.name}">
    <defs><radialGradient id="g${L.id}" cx="50%" cy="26%" r="80%">
      <stop offset="0%" stop-color="${p}"/><stop offset="60%" stop-color="${s}"/><stop offset="100%" stop-color="#0d0b08"/>
    </radialGradient></defs>
    <rect width="200" height="267" fill="url(#g${L.id})"/>
    <g fill="none" stroke="${lp}" stroke-opacity=".55" stroke-width="1.4">
      <path d="M100 44 C138 44 150 60 150 96 C150 150 128 176 100 196 C72 176 50 150 50 96 C50 60 62 44 100 44 Z"/>
      <circle cx="100" cy="112" r="40" stroke-opacity=".3"/>
    </g>
    <text x="100" y="126" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="54" fill="${lp}" fill-opacity=".92">${init}</text>
    <text x="100" y="168" text-anchor="middle" font-size="20" fill="${lp}" fill-opacity=".7">${emblem}</text>
  </svg>`;
}

/* ---------- passport ---------- */
function markVisited(id){ if(!passport.has(id)){passport.add(id);localStorage.setItem('lc_passport',JSON.stringify([...passport]));updateMeter();} }
function updateMeter(){ $('#passportCount').textContent=passport.size; }

/* ---------- theme ---------- */
function curTheme(){return document.documentElement.getAttribute('data-theme')||'dark';}
function setThemeIcon(){const d=curTheme()!=='light';
  $('#themeIcon').innerHTML = d
   ? '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6 19 19M19 5l-1.4 1.4M6.4 17.6 5 19"/>'
   : '<path d="M21 12.8A8.5 8.5 0 1 1 11.2 3 6.6 6.6 0 0 0 21 12.8Z"/>';}
$('#themeBtn').addEventListener('click',()=>{
  document.documentElement.setAttribute('data-theme', curTheme()==='light'?'dark':'light');
  localStorage.setItem('lc_theme',curTheme()); setThemeIcon(); render();
});
(function initTheme(){const t=localStorage.getItem('lc_theme');if(t)document.documentElement.setAttribute('data-theme',t);setThemeIcon();})();

/* ---------- entry ---------- */
function renderEntry(){
  const withImg=DB.leaders.filter(l=>l.img);
  const shuffled=[...withImg];
  // deterministic-ish spread without Math.random dependency issues
  const bg=shuffled.slice(0,36).map(l=>`<img src="${l.img}" alt="" loading="lazy">`).join('');
  const portraits=DB.leaders.filter(l=>l.img).length;
  view.innerHTML=`
  <section class="entry">
    <div class="entry-bg" aria-hidden="true">${bg}</div>
    <div class="entry-veil"></div>
    <div class="entry-inner">
      <div class="eyebrow">Civilization VI · your installed leaders</div>
      <h1 class="cz">The Living Court<span class="l2">A Strategist's Compendium</span></h1>
      <p class="lede">Every leader in your game, gathered in one hall. Hear them speak, read how they win, and take the Vizier's counsel on who to play, which city-states to court, and what your own mods change.</p>
      <div class="entry-cta">
        <a class="btn solid" href="#/court">Enter the Court</a>
        <a class="btn" href="#/advisor">Consult the Vizier</a>
      </div>
    </div>
    <div class="entry-stats">
      <span><b>${DB.leaders.length}</b>leaders</span>
      <span><b>${portraits}</b>true likenesses</span>
      <span><b>5</b>paths to victory</span>
      <span><b>104</b>mods accounted for</span>
    </div>
  </section>`;
}

/* ---------- court (gallery) ---------- */
const courtState={q:'',vic:new Set(),extra:new Set()};
function leaderVictory(l){return (l.synergy&&l.synergy.victory_types&&l.synergy.victory_types[0])||'';}
function matchLeader(l){
  if(courtState.vic.size && !courtState.vic.has(leaderVictory(l))) return false;
  if(courtState.extra.has('portrait') && !l.img) return false;
  if(courtState.extra.has('persona') && !l.persona) return false;
  if(courtState.q){const q=courtState.q.toLowerCase();
    return (l.name+' '+l.civ+' '+(l.synergy.playstyle_tags||[]).join(' ')).toLowerCase().includes(q);}
  return true;
}
function cardHTML(l){
  const vic=leaderVictory(l);
  const visual = l.img
    ? `<img class="portrait" src="${l.img}" alt="${l.name}" loading="lazy"><div class="wash"></div>`
    : `<div class="crest">${heraldry(l)}</div>`;
  const vdots=(l.synergy.victory_types||[]).slice(0,3).map(v=>`<span style="background:${VICTORY[v]||'#888'}"></span>`).join('');
  const seal=passport.has(l.id)?`<span class="visited" title="Audience held">◈</span>`:
    `<span class="metrolabel">${vic||''}</span>`;
  return `<a class="card${l.persona?' persona':''}" href="#/leader/${l.id}" data-cc style="--cc:${l.colors.primary};">
     <div class="vic">${vdots}</div>${seal}${visual}
     <div class="meta"><div class="lname cz">${l.name}</div><div class="lciv">${l.civ}</div></div>
   </a>`;
}
function renderCourt(){
  const facetV=Object.keys(VICTORY).map(v=>`<button class="facet" data-vic="${v}" style="--fc:${VICTORY[v]}" aria-pressed="${courtState.vic.has(v)}"><span class="vdot"></span>${v}</button>`).join('');
  view.innerHTML=`
   <div class="court">
     <div class="court-head">
       <div><h2 class="cz">The Court</h2><p>Seventy-seven rulers, sorted by the victory they lean toward. Search a name, filter the hall, or open one and hold an audience.</p></div>
     </div>
     <div class="controls">
       <label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/></svg>
         <input id="q" type="search" placeholder="Search a leader, civ, or playstyle…" autocomplete="off" value="${courtState.q}"></label>
       <div class="facets">${facetV}
         <button class="facet" data-extra="portrait" aria-pressed="${courtState.extra.has('portrait')}">Has portrait</button>
         <button class="facet" data-extra="persona" aria-pressed="${courtState.extra.has('persona')}">Persona</button>
       </div>
       <span class="count" id="count"></span>
     </div>
     <div class="grid" id="grid"></div>
   </div>`;
  const grid=$('#grid');
  function paint(){
    const list=DB.leaders.filter(matchLeader);
    grid.innerHTML = list.length?list.map(cardHTML).join(''):`<div class="empty-note">No leader in the hall matches that. Loosen a filter.</div>`;
    $('#count').textContent=`${list.length} / ${DB.leaders.length}`;
  }
  paint();
  $('#q').addEventListener('input',e=>{courtState.q=e.target.value.trim();paint();});
  $$('.facet[data-vic]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.vic;courtState.vic.has(v)?courtState.vic.delete(v):courtState.vic.add(v);b.setAttribute('aria-pressed',courtState.vic.has(v));paint();}));
  $$('.facet[data-extra]').forEach(b=>b.addEventListener('click',()=>{const v=b.dataset.extra;courtState.extra.has(v)?courtState.extra.delete(v):courtState.extra.add(v);b.setAttribute('aria-pressed',courtState.extra.has(v));paint();}));
}

/* ---------- audience ---------- */
function renderAudience(id){
  const l=BYID[id]; if(!l){location.hash='#/court';return;}
  markVisited(id);
  const s=l.synergy||{};
  const idx=DB.leaders.findIndex(x=>x.id===id);
  const prev=DB.leaders[(idx-1+DB.leaders.length)%DB.leaders.length];
  const next=DB.leaders[(idx+1)%DB.leaders.length];
  const visual = l.img
   ? `<img src="${l.img}" alt="${l.name}">${l.art_note?`<div class="credit">${l.art_note}</div>`:''}`
   : heraldry(l);
  const voiceBtns=LINE_LABELS.filter(([k])=>l.lines&&l.lines[k]).map(([k,lab])=>`<button data-line="${k}">${lab}</button>`).join('');
  const uniques=(l.uniques||[]).map(u=>`<div class="k"><div class="kh"><span class="tag">${u.kind}</span><span class="kn cz">${u.name}</span></div><div class="kd">${u.desc||''}</div></div>`).join('');
  // synergy victory bars
  const vt=s.victory_types||[];
  const bars=Object.keys(VICTORY).filter(v=>vt.includes(v)).sort((a,b)=>vt.indexOf(a)-vt.indexOf(b))
    .map((v,i)=>`<div class="vbar"><span>${v}</span><div class="track"><div class="fill" data-w="${100-i*26}" style="background:${VICTORY[v]}"></div></div></div>`).join('');
  const cs=(s.best_city_states||[]).map(c=>`<li><b>${c.name}</b><span class="why">${c.why||''}</span></li>`).join('');
  const pan=(s.pantheons||[]).map(p=>`<li><b>${p.name}</b><span class="why">${p.why||''}</span></li>`).join('');
  const res=(s.resources||[]).map(r=>`<span class="c">${r.name||r}</span>`).join('');
  const tim=(s.key_timings||[]).map(t=>`<li>${t}</li>`).join('');
  const mods=(s.mod_notes||[]).filter(Boolean);
  const modHTML= mods.length? mods.map(m=>`<div class="modnote"><span class="d">◆</span><span>${m}</span></div>`).join('')
    : `<div class="none">No installed mod changes this leader's core plan.</div>`;
  const held=passport.size; // recompute after mark

  view.innerHTML=`
  <article class="aud" id="aud">
    <div class="aud-hero">
      <div class="bgwash"></div>
      <div class="inner">
        <div class="portrait-frame">${visual}</div>
        <div class="aud-id">
          <div class="kicker">${l.persona?'Persona · ':''}${l.module==='Base'?'Base game':l.module.replace(/_/g,' ')}</div>
          <h1 class="cz">${l.name}</h1>
          <div class="civline">${l.civ}${l.ability.name?' · '+l.ability.name:''}</div>
          ${l.quote?`<blockquote class="quote">${l.quote}</blockquote>`:''}
          ${l.spark?`<p class="spark">${l.spark}</p>`:''}
          <div class="voice">${voiceBtns||'<span class="mono" style="color:var(--muted);font-size:.72rem">No recorded voice lines</span>'}</div>
          <span class="passport-stamp held">◈ Audience held</span>
        </div>
      </div>
    </div>
    <div class="voice-out"><div class="voice-line empty" id="voiceLine">Summon a word from ${l.name.split(' ')[0]} above.</div></div>

    <div class="aud-body">
      <div class="aud-main">
        <div class="section"><h3 class="cz">How they play</h3><p class="first">${l.play||''}</p></div>
        <div class="section"><h3 class="cz">The kit</h3>
          <div class="kit">
            <div class="k"><div class="kh"><span class="tag">Leader</span><span class="kn cz">${l.ability.name}</span></div><div class="kd">${l.ability.desc}</div></div>
            <div class="k"><div class="kh"><span class="tag">Civ · ${l.civ}</span><span class="kn cz">${l.civ_ability.name}</span></div><div class="kd">${l.civ_ability.desc}</div></div>
            ${uniques}
            <div class="k"><div class="kh"><span class="tag">Agenda</span><span class="kn cz">${l.agenda.name}</span></div><div class="kd">${l.agenda.desc}</div></div>
          </div>
        </div>
        <div class="section"><h3 class="cz">The history</h3><p>${l.history||''}</p></div>
      </div>

      <aside class="aside">
        <div class="panel"><div class="ph">◇ Synergy</div><div class="pb">
          <div class="vbars">${bars||'<span class="mono" style="color:var(--muted);font-size:.72rem">—</span>'}</div>
          ${(s.playstyle_tags||[]).length?`<div class="tags" style="margin-top:.9rem">${s.playstyle_tags.map(t=>`<span>${t}</span>`).join('')}</div>`:''}
        </div></div>
        ${cs?`<div class="panel"><div class="ph">◇ City-states to court</div><div class="pb"><ul class="syn-list">${cs}</ul></div></div>`:''}
        ${pan?`<div class="panel"><div class="ph">◇ Pantheons</div><div class="pb"><ul class="syn-list">${pan}</ul></div></div>`:''}
        ${res?`<div class="panel"><div class="ph">◇ Resources to chase</div><div class="pb"><div class="chiprow">${res}</div></div></div>`:''}
        ${tim?`<div class="panel"><div class="ph">◇ Timing</div><div class="pb"><ul class="timing">${tim}</ul></div></div>`:''}
        <div class="panel mods"><div class="ph">◆ For your install</div><div class="pb">${modHTML}</div></div>
      </aside>
    </div>

    <nav class="aud-nav">
      <a href="#/leader/${prev.id}">← <b>${prev.name}</b></a>
      <a href="#/leader/${next.id}" style="text-align:right"><b>${next.name}</b> →</a>
    </nav>
  </article>`;

  const root=$('#aud'); setLeaderVars(root,l);
  updateMeter();

  // voice interaction (typewriter)
  let typing=null;
  $$('.voice button').forEach(b=>b.addEventListener('click',()=>{
    $$('.voice button').forEach(x=>x.classList.remove('active')); b.classList.add('active');
    const txt=l.lines[b.dataset.line]||''; const out=$('#voiceLine'); out.classList.remove('empty');
    if(typing)clearInterval(typing); out.textContent='';
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;
    if(reduce){out.textContent=txt;return;}
    let i=0; typing=setInterval(()=>{out.textContent=txt.slice(0,++i); if(i>=txt.length)clearInterval(typing);},16);
  }));
  // reveal-on-scroll + animate bars
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target);}}),{threshold:.12});
  $$('.section').forEach(s=>io.observe(s));
  requestAnimationFrame(()=>requestAnimationFrame(()=>$$('.vbar .fill').forEach(f=>f.style.width=f.dataset.w+'%')));
  view.focus();
}

/* ---------- vizier (matchmaker) ---------- */
const vizState={vic:null,tag:null};
function renderVizier(){
  const tags=[...new Set(DB.leaders.flatMap(l=>l.synergy.playstyle_tags||[]))].sort();
  view.innerHTML=`
   <div class="vizier">
     <h2 class="cz">The Vizier</h2>
     <p class="sub">Tell me how you like to rule, and I will name the leaders who reward it.</p>
     <div class="qa">
       <div class="q">Which victory calls to you?</div>
       <div class="opts" id="vopts">${Object.keys(VICTORY).map(v=>`<button data-v="${v}" style="--gilt:${VICTORY[v]}">${v}</button>`).join('')}
         <button data-v="">Any</button></div>
     </div>
     <div id="vresult"></div>
   </div>`;
  function paint(){
    let list=DB.leaders.slice();
    if(vizState.vic) list=list.filter(l=>(l.synergy.victory_types||[]).includes(vizState.vic));
    list.sort((a,b)=>{
      const ai=(a.synergy.victory_types||[]).indexOf(vizState.vic), bi=(b.synergy.victory_types||[]).indexOf(vizState.vic);
      return (ai<0?9:ai)-(bi<0?9:bi);
    });
    const picks=list.slice(0,8);
    const verdict = vizState.vic
      ? `For a ${vizState.vic} game, these hands sit most comfortably on the crown. ${picks[0]?picks[0].name+' leads them.':''}`
      : `The whole court stands before you. Pick a victory to narrow the field.`;
    $('#vresult').innerHTML=`<p class="verdict">${verdict}</p><div class="picks">${picks.map(cardHTML).join('')}</div>`;
  }
  paint();
  $$('#vopts button').forEach(b=>b.addEventListener('click',()=>{
    $$('#vopts button').forEach(x=>x.classList.remove('on')); b.classList.add('on');
    vizState.vic=b.dataset.v||null; paint();
  }));
}

/* ---------- credits ---------- */
async function renderCredits(){
  view.innerHTML=`<div class="credits"><h2 class="cz">Sources</h2>
    <p class="intro">Portraits are public domain or openly licensed works, self-hosted here. Game text (abilities, agendas, quotes, voice lines) is read from the Civilization VI files for reference. Strategy and history were written for this compendium.</p>
    <div class="wrap-x"><table id="ctab"><tbody></tbody></table></div></div>`;
  try{
    const c=await fetch('data/credits.json').then(r=>r.json());
    $('#ctab tbody').innerHTML=c.map(x=>`<tr>
      <td class="l">${x.leader}</td>
      <td><div class="att">${x.desc||''}</div><div class="lic">${x.license||''} · ${x.attribution||''}</div></td>
      <td>${x.source?`<a href="${x.source}" target="_blank" rel="noopener">source ↗</a>`:''}</td></tr>`).join('');
  }catch(e){ $('#ctab tbody').innerHTML='<tr><td>Could not load credits.</td></tr>'; }
}

/* ---------- router ---------- */
function setActiveNav(key){$$('.topnav a').forEach(a=>a.classList.toggle('active',a.dataset.nav===key));}
function render(){
  const h=location.hash||'#/';
  const m=h.match(/^#\/leader\/(.+)$/);
  window.scrollTo(0,0);
  if(m){setActiveNav('court');renderAudience(decodeURIComponent(m[1]));}
  else if(h.startsWith('#/court')){setActiveNav('court');renderCourt();}
  else if(h.startsWith('#/advisor')){setActiveNav('advisor');renderVizier();}
  else if(h.startsWith('#/credits')){setActiveNav('credits');renderCredits();}
  else {setActiveNav('');renderEntry();}
}
window.addEventListener('hashchange',render);

/* ---------- boot ---------- */
(async function boot(){
  try{
    DB=await fetch('data/leaders.json').then(r=>r.json());
    BYID=Object.fromEntries(DB.leaders.map(l=>[l.id,l]));
    updateMeter(); render();
  }catch(e){
    view.innerHTML=`<div style="padding:4rem;text-align:center;color:var(--muted)">The court could not be summoned. ${e}</div>`;
  }
})();
