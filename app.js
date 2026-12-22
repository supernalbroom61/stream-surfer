/* Stream Surfer app. Plain script, no build step. Saves to this phone's browser storage. */
{
const KEY='streamSurfer.v1';
const P1='M24 62 C34 62 43.5 58 49.5 51.5 L56 66 C61 68.5 66 68 70 66.5 C56 73 38 81 25 87 C22.5 88.2 21 88.5 20.5 88 Z';
const P2='M20.5 88 C17 70 16 45 17 30 C17.5 18 26 11 37 14 C56 19 76 32 87 44 C91.5 49 90 56 84 59.5 C77 63.5 68 68 60 68.5 C51 69 45.5 61 48.5 53.5 C51 47.5 58.5 46 62 50.5 C63.5 52.5 63 55.5 61 56.5 C61.5 54 59.5 52.5 57.5 53.5 C55 55 55.5 59.5 59.5 60 C66 60.5 73 56 77.5 52 C79.5 50 79 48 77 46 C64 34 47 27 36 27 C30.5 27 28.5 30 28.5 36 C28.5 55 25 75 20.5 88 Z';
const CREST='M0 20 C5 17, 8 6, 16 3 C22 1, 27 5, 25 10 C23 14, 18 13, 18 9 C15 11, 13 16, 15 20 Z';
const logo=s=>`<svg width="${s}" height="${s}" viewBox="0 0 100 100" aria-hidden="true"><path fill="#15803D" d="${P1}"/><path fill="#86EFAC" d="${P2}"/></svg>`;
const ic={
 search:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9CC7CE" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
 play:s=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="#F0FDF4" aria-hidden="true"><path d="M7 4v16l13-8z"/></svg>`,
 check:(c,s)=>`<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="${c}" stroke-width="2.5" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>`,
 back:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E9F8F7" stroke-width="2" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>',
 gear:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E9F8F7" stroke-width="2" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1 7 17M17 7l2.1-2.1"/></svg>',
 home:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 11 12 4l9 7v9H3z"/></svg>',
 list:'<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M5 4h14v16l-7-4-7 4z"/></svg>',
 plus:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#E9F8F7" stroke-width="2.2" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>'
};
const TILE=['#24456E','#9A4B3F','#146B62','#2D3E66','#1E6B78','#34507F','#0F5A73','#5B3F6E','#3F6B4A'];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svcOf=id=>SERVICES.find(s=>s.id===id);
const hash=s=>{let h=0;for(const c of s)h=(h*31+c.charCodeAt(0))|0;return Math.abs(h)};
const colorOf=t=>TILE[hash(t.title)%TILE.length];
/* Background for a title: its poster when TMDB gave one, else a color. */
const art=(t,shade)=>`background-color:${colorOf(t)}`+(t.poster?`;background-image:${shade?'linear-gradient(rgba(3,25,42,0) 35%,rgba(3,25,42,.92)),':''}url('${esc(t.poster)}');background-size:cover;background-position:center`:'');

/* ---------- state ---------- */
let st={svcs:[],list:{},extra:{},setup:false};
try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s)st=Object.assign(st,s)}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
let view='home',showId=null,query='',online=null,webResults=[],webNone=0,overlay=null,sheet=null;

const allTitles=()=>[...CATALOG,...Object.values(st.extra)];
const tmCache={};
const byId=id=>st.extra[id]||CATALOG.find(c=>c.id===id)||webResults.find(c=>c.id===id)||tmCache[id];
const mine=t=>(t.svcs||[t.svc]).some(x=>st.svcs.includes(x));
const entry=id=>st.list[id];

/* Where Play goes: saved exact link, else the service's search for the title. */
function target(t){
  const s=svcOf(t.svc);const e=entry(t.id);
  const link=(e&&e.link)||t.link;
  if(link&&okLink(link))return {url:link,exact:true};
  return {url:s.search(t.title),exact:false};
}
/* Only https links to the 8 services are ever opened. */
function hostSvc(url){
  try{const u=new URL(url.trim());if(u.protocol!=='https:')return null;
    const h=u.hostname.replace(/^www\./,'');
    return SERVICES.find(s=>s.hosts.some(x=>h===x||h.endsWith('.'+x)))||null}catch(e){return null}
}
const okLink=u=>!!hostSvc(u);
function titleFromUrl(url){
  try{const p=new URL(url).pathname.split('/').filter(Boolean);
    const skip=/^(us|en|en-us|title|series|shows?|movies?|movie|watch|detail|gp|video|asset|tv|play|show)$/i;
    const seg=p.filter(x=>!skip.test(x)&&!/^[A-Z0-9]{8,}$/.test(x)&&!/^\d+$/.test(x)&&!/^umc\./.test(x)&&!/^[0-9a-f-]{20,}$/i.test(x));
    if(!seg.length)return '';
    return seg[0].replace(/-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,'').replace(/[-_]+/g,' ').replace(/\b\w/g,c=>c.toUpperCase()).trim();
  }catch(e){return ''}
}

/* ---------- TMDB: real US availability (only with the person's own key, kept on this phone) ---------- */
const TKEY='streamSurfer.tmdbKey';
let tmdbKey='';try{tmdbKey=localStorage.getItem(TKEY)||''}catch(e){}
let tmdbOk=null,suggest=[];
/* TMDB provider ids for discover (not confirmed); names are matched for everything else. */
const PROV={netflix:[8],hbomax:[1899,384],hulu:[15],peacock:[386,387],prime:[9],appletv:[350],paramount:[531,2303],crunchyroll:[283]};
const PNAME={netflix:/netflix/i,hbomax:/\bhbo\b|^max\b/i,hulu:/hulu/i,peacock:/peacock/i,prime:/amazon prime|prime video/i,appletv:/apple tv/i,paramount:/paramount/i,crunchyroll:/crunchyroll/i};
async function tmdb(path,params){
  const u=new URL('https://api.themoviedb.org/3'+path);
  for(const [k,v] of Object.entries(params||{}))u.searchParams.set(k,v);
  const bearer=tmdbKey.length>60;
  if(!bearer)u.searchParams.set('api_key',tmdbKey);
  const r=await fetch(u,{headers:bearer?{Authorization:'Bearer '+tmdbKey,accept:'application/json'}:{accept:'application/json'}});
  if(!r.ok)throw new Error('tmdb '+r.status);return r.json();
}
async function checkKey(){
  if(!tmdbKey){tmdbOk=null;return}
  try{await tmdb('/configuration');tmdbOk=true}catch(e){tmdbOk=false}
}
async function providersFor(type,id){
  const js=await tmdb(`/${type}/${id}/watch/providers`);const us=(js.results||{}).US||{};
  const names=[...(us.flatrate||[]),...(us.ads||[])].map(p=>p.provider_name);
  return SERVICES.filter(s=>names.some(n=>PNAME[s.id].test(n))).map(s=>s.id);
}
function tmItem(r,type,svcs){
  const id='tm'+type+r.id;const pick=svcs.find(x=>st.svcs.includes(x))||svcs[0];
  const old=st.extra[id];
  const t={id,tmdb:{type,id:r.id},title:r.name||r.title,type:type==='movie'?'movie':'tv',
    genre:type==='movie'?'Movie':'Show',year:(r.first_air_date||r.release_date||'').slice(0,4),
    blurb:(r.overview||'').slice(0,260),poster:r.poster_path?'https://image.tmdb.org/t/p/w342'+r.poster_path:'',
    svcs,svc:old&&svcs.includes(old.svc)?old.svc:pick,link:''};
  tmCache[id]=t;if(old)Object.assign(old,{svcs:t.svcs,svc:t.svc,poster:t.poster||old.poster});
  return t;
}
async function tmdbSearch(q){
  const js=await tmdb('/search/multi',{query:q,include_adult:'false',language:'en-US',region:'US'});
  const rs=(js.results||[]).filter(r=>r.media_type==='tv'||r.media_type==='movie').slice(0,8);
  const out=await Promise.all(rs.map(async r=>{try{const sv=await providersFor(r.media_type,r.id);return sv.length?tmItem(r,r.media_type,sv):{none:true}}catch(e){return null}}));
  return out.filter(Boolean);
}
async function loadSuggest(){
  if(!tmdbOk||!st.svcs.length){suggest=[];return}
  const ids=st.svcs.flatMap(s=>PROV[s]||[]).join('|');
  try{
    const [tv,mv]=await Promise.all(['tv','movie'].map(type=>tmdb('/discover/'+type,{watch_region:'US',with_watch_providers:ids,with_watch_monetization_types:'flatrate|ads',sort_by:'popularity.desc',language:'en-US'})));
    const rs=[...(tv.results||[]).slice(0,6).map(r=>[r,'tv']),...(mv.results||[]).slice(0,3).map(r=>[r,'movie'])];
    const out=await Promise.all(rs.map(async([r,type])=>{try{const sv=await providersFor(type,r.id);return sv.length?tmItem(r,type,sv):null}catch(e){return null}}));
    suggest=out.filter(t=>t&&mine(t)&&!entry(t.id));
  }catch(e){suggest=[]}
}
async function refreshAvailability(){
  if(!tmdbOk)return;
  await Promise.all(Object.keys(st.list).map(async id=>{const t=st.extra[id];if(!t||!t.tmdb)return;
    try{const sv=await providersFor(t.tmdb.type==='movie'?'movie':'tv',t.tmdb.id);if(sv.length){t.svcs=sv;if(!sv.includes(t.svc))t.svc=sv.find(x=>st.svcs.includes(x))||sv[0]}}catch(e){}}));
  save();
}

/* ---------- optional live search (works only where the page may reach the web) ---------- */
async function probe(){
  try{const c=new AbortController();setTimeout(()=>c.abort(),3500);
    const r=await fetch('https://api.tvmaze.com/search/shows?q=bear',{signal:c.signal});online=r.ok}catch(e){online=false}
}
let qTimer;
function webSearch(q){
  clearTimeout(qTimer);if(q.length<2||hostSvc(q)){webResults=[];return}
  if(tmdbOk){qTimer=setTimeout(async()=>{try{const rs=await tmdbSearch(q);if(query.trim()!==q)return;
      webNone=rs.filter(r=>r.none).length;webResults=rs.filter(r=>!r.none);if(view==='home')drawResults()}catch(e){}},350);return}
  if(!online){webResults=[];return}
  qTimer=setTimeout(async()=>{
    try{const r=await fetch('https://api.tvmaze.com/search/shows?q='+encodeURIComponent(q));const js=await r.json();
      webResults=js.slice(0,8).map(({show:s})=>{
        const ch=(s.webChannel&&s.webChannel.name)||(s.network&&s.network.name)||'';
        const sv=SERVICES.find(x=>x.tvmaze.test(ch));
        return sv&&{id:'tm'+s.id,title:s.name,svc:sv.id,type:'tv',genre:(s.genres||[])[0]||'Show',
          blurb:(s.summary||'').replace(/<[^>]+>/g,'').slice(0,220),link:'',web:true};
      }).filter(Boolean);
      if(view==='home'&&query===q)drawResults();
    }catch(e){}
  },350);
}

/* ---------- actions ---------- */
function follow(t,on){
  if(on){ if(t.web||t.custom||t.tmdb)st.extra[t.id]=Object.assign({},t,{web:false});
    st.list[t.id]=st.list[t.id]||{s:1,e:1,pct:0,watched:false,link:'',added:Date.now(),touched:0} }
  else delete st.list[t.id];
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
  return e?`S${e.s} · E${e.e}`+(e.pct?` · ${e.pct}% in`:''):t.genre;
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

/* ---------- screens ---------- */
function setupScreen(){
  const n=st.svcs.length;
  return `<div class="scr full">
  <div class="brand" style="font-size:22px">${logo(40)}<span>Stream <b>Surfer</b></span></div>
  <div style="display:flex;flex-direction:column;gap:8px"><h1>Which services do you pay for?</h1><p class="note" style="font-size:15px">You'll only see shows you can watch.</p></div>
  <div style="display:flex;flex-direction:column;gap:10px">${SERVICES.map(s=>{const on=st.svcs.includes(s.id);
    return `<button class="svc${on?' on':''}" data-svc="${s.id}" aria-pressed="${on}"><span class="lt" style="background:${s.tint}">${s.letter}</span><span style="flex:1;font-weight:500">${s.name}</span><span class="ck">${on?ic.check('#F0FDF4',14):''}</span></button>`}).join('')}</div>
  <details ${tmdbKey?'open':''} style="color:var(--mute);font-size:14px"><summary style="cursor:pointer;padding:6px 0;font-weight:600;color:var(--ink)">Real availability (TMDB key)${tmdbOk?' · on':''}</summary>
    <div class="field" style="margin-top:8px"><span>Paste your free TMDB API key to see which of your services has each show and movie. It's saved on this phone only.</span>
    <input id="tkey" type="password" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="TMDB API key" value="${esc(tmdbKey)}"></div>
    <div style="display:flex;gap:10px;margin-top:10px"><button class="btn2" data-savekey style="flex:1">Save key</button>${tmdbKey?'<button class="btn2" data-clearkey style="flex:1">Remove</button>':''}</div>
    <p id="tmsg" class="note" style="margin-top:8px">${tmdbOk===false?'That key didn\'t work. Check it on themoviedb.org.':tmdbOk?'Key works.':''}</p>
    <p class="note" style="margin-top:8px">This product uses the TMDB API but is not endorsed or certified by TMDB. Streaming availability data from JustWatch.</p></details>
  <button class="btn" data-done ${n?'':'disabled'}>${n?`Continue with ${n} service${n>1?'s':''}`:'Pick at least one'}</button>
  </div>`;
}
function homeScreen(){
  const ids=Object.keys(st.list).filter(id=>{const t=byId(id);return t&&mine(t)});
  const cont=ids.map(byId).filter(t=>{const e=entry(t.id);return !(t.type==='movie'&&e.watched)})
    .sort((a,b)=>(entry(b.id).touched||entry(b.id).added)-(entry(a.id).touched||entry(a.id).added))[0];
  const grid=ids.map(byId).sort((a,b)=>a.title.localeCompare(b.title));
  let heroHtml='';
  if(cont){const s=svcOf(cont.svc),e=entry(cont.id);
    heroHtml=`<div class="card"><div class="hero" style="${art(cont)}">${cont.poster?'':'<div class="sun"></div>'}<div class="sea"></div><svg viewBox="0 0 390 24" preserveAspectRatio="none" aria-hidden="true"><path d="M0 14 C 40 2, 80 2, 120 12 S 200 24, 240 12 S 320 0, 390 10 V 24 H 0 Z" fill="#07344A"/></svg><div class="t">${esc(s.name)}</div></div>
    <div style="padding:16px" class="row"><button class="grow" data-show="${esc(cont.id)}" style="background:none;border:0;text-align:left;padding:0"><span class="lbl">Pick up where you left off</span><span class="ttl">${esc(cont.title)}</span><span class="meta">${esc(where(cont))}</span>${progress(e.pct)}</button>
    ${playLink(cont,'play',`<span class="rip"></span><span class="rip rip2"></span>${ic.play(22)}`)}</div></div>`;
  }
  const live=tmdbOk&&suggest.length;const sug=live?suggest.filter(t=>!entry(t.id)).slice(0,9):CATALOG.filter(t=>mine(t)&&!entry(t.id)).slice(0,6);
  return `<div class="scr">
  <div class="top"><div class="brand">${logo(30)}<span>Stream <b>Surfer</b></span></div><button class="icon" data-go="setup" aria-label="Change my services">${ic.gear}</button></div>
  <h1>Tonight</h1>
  <label class="srch">${ic.search}<span style="position:absolute;left:-9999px">Search</span><input id="q" type="search" placeholder="Search, or paste a show's link" value="${esc(query)}" autocomplete="off"></label>
  <div id="results" style="display:flex;flex-direction:column;gap:10px"></div>
  <div id="main" style="display:flex;flex-direction:column;gap:18px;${query?'display:none':''}">
  ${heroHtml}
  <h2>Your shows</h2>
  ${grid.length?`<div class="grid">${grid.map(tile).join('')}</div>`:`<div class="empty">Nothing here yet. Search above or add one of these.</div>`}
  ${sug.length?`<h2>On your services</h2><div class="grid">${sug.map(tile).join('')}</div><p class="note">${live?'Popular now on your services, from TMDB.':'Starter picks. Streaming catalogs change, so a title may have moved.'}</p>`:''}
  </div></div>${navBar()}`;
}
function tile(t){const s=svcOf(t.svc);
  return `<button class="tile" style="${art(t,1)}" data-show="${esc(t.id)}"><small>${esc(s.name)}</small><span>${esc(t.title)}</span></button>`;
}
function drawResults(){
  const box=document.getElementById('results'),main=document.getElementById('main');if(!box)return;
  const q=query.trim();main.style.display=q?'none':'flex';
  if(!q){box.innerHTML='';return}
  const ps=hostSvc(q);
  if(ps){const guess=titleFromUrl(q);
    box.innerHTML=`<div class="card" style="padding:16px;display:flex;flex-direction:column;gap:10px"><div class="lbl">Link from ${esc(ps.name)}</div><div class="meta">Add it to your list and Play will open this exact page.</div><button class="btn" data-addlink>Add ${guess?'“'+esc(guess)+'”':'this show'}</button></div>`;
    return}
  const lq=q.toLowerCase();const seen=new Set();
  const local=allTitles().filter(t=>t.title.toLowerCase().includes(lq));
  const all=(tmdbOk?[...webResults,...local]:[...local,...webResults]).filter(t=>{const k=t.title.toLowerCase()+t.svc;if(seen.has(k))return false;seen.add(k);return true});
  const yes=all.filter(mine),no=all.length-yes.length+(tmdbOk?webNone:0);
  box.innerHTML=yes.map(t=>`<button class="res" data-show="${esc(t.id)}"><span class="th" style="${art(t)}"></span><span class="grow"><span style="font-weight:600">${esc(t.title)}</span><span class="meta">${esc(t.type==='movie'?'Movie':t.genre)}${t.year?' · '+esc(t.year):''} · ${esc((t.svcs||[t.svc]).filter(x=>st.svcs.includes(x)).map(x=>svcOf(x).name).join(', '))}</span></span>${entry(t.id)?ic.check('#86EFAC',18):''}</button>`).join('')+
   (yes.length?'':`<div class="empty">No match on your services${tmdbOk?'':online===false?' in the starter list':''}.</div>`)+
   (no?`<p class="note">${no} more not on your services.</p>`:'')+
   `<button class="btn2" data-addown>+ Add “${esc(q)}” yourself</button>`;
}
function showScreen(){
  const t=byId(showId);if(!t)return homeScreen();
  const s=svcOf(t.svc),e=entry(t.id),g=target(t);
  const resume=e&&(e.pct>0||e.e>1||e.s>1);
  const label=t.type==='movie'?(e&&e.pct?'Resume':'Play'):(resume?`Resume S${e.s} E${e.e}`:e?`Play S${e.s} E${e.e}`:'Play');
  return `<div class="scr full" style="padding:0 0 40px;gap:0">
  <div class="hero" style="height:300px;${art(t)}">${t.poster?'':'<div class="sun" style="width:320px;height:320px;right:-90px;top:-110px"></div>'}<div class="sea" style="height:140px"></div><svg viewBox="0 0 390 24" preserveAspectRatio="none" style="bottom:138px" aria-hidden="true"><path d="M0 14 C 40 2, 80 2, 120 12 S 200 24, 240 12 S 320 0, 390 10 V 24 H 0 Z" fill="#07344A"/></svg><div class="sea" style="height:56px;background:#03192A"></div>
  <button class="icon" data-go="back" aria-label="Back" style="position:absolute;left:16px;top:calc(20px + env(safe-area-inset-top));background:#03192A">${ic.back}</button></div>
  <div style="padding:0 20px;margin-top:-40px;position:relative;display:flex;flex-direction:column;gap:18px">
  <div><h1 style="font-size:32px">${esc(t.title)}</h1><div style="margin-top:6px;font-size:15px;color:var(--mute)">${esc(t.type==='movie'?'Movie':t.genre)}${t.year?' · '+esc(t.year):''} · <span style="color:var(--hi);font-weight:600">On ${esc(s.name)}</span>${mine(t)?'':' (not one of your services)'}</div></div>
  ${(t.svcs||[]).filter(x=>st.svcs.includes(x)).length>1?`<div style="display:flex;flex-wrap:wrap;gap:8px;align-items:center"><span class="meta">Play on</span>${t.svcs.filter(x=>st.svcs.includes(x)).map(x=>`<button class="chip" data-pick="${x}" aria-pressed="${x===t.svc}" style="${x===t.svc?'color:var(--hi);border-color:var(--green)':''}">${esc(svcOf(x).name)}</button>`).join('')}</div>`:''}
  ${t.blurb?`<p style="margin:0;font-size:15px;line-height:1.5;color:var(--soft)">${esc(t.blurb)}</p>`:''}
  ${e?`<div style="display:flex;flex-direction:column;gap:10px">
    ${t.type==='tv'?`<div class="row" style="justify-content:space-between;flex-wrap:wrap;gap:10px">
      <div class="step"><button data-adj="s-1" aria-label="Previous season">−</button><span>Season ${e.s}</span><button data-adj="s1" aria-label="Next season">+</button></div>
      <div class="step"><button data-adj="e-1" aria-label="Previous episode">−</button><span>Ep ${e.e}</span><button data-adj="e1" aria-label="Next episode">+</button></div></div>`:''}
    <label class="meta" for="pct" style="display:flex;justify-content:space-between"><span>Where you stopped</span><span id="pctv">${e.pct}% in</span></label>
    <input id="pct" type="range" min="0" max="100" step="5" value="${e.pct}" style="--p:${e.pct}%">
  </div>`:''}
  ${playLink(t,'btn',`${ic.play(20)}${esc(label)}`,label+' '+t.title)}
  <p class="note" style="margin-top:-8px">${g.exact?`Opens this title in ${esc(s.name)}.`:`Opens ${esc(s.name)} search for this title. Paste the show's link below to open it directly.`}</p>
  <button class="btn2" data-follow aria-pressed="${!!e}">${e?'✓ In my list':'+ Add to my list'}</button>
  ${e?`<details style="color:var(--mute);font-size:14px"><summary style="cursor:pointer;padding:6px 0">Show's link${e.link?' (saved)':''}</summary>
    <div class="field" style="margin-top:8px"><span>In the ${esc(s.name)} app, tap Share, then Copy link, and paste it here.</span><input id="link" type="url" inputmode="url" placeholder="https://" value="${esc(e.link||'')}"></div>
    <p id="linkmsg" class="note" style="margin-top:6px"></p></details>`:''}
  </div></div>`;
}
function listScreen(){
  const ids=Object.keys(st.list).filter(id=>byId(id)).sort((a,b)=>(entry(b).touched||entry(b).added)-(entry(a).touched||entry(a).added));
  return `<div class="pull" id="pull" aria-live="polite"><svg viewBox="0 0 390 104" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0 H390 V78 Q 357.5 66 325 78 Q 292.5 90 260 78 Q 227.5 66 195 78 Q 162.5 90 130 78 Q 97.5 66 65 78 Q 32.5 90 0 78 Z" fill="#15803D"/></svg><div id="pullt">Pull to refresh</div></div>
  <div class="scr" id="lscr"><h1 style="margin-bottom:4px">My list</h1>
  ${ids.length?ids.map(id=>{const t=byId(id),e=entry(id),s=svcOf(t.svc);const dim=mine(t)?'':'opacity:.55';
    return `<div class="li" style="${dim}"><button class="th" style="${art(t)};border:0" data-show="${esc(id)}" aria-label="Open ${esc(t.title)}"></button>
    <button class="grow" data-show="${esc(id)}" style="background:none;border:0;text-align:left;padding:0"><span style="font-weight:600;font-size:16px">${esc(t.title)}</span><span class="meta">${esc(where(t))} · ${esc(s.name)}</span>${progress(e.pct,1)}</button>
    <button class="round" data-check="${esc(id)}" aria-label="${t.type==='movie'?'Mark watched':'I watched this episode'}">${ic.check('#86EFAC',18)}</button>
    ${playLink(t,'round g',ic.play(16))}</div>`}).join('')
  :`<div class="empty">Your list is empty. Add shows from Home.</div>`}
  ${ids.length?`<p class="note">Tap the check after an episode to move to the next one.</p>`:''}
  <p class="note" style="margin-top:12px">Saved on this phone only. Show info from ${tmdbOk?'TMDB (themoviedb.org), availability from JustWatch':'the starter list'+(online?' and TVmaze (tvmaze.com)':'')}.</p>
  </div>${navBar()}`;
}
function overlayHtml(){
  const t=byId(overlay),s=svcOf(t.svc),e=entry(t.id);
  return `<div class="ov" role="dialog" aria-label="Opening ${esc(t.title)}"><svg width="200" height="200" viewBox="0 0 100 100" aria-hidden="true"><clipPath id="lg"><path d="${P1}"/><path d="${P2}"/></clipPath><path fill="#0B3247" d="${P1}"/><path fill="#1C5670" d="${P2}"/>
  <g clip-path="url(#lg)"><g class="flow"><path d="M0 58 Q 12.5 54 25 58 Q 37.5 62 50 58 Q 62.5 54 75 58 Q 87.5 62 100 58 Q 112.5 54 125 58 Q 137.5 62 150 58 Q 162.5 54 175 58 Q 187.5 62 200 58 V 110 H 0 Z" fill="#15803D"/></g></g></svg>
  <div><div class="gro" style="font-size:22px;font-weight:700">Opening ${esc(t.title)}</div><div class="meta" style="font-size:15px;margin-top:6px">${t.type==='tv'&&e?`S${e.s} E${e.e} on `:'On '}${esc(s.name)}</div></div>
  <p class="note" style="max-width:300px">If ${esc(s.name)} doesn't open, check that its app is on your phone.</p>
  <button class="btn2" data-close style="width:auto;padding:0 28px">Back to Stream Surfer</button></div>`;
}
function sheetHtml(){
  const d=sheet;
  return `<div class="sheet" data-sheetbg><div role="dialog" aria-label="Add a show"><h2 style="font-size:20px">Add a show or movie</h2>
  <label class="field">Title<input id="ntitle" value="${esc(d.title||'')}" autocomplete="off"></label>
  <label class="field">Service<select id="nsvc">${SERVICES.map(s=>`<option value="${s.id}" ${s.id===d.svc?'selected':''}>${s.name}</option>`).join('')}</select></label>
  <label class="field">Type<select id="ntype"><option value="tv">TV show</option><option value="movie" ${d.type==='movie'?'selected':''}>Movie</option></select></label>
  <label class="field">Link (optional)<input id="nlink" type="url" inputmode="url" placeholder="Paste from the app's Share button" value="${esc(d.link||'')}"></label>
  <p id="nmsg" class="note"></p>
  <button class="btn" data-save>Add to my list</button><button class="btn2" data-cancel>Cancel</button></div></div>`;
}

/* ---------- render ---------- */
const app=document.getElementById('app');
function render(){
  if(!st.setup&&view!=='setup')view='setup';
  let h=view==='setup'?setupScreen():view==='show'?showScreen():view==='list'?listScreen():homeScreen();
  if(sheet)h+=sheetHtml();
  if(overlay)h+=overlayHtml();
  app.innerHTML=h;
  if(view==='home'){drawResults();const q=document.getElementById('q');if(q&&query){q.focus();q.setSelectionRange(q.value.length,q.value.length)}}
  if(view==='list')bindPull();
}
let backTo='home';
function go(v,id){if(v==='show'){backTo=view==='show'?backTo:view;showId=id}view=v;sheet=null;render();const s=app.querySelector('.scr');if(s)s.scrollTop=0}

app.addEventListener('click',ev=>{
  const el=ev.target.closest('[data-go],[data-svc],[data-done],[data-show],[data-play],[data-follow],[data-check],[data-adj],[data-close],[data-addown],[data-addlink],[data-save],[data-cancel],[data-sheetbg],[data-pick],[data-savekey],[data-clearkey]');
  if(!el)return;const d=el.dataset;
  if(d.play!==undefined){played(d.play);overlay=d.play;setTimeout(render,0);clearTimeout(window._ovt);window._ovt=setTimeout(()=>{overlay=null;render()},6000);return}
  if(d.go){if(d.go==='back')go(backTo);else go(d.go);return}
  if(d.svc){const i=st.svcs.indexOf(d.svc);i<0?st.svcs.push(d.svc):st.svcs.splice(i,1);save();render();return}
  if(d.pick){const t=byId(showId);t.svc=d.pick;const e=entry(t.id);if(e&&e.link&&(hostSvc(e.link)||{}).id!==d.pick)e.link='';save();render();return}
  if(d.savekey!==undefined){const v=(document.getElementById('tkey').value||'').trim();tmdbKey=v;try{v?localStorage.setItem(TKEY,v):localStorage.removeItem(TKEY)}catch(e){}
    document.getElementById('tmsg').textContent='Checking…';checkKey().then(loadSuggest).then(render);return}
  if(d.clearkey!==undefined){tmdbKey='';tmdbOk=null;suggest=[];try{localStorage.removeItem(TKEY)}catch(e){}render();return}
  if(d.done!==undefined){st.setup=true;save();go('home');loadSuggest().then(()=>{if(view==='home'&&!query)render()});return}
  if(d.show){go('show',d.show);return}
  if(d.follow!==undefined){const t=byId(showId);follow(t,!entry(t.id));render();return}
  if(d.check){checkOff(d.check);render();return}
  if(d.adj){const e=entry(showId),k=d.adj[0],n=+d.adj.slice(1);e[k]=Math.max(1,e[k]+n);if(k==='s'&&n>0)e.e=1;e.pct=0;e.touched=Date.now();save();render();return}
  if(d.close!==undefined){overlay=null;render();return}
  if(d.addown!==undefined){sheet={title:query.trim(),svc:st.svcs[0]||'netflix',type:'tv'};render();return}
  if(d.addlink!==undefined){const s=hostSvc(query);sheet={title:titleFromUrl(query),svc:s.id,type:/\/movies?\//.test(query)?'movie':'tv',link:query.trim()};render();return}
  if(d.cancel!==undefined||(d.sheetbg!==undefined&&ev.target===el)){sheet=null;render();return}
  if(d.save!==undefined){
    const title=document.getElementById('ntitle').value.trim(),svc=document.getElementById('nsvc').value,type=document.getElementById('ntype').value,link=document.getElementById('nlink').value.trim();
    const msg=document.getElementById('nmsg');
    if(!title){msg.textContent='Give it a title.';return}
    if(link&&(!okLink(link)||hostSvc(link).id!==svc)){msg.textContent='That link isn\'t a '+svcOf(svc).name+' link. Paste the link from the '+svcOf(svc).name+' app, or leave it empty.';return}
    const t={id:'u'+Date.now(),title,svc,type,genre:type==='movie'?'Movie':'Show',blurb:'',link:'',custom:true};
    follow(t,true);st.list[t.id].link=link;if(!st.svcs.includes(svc))st.svcs.push(svc);save();
    query='';sheet=null;go('show',t.id);return}
});
app.addEventListener('input',ev=>{
  const el=ev.target;
  if(el.id==='q'){query=el.value;webSearch(query.trim());drawResults();return}
  if(el.id==='pct'){const e=entry(showId);e.pct=+el.value;e.touched=Date.now();el.style.setProperty('--p',e.pct+'%');document.getElementById('pctv').textContent=e.pct+'% in';save();return}
});
app.addEventListener('change',ev=>{
  if(ev.target.id==='link'){const e=entry(showId),t=byId(showId),v=ev.target.value.trim(),m=document.getElementById('linkmsg');
    if(!v){e.link='';save();render();return}
    const s=hostSvc(v);
    if(!s){m.textContent='Paste an https link from one of your streaming apps.';return}
    if(s.id!==t.svc){m.textContent='That link is from '+s.name+', not '+svcOf(t.svc).name+'.';return}
    e.link=v;save();render()}
});

/* pull down on My list to refresh */
function bindPull(){
  const sc=document.getElementById('lscr'),pl=document.getElementById('pull'),pt=document.getElementById('pullt');if(!sc)return;
  let y0=null,dy=0;
  sc.addEventListener('touchstart',e=>{y0=sc.scrollTop<=0?e.touches[0].clientY:null;dy=0},{passive:true});
  sc.addEventListener('touchmove',e=>{if(y0===null)return;dy=Math.max(0,e.touches[0].clientY-y0);
    pl.style.transition='none';pl.style.transform=`translateY(${Math.min(0,dy-104)}px)`;pt.textContent=dy>90?'Let go to refresh':'Pull to refresh'},{passive:true});
  sc.addEventListener('touchend',()=>{if(y0===null)return;pl.style.transition='';
    if(dy>90){pt.textContent='Refreshing';pl.style.transform='translateY(0)';Promise.all([probe(),refreshAvailability(),loadSuggest()]).finally(render)}
    else pl.style.transform='translateY(-104px)';y0=null});
}

render();
probe();
checkKey().then(loadSuggest).then(()=>{if(view==='home'&&!query)render()});
}
