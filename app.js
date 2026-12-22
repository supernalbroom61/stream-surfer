/* Stream Surfer app. Plain script, no build step.
   Shows come from catalog.json (built ahead of time, same site) or, if that file is missing,
   the starter list in data.js. Nobody types links or keys. Your list is saved on this device. */
{
const KEY='streamSurfer.v1';
const P1='M24 62 C34 62 43.5 58 49.5 51.5 L56 66 C61 68.5 66 68 70 66.5 C56 73 38 81 25 87 C22.5 88.2 21 88.5 20.5 88 Z';
const P2='M20.5 88 C17 70 16 45 17 30 C17.5 18 26 11 37 14 C56 19 76 32 87 44 C91.5 49 90 56 84 59.5 C77 63.5 68 68 60 68.5 C51 69 45.5 61 48.5 53.5 C51 47.5 58.5 46 62 50.5 C63.5 52.5 63 55.5 61 56.5 C61.5 54 59.5 52.5 57.5 53.5 C55 55 55.5 59.5 59.5 60 C66 60.5 73 56 77.5 52 C79.5 50 79 48 77 46 C64 34 47 27 36 27 C[REDACTED-PAN] C28.5 55 25 75 20.5 88 Z';
const CREST='M0 20 C5 17, 8 6, 16 3 C22 1, 27 5, 25 10 C23 14, 18 13, 18 9 C15 11, 13 16, 15 20 Z';
const logo=s=>`<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><path fill="#15803D" d="${P1}"/><path fill="#86EFAC" d="${P2}"/></svg>`;
const ic={
 search:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9CC7CE" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
 play:s=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="#F0FDF4" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>`,
 check:(c,s)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>`,
 back:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E9F8F7" stroke-width="2" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
 gear:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E9F8F7" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
 home:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11 12 4l9 7v9H3z"/></svg>',
 list:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 4h14v16l-7-4-7 4z"/></svg>'
};
const TILE=['#24456E','#9A4B3F','#146B62','#2D3E66','#1E6B78','#34507F','#0F5A73','#5B3F6E','#3F6B4A'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svcOf=id=>SERVICES.find(s=>s.id===id);
const hash=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)};
const colorOf=t=>TILE[hash(t.title)%TILE.length];
const art=(t,shade)=>`background-color:${colorOf(t)}`+(t.poster?`;background-image:${shade?'linear-gradient(rgba(3,25,42,0) 35%,rgba(3,25,42,.92)),':''}url('${esc(t.poster)}');background-size:cover;background-position:center`:'');

/* ---------- state ---------- */
let st={svcs:[],list:{},extra:{},setup:false};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)st=Object.assign(st,s)}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let view='home',showId=null,query='',overlay=null,tvMsg='',hub=null;
let titles=CATALOG.map(t=>Object.assign({svcs:[t.svc],links:t.link?{[t.svc]:t.link}:{}},t));
let meta={source:'starter',region:'US',generated:'',trending:[]};

const byId=id=>titles.find(t=>t.id===id)||st.extra[id];
const mySvcs=t=>(t.svcs||[t.svc]).filter(x=>st.svcs.includes(x));
const mine=t=>mySvcs(t).length>0;
const entry=id=>st.list[id];
/* Which service Play uses: the one you picked, else one of yours with the title's own page, else the first of yours. */
const svcFor=t=>{const e=entry(t.id),m=mySvcs(t);if(e&&e.svc&&m.includes(e.svc))return e.svc;const ex=m.find(x=>(t.links||{})[x]);return ex||m[0]||t.svcs[0]};

/* Where Play goes: the title's own page on that service if the list has it, else that service's search. */
const okHost=(url,svc)=>{try{const u=new URL(url);const h=u.hostname.replace(/^www\./,'');return u.protocol==='https:'&&svcOf(svc).hosts.some(x=>h===x||h.endsWith('.'+x))}catch(e){return false}};
function target(t){
  const svc=svcFor(t),link=(t.links||{})[svc];
  if(link&&okHost(link,svc))return {url:link,exact:true,svc};
  return {url:svcOf(svc).search(t.title),exact:false,svc};
}

/* ---------- catalog.json: built daily from TMDB and Wikidata, served from this site ---------- */
async function loadCatalog(){
  try{
    const r=await fetch('catalog.json',{cache:'no-cache'});if(!r.ok)return;
    const js=await r.json();if(!Array.isArray(js.titles)||!js.titles.length)return;
    titles=js.titles.filter(t=>t&&t.id&&t.title&&Array.isArray(t.svcs)&&t.svcs.some(s=>svcOf(s)))
      .map(t=>Object.assign({links:{},genre:t.type==='movie'?'Movie':'Show'},t,{svcs:t.svcs.filter(s=>svcOf(s))}));
    meta={source:'tmdb',region:js.region||'US',generated:js.generated||'',trending:Array.isArray(js.trending)?js.trending:[]};
    for(const id of Object.keys(st.extra)){const t=titles.find(x=>x.id===id);if(t)delete st.extra[id]}
  }catch(e){}
}

/* ---------- actions ---------- */
function follow(t,on){
  if(on){st.list[t.id]=st.list[t.id]||{s:1,e:1,pct:0,watched:false,added:Date.now(),touched:0};
    st.extra[t.id]={id:t.id,title:t.title,type:t.type,genre:t.genre,year:t.year,blurb:t.blurb,poster:t.poster,svcs:t.svcs,links:t.links||{}}}
  else{delete st.list[t.id];delete st.extra[t.id]}
  save();
}
function checkOff(id){
  const t=byId(id),e=entry(id);if(!t||!e)return;
  if(t.type==='movie'){e.watched=!e.watched;e.pct=e.watched?100:0}
  else{e.e+=1;e.pct=0}
  e.touched=Date.now();save();
}
function played(id){const e=entry(id);if(e){e.touched=Date.now();save()}}

/* ---------- pieces ---------- */
function progress(pct,sm){
  pct=Math.max(0,Math.min(100,pct||0));
  return `<div class="prog${sm?' sm':''}" aria-label="${pct}% watched"><div class="tr"><div class="fl" style="width:${pct}%"></div></div><svg viewBox="0 0 28 22" style="left:${pct}%" aria-hidden="true"><path d="${CREST}" fill="#86EFAC"/></svg></div>`;
}
function where(t){const e=entry(t.id);
  if(t.type==='movie')return e&&e.watched?'Movie · watched':'Movie'+(e&&e.pct?` · ${e.pct}% in`:'');
  return e?`S${e.s} · E${e.e}`+(e.pct?` · ${e.pct}% in`:''):(t.genre||'Show');
}
function playLink(t,cls,inner,label){
  const g=target(t);
  return `<a class="${cls}" href="${esc(g.url)}" target="_blank" rel="noopener noreferrer" data-play="${esc(t.id)}" aria-label="${esc(label||('Play '+t.title))}">${inner}</a>`;
}
function navBar(){
  const L=view==='list';const cx=L?292.5:97.5;
  const d=`M0 26 H${cx-58} C${cx-30} 26, ${cx-30} 2, ${cx} 2 C${cx+30} 2, ${cx+30} 26, ${cx+58} 26 H390`;
  return `<nav><svg viewBox="0 0 390 100" preserveAspectRatio="none" aria-hidden="true"><path d="${d} V100 H0 Z" fill="#041F30"/><path d="${d}" stroke="#164A60" stroke-width="1" fill="none"/></svg><div class="fill"></div>
  <button style="left:25%" class="${L?'':'on'}" data-go="home" aria-current="${!L}"><span class="b">${ic.home}</span>Home</button>
  <button style="left:75%" class="${L?'on':''}" data-go="list" aria-current="${L}"><span class="b">${ic.list}</span>My list</button></nav>`;
}
function tile(t,svc){const s=svcOf(svc||svcFor(t));
  return `<button class="tile" style="${art(t,1)}" data-show="${esc(t.id)}"><small>${esc(svc?(t.year||''):s.name)}</small><span>${esc(t.title)}</span></button>`;
}
function dateText(iso){try{return new Date(iso).toLocaleDateString(undefined,{month:'short',day:'numeric'})}catch(e){return ''}}

/* ---------- help people choose ---------- */
const gOf=t=>(t.genres&&t.genres.length)?t.genres:[t.genre||''];
function trendingRow(){
  let ids=meta.trending.length?meta.trending:[];
  let list=ids.map(id=>titles.find(t=>t.id===id)).filter(Boolean);
  if(!list.length){/* starter list: take turns across your services */
    const per=st.svcs.map(s=>titles.filter(t=>t.svcs.includes(s)));list=[];
    for(let i=0;i<10;i++)for(const l of per)if(l[i])list.push(l[i])}
  return list.filter(t=>mine(t)&&!entry(t.id)).slice(0,20);
}
function picksRow(){
  const fav=Object.keys(st.list).map(byId).filter(Boolean)
    .sort((a,b)=>(entry(b.id).touched||entry(b.id).added)-(entry(a.id).touched||entry(a.id).added))[0];
  if(!fav)return null;
  const want=new Set(gOf(fav)),rank=new Map(titles.map((t,i)=>[t.id,i]));
  const list=titles.filter(t=>t.id!==fav.id&&mine(t)&&!entry(t.id))
    .map(t=>[gOf(t).filter(g=>want.has(g)).length+(t.type===fav.type?.5:0),t])
    .filter(([n])=>n>=1).sort((a,b)=>b[0]-a[0]||rank.get(a[1].id)-rank.get(b[1].id)).slice(0,15).map(x=>x[1]);
  return list.length?{fav,list}:null;
}

/* ---------- screens ---------- */
function setupScreen(){
  const n=st.svcs.length;
  return `<div class="scr full">
  <div class="brand" style="font-size:22px">${logo(40)}<span>Stream <b>Surfer</b></span></div>
  <div style="display:flex;flex-direction:column;gap:8px"><h1>Which services do you pay for?</h1><p class="note" style="font-size:15px">You'll only see shows you can watch. Stay signed in to them on your phone, TV or computer, and Play opens them there.</p></div>
  <div style="display:flex;flex-direction:column;gap:10px">${SERVICES.map(s=>{const on=st.svcs.includes(s.id);
    return `<button class="svc${on?' on':''}" data-svc="${s.id}" aria-pressed="${on}"><span class="lt" style="background:${s.tint}">${s.letter}</span><span style="flex:1;font-weight:500">${s.name}</span><span class="ck">${on?ic.check('#F0FDF4',14):''}</span></button>`}).join('')}</div>
  <button class="btn" data-done ${n?'':'disabled'}>${n?`Continue with ${n} service${n>1?'s':''}`:'Pick at least one'}</button>
  </div>`;
}
function homeScreen(){
  const ids=Object.keys(st.list).filter(id=>{const t=byId(id);return t&&mine(t)});
  const cont=ids.map(byId).filter(t=>{const e=entry(t.id);return !(t.type==='movie'&&e.watched)})
    .sort((a,b)=>(entry(b.id).touched||entry(b.id).added)-(entry(a.id).touched||entry(a.id).added))[0];
  const yours=ids.map(byId).sort((a,b)=>a.title.localeCompare(b.title));
  let hero='';
  if(cont){const s=svcOf(svcFor(cont)),e=entry(cont.id);
    hero=`<div class="card"><div class="hero" style="${art(cont)}">${cont.poster?'':'<div class="sun"></div>'}<div class="sea"></div><svg viewBox="0 0 390 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14 C 40 2, 80 2, 120 12 S 200 24, 240 12 S 320 0, 390 10 V 24 H 0 Z" fill="#07344A"/></svg><div class="t">${esc(s.name)}</div></div>
    <div style="padding:16px" class="row"><button class="grow" data-show="${esc(cont.id)}" style="background:none;border:0;text-align:left;padding:0"><span class="lbl">Pick up where you left off</span><span class="ttl">${esc(cont.title)}</span><span class="meta">${esc(where(cont))}</span>${progress(e.pct)}</button>
    ${playLink(cont,'play',`<span class="rip"></span><span class="rip rip2"></span>${ic.play(22)}`)}</div></div>`;
  }
  const tr=trendingRow(),pk=picksRow();
  const choose=(tr.length?`<section style="display:flex;flex-direction:column;gap:10px"><h2>Trending on your services</h2><div class="rowscroll">${tr.map(t=>tile(t)).join('')}</div></section>`:'')+
    (pk?`<section style="display:flex;flex-direction:column;gap:10px"><h2>Because you follow ${esc(pk.fav.title)}</h2><div class="rowscroll">${pk.list.map(t=>tile(t)).join('')}</div></section>`:'');
  const rows=st.svcs.map(svcOf).filter(Boolean).map(s=>{
    const list=titles.filter(t=>t.svcs.includes(s.id)&&!entry(t.id)).slice(0,30);
    return list.length?`<section style="display:flex;flex-direction:column;gap:10px"><h2>On ${esc(s.name)}</h2>
      <div class="rowscroll">${list.map(t=>tile(t,s.id)).join('')}</div></section>`:'';
  }).join('');
  return `<div class="scr">
  <div class="top"><div class="brand">${logo(30)}<span>Stream <b>Surfer</b></span></div><button class="icon" data-go="setup" aria-label="Change my services">${ic.gear}</button></div>
  <div class="top"><h1>Tonight</h1>${hub?`<div role="group" aria-label="Play on" style="display:flex;gap:6px">${['phone','tv'].map(x=>`<button class="chip" data-playon="${x}" aria-pressed="${(st.playOn||'phone')===x}" style="${(st.playOn||'phone')===x?'color:var(--hi);border-color:var(--green)':''}">${x==='tv'?'On TV':'On phone'}</button>`).join('')}</div>`:''}</div>
  <label class="srch">${ic.search}<span style="position:absolute;left:-9999px">Search</span><input id="q" type="search" placeholder="Search your services" value="${esc(query)}" autocomplete="off"></label>
  <div id="results" style="display:flex;flex-direction:column;gap:10px"></div>
  <div id="main" style="display:${query?'none':'flex'};flex-direction:column;gap:20px">
  ${hero}
  ${yours.length?`<h2>Your shows</h2><div class="grid">${yours.map(t=>tile(t)).join('')}</div>`:`<div class="empty">Tap any show below to add it to your list.</div>`}
  ${choose}
  ${rows}
  <p class="note">${meta.source==='tmdb'?`What's streaming in the ${esc(meta.region)}${meta.generated?', updated '+esc(dateText(meta.generated)):''}. Data from TMDB and JustWatch.`:'Starter picks. Streaming catalogs change, so a title may have moved.'}</p>
  </div></div>${navBar()}`;
}
function drawResults(){
  const box=document.getElementById('results'),main=document.getElementById('main');if(!box)return;
  const q=query.trim().toLowerCase();main.style.display=q?'none':'flex';
  if(!q){box.innerHTML='';return}
  const all=titles.filter(t=>t.title.toLowerCase().includes(q));
  const yes=all.filter(mine).slice(0,25),no=all.length-all.filter(mine).length;
  box.innerHTML=yes.map(t=>`<button class="res" data-show="${esc(t.id)}"><span class="th" style="${art(t)}"></span><span class="grow"><span style="font-weight:600">${esc(t.title)}</span><span class="meta">${esc(t.type==='movie'?'Movie':(t.genre||'Show'))}${t.year?' · '+esc(t.year):''} · ${esc(mySvcs(t).map(x=>svcOf(x).name).join(', '))}</span></span>${entry(t.id)?ic.check('#86EFAC',18):''}</button>`).join('')+
   (yes.length?'':`<div class="empty">Nothing by that name on your services.</div>`)+
   (no?`<p class="note">${no} more not on your services.</p>`:'');
}
function showScreen(){
  const t=byId(showId);if(!t)return homeScreen();
  const g=target(t),s=svcOf(g.svc),e=entry(t.id),m=mySvcs(t);
  const resume=e&&(e.pct>0||e.e>1||e.s>1);
  const label=t.type==='movie'?(e&&e.pct?'Resume':'Play'):(resume?`Resume S${e.s} E${e.e}`:e?`Play S${e.s} E${e.e}`:'Play');
  return `<div class="scr full" style="padding:0 0 40px;gap:0">
  <div class="hero" style="height:300px;${art(t)}">${t.poster?'':'<div class="sun" style="width:320px;height:320px;right:-90px;top:-110px"></div>'}<div class="sea" style="height:140px"></div><svg viewBox="0 0 390 24" preserveAspectRatio="none" style="bottom:138px" aria-hidden="true"><path d="M0 14 C 40 2, 80 2, 120 12 S 200 24, 240 12 S 320 0, 390 10 V 24 H 0 Z" fill="#07344A"/></svg><div class="sea" style="height:56px;background:#03192A"></div>
  <button class="icon" data-go="back" aria-label="Back" style="position:absolute;left:16px;top:calc(20px + env(safe-area-inset-top));background:#03192A">${ic.back}</button></div>
  <div style="padding:0 20px;margin-top:-40px;position:relative;display:flex;flex-direction:column;gap:18px">
  <div><h1 style="font-size:32px">${esc(t.title)}</h1><div style="margin-top:6px;font-size:15px;color:var(--mute)">${esc(t.type==='movie'?'Movie':(t.genre||'Show'))}${t.year?' · '+esc(t.year):''} · <span style="color:var(--hi);font-weight:600">On ${esc(s.name)}</span>${m.length?'':' (not one of your services)'}</div></div>
  ${m.length>1?`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="meta">Play on</span>${m.map(x=>`<button class="chip" data-pick="${x}" aria-pressed="${x===g.svc}" style="${x===g.svc?'color:var(--hi);border-color:var(--green)':''}">${esc(svcOf(x).name)}</button>`).join('')}</div>`:''}
  ${t.blurb?`<p style="margin:0;font-size:15px;line-height:1.5;color:var(--soft)">${esc(t.blurb)}</p>`:''}
  ${e?`<div style="display:flex;flex-direction:column;gap:10px">
    ${t.type==='tv'?`<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
      <div class="step"><button data-adj="s-1" aria-label="Previous season">−</button><span>Season ${e.s}</span><button data-adj="s1" aria-label="Next season">+</button></div>
      <div class="step"><button data-adj="e-1" aria-label="Previous episode">−</button><span>Ep ${e.e}</span><button data-adj="e1" aria-label="Next episode">+</button></div></div>`:''}
    <label class="meta" for="pct" style="display:flex;justify-content:space-between"><span>Where you stopped</span><span id="pctv">${e.pct}% in</span></label>
    <input id="pct" type="range" min="0" max="100" step="5" value="${e.pct}" style="--p:${e.pct}%">
  </div>`:''}
  ${playLink(t,'btn',`${ic.play(20)}${esc(label)}`,label+' '+t.title)}
  <p class="note" style="margin-top:-8px">${g.exact?`Opens ${esc(t.title)} in ${esc(s.name)}.`:`Opens ${esc(s.name)} with this title searched.`}</p>
  <button class="btn2" data-follow aria-pressed="${!!e}">${e?'✓ In my list':'+ Add to my list'}</button>
  </div></div>`;
}
function listScreen(){
  const ids=Object.keys(st.list).filter(id=>byId(id)).sort((a,b)=>(entry(b).touched||entry(b).added)-(entry(a).touched||entry(a).added));
  return `<div class="pull" id="pull" aria-live="polite"><svg viewBox="0 0 390 104" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 H390 V78 Q 357.5 66 325 78 Q 292.5 90 260 78 Q 227.5 66 195 78 Q 162.5 90 130 78 Q 97.5 66 65 78 Q 32.5 90 0 78 Z" fill="#15803D"/></svg><div id="pullt">Pull to refresh</div></div>
  <div class="scr" id="lscr"><h1 style="margin-bottom:4px">My list</h1>
  ${ids.length?ids.map(id=>{const t=byId(id),e=entry(id),s=svcOf(svcFor(t));const dim=mine(t)?'':'opacity:.55';
    return `<div class="li" style="${dim}"><button class="th" style="${art(t)};border:0" data-show="${esc(id)}" aria-label="Open ${esc(t.title)}"></button>
    <button class="grow" data-show="${esc(id)}" style="background:none;border:0;text-align:left;padding:0"><span style="font-weight:600;font-size:16px">${esc(t.title)}</span><span class="meta">${esc(where(t))} · ${esc(s.name)}</span>${progress(e.pct,1)}</button>
    <button class="round" data-check="${esc(id)}" aria-label="${t.type==='movie'?'Mark watched':'I watched this episode'}">${ic.check('#86EFAC',18)}</button>
    ${playLink(t,'round g',ic.play(16))}</div>`}).join('')
  :`<div class="empty">Your list is empty. Add shows from Home.</div>`}
  ${ids.length?`<p class="note">Tap the check after an episode to move to the next one.</p>`:''}
  <p class="note" style="margin-top:12px">Saved on this device only.${meta.source==='tmdb'?' This product uses the TMDB API but is not endorsed or certified by TMDB. Availability from JustWatch. Links from Wikidata.':''}</p>
  </div>${navBar()}`;
}
function overlayHtml(){
  const t=byId(overlay),s=svcOf(svcFor(t)),e=entry(t.id);
  return `<div class="ov" role="dialog" aria-label="Opening ${esc(t.title)}"><svg width="200" height="200" viewBox="0 0 100 100" aria-hidden="true"><clipPath id="lg"><path d="${P1}"/><path d="${P2}"/></clipPath><path fill="#0B3247" d="${P1}"/><path fill="#1C5670" d="${P2}"/>
  <g clip-path="url(#lg)"><g class="flow"><path d="M0 58 Q 12.5 54 25 58 Q 37.5 62 50 58 Q 62.5 54 75 58 Q 87.5 62 100 58 Q 112.5 54 125 58 Q 137.5 62 150 58 Q 162.5 54 175 58 Q 187.5 62 200 58 V 110 H 0 Z" fill="#15803D"/></g></g></svg>
  <div><div class="gro" style="font-size:22px;font-weight:700">${tvMsg?'Starting':'Opening'} ${esc(t.title)}</div><div class="meta" style="font-size:15px;margin-top:6px">${t.type==='tv'&&e?`S${e.s} E${e.e} on `:'On '}${esc(s.name)}${tvMsg?' on your TV':''}</div></div>
  <p class="note" style="max-width:300px" aria-live="polite">${tvMsg?esc(tvMsg):`If ${esc(s.name)} doesn't open, check that its app is on this device and you're signed in.`}</p>
  <button class="btn2" data-close style="width:auto;padding:0 28px">Back to Stream Surfer</button></div>`;
}

/* ---------- render ---------- */
const app=document.getElementById('app');
function render(){
  if(!st.setup&&view!=='setup')view='setup';
  let h=view==='setup'?setupScreen():view==='show'?showScreen():view==='list'?listScreen():homeScreen();
  if(overlay)h+=overlayHtml();
  app.innerHTML=h;
  if(view==='home'){drawResults();const q=document.getElementById('q');if(q&&query){q.focus();q.setSelectionRange(q.value.length,q.value.length)}}
  if(view==='list')bindPull();
}
let backTo='home';
function go(v,id){
  const change=()=>{if(v==='show'){backTo=view==='show'?backTo:view;showId=id}view=v;render();const s=app.querySelector('.scr');if(s)s.scrollTop=0};
  if(v==='show'||view==='show')swoosh(change);else change();
}
/* A calm sweep of water across the screen between shows. */
const WAVE='<svg viewBox="0 0 180 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="sw" x1="0" x2="1"><stop offset="0" stop-color="#15803D"/><stop offset=".35" stop-color="#0E5A3A"/><stop offset="1" stop-color="#03192A"/></linearGradient></defs><path d="M34 0 C18 22, 44 40, 30 62 C22 76, 10 86, 22 100 H180 V0 Z" fill="url(#sw)"/><path d="M34 0 C18 22, 44 40, 30 62 C22 76, 10 86, 22 100" fill="none" stroke="#86EFAC" stroke-width="1.6" vector-effect="non-scaling-stroke" stroke-linecap="round"/></svg>';
function swoosh(mid){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches){mid();return}
  const el=document.createElement('div');el.className='swoosh';el.innerHTML=WAVE;document.body.appendChild(el);
  setTimeout(mid,330);setTimeout(()=>el.remove(),800);
}
/* Home hub: when this page is served by the hub on your home Wi-Fi, Play can start shows on the TV. */
async function detectHub(){
  try{const c=new AbortController();setTimeout(()=>c.abort(),2500);
    const r=await fetch('api/status',{cache:'no-store',signal:c.signal});if(!r.ok)return;const js=await r.json();if(js&&js.hub)hub=js}catch(e){}
}
async function sendToTv(t){
  const g=target(t);tvMsg='Sending to your TV…';overlay=t.id;render();
  try{const r=await fetch('api/play',{method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify({svc:g.svc,url:g.url,exact:g.exact,title:t.title,search:svcOf(g.svc).search(t.title)})});
    const js=await r.json();tvMsg=js.message||(js.ok?'Started on your TV.':'The TV didn\'t respond.')}
  catch(e){tvMsg='Couldn\'t reach the hub. Check that it\'s running on your PC and you\'re on the same Wi-Fi.'}
  if(overlay===t.id)render();
}

app.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-go],[data-svc],[data-done],[data-show],[data-play],[data-follow],[data-check],[data-adj],[data-close],[data-pick],[data-playon]');
  if(!el)return;const d=el.dataset;
  if(d.play!==undefined){played(d.play);if(hub&&st.playOn==='tv'){ev.preventDefault();clearTimeout(window._ovt);sendToTv(byId(d.play));return}tvMsg='';overlay=d.play;setTimeout(render,0);clearTimeout(window._ovt);window._ovt=setTimeout(()=>{overlay=null;render()},6000);return}
  if(d.go){if(d.go==='back')go(backTo);else go(d.go);return}
  if(d.svc){const i=st.svcs.indexOf(d.svc);i<0?st.svcs.push(d.svc):st.svcs.splice(i,1);save();render();return}
  if(d.done!==undefined){st.setup=true;save();go('home');return}
  if(d.show){go('show',d.show);return}
  if(d.pick){const t=byId(showId);if(!entry(t.id))follow(t,true);entry(t.id).svc=d.pick;save();render();return}
  if(d.follow!==undefined){const t=byId(showId);follow(t,!entry(t.id));render();return}
  if(d.check){checkOff(d.check);render();return}
  if(d.adj){const e=entry(showId),k=d.adj[0],n=+d.adj.slice(1);e[k]=Math.max(1,e[k]+n);if(k==='s'&&n>0)e.e=1;e.pct=0;e.touched=Date.now();save();render();return}
  if(d.close!==undefined){overlay=null;tvMsg='';render();return}
  if(d.playon){st.playOn=d.playon;save();render();return}
});
app.addEventListener('input',ev=>{
  const el=ev.target;
  if(el.id==='q'){query=el.value;drawResults();return}
  if(el.id==='pct'){const e=entry(showId);e.pct=+el.value;e.touched=Date.now();el.style.setProperty('--p',e.pct+'%');document.getElementById('pctv').textContent=e.pct+'% in';save();return}
});

/* pull down on My list to refresh the show lists */
function bindPull(){
  const sc=document.getElementById('lscr'),pl=document.getElementById('pull'),pt=document.getElementById('pullt');if(!sc)return;
  let y0=null,dy=0;
  sc.addEventListener('touchstart',e=>{y0=sc.scrollTop<=0?e.touches[0].clientY:null;dy=0},{passive:true});
  sc.addEventListener('touchmove',e=>{if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);
    pl.style.transition='none';pl.style.transform=`translateY(${Math.min(0,dy-104)}px)`;pt.textContent=dy>90?'Let go to refresh':'Pull to refresh'},{passive:true});
  sc.addEventListener('touchend',()=>{if(y0===null)return;pl.style.transition='';
    if(dy>90){pt.textContent='Refreshing';pl.style.transform='translateY(0)';loadCatalog().finally(render)}
    else pl.style.transform='translateY(-104px)';y0=null});
}

render();
Promise.all([loadCatalog(),detectHub()]).then(()=>{if(!overlay&&!(view==='home'&&query))render()});
}
