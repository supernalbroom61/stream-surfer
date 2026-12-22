// Builds catalog.json: what's streaming on the 8 services in one region, with each title's
// page on its service where Wikidata knows it. Runs on a schedule (GitHub Actions or a home server).
// Needs TMDB_KEY in the environment. The key never goes into the app or the repo.
import {writeFileSync} from 'node:fs';
const KEY=process.env.TMDB_KEY, REGION=process.env.REGION||'US', OUT=process.env.OUT||'catalog.json';
const TV_PAGES=+process.env.TV_PAGES||5, MOVIE_PAGES=+process.env.MOVIE_PAGES||3;
if(!KEY){console.log('No TMDB_KEY set, skipping.');process.exit(0)}
const SVC={netflix:{re:/netflix/i,hosts:['netflix.com']},hbomax:{re:/\bhbo\b|^max\b/i,hosts:['hbomax.com','max.com','hbo.com']},
 hulu:{re:/hulu/i,hosts:['hulu.com']},peacock:{re:/peacock/i,hosts:['peacocktv.com']},
 prime:{re:/amazon prime|prime video/i,hosts:['primevideo.com','amazon.com']},appletv:{re:/apple tv/i,hosts:['tv.apple.com']},
 paramount:{re:/paramount/i,hosts:['paramountplus.com']},crunchyroll:{re:/crunchyroll/i,hosts:['crunchyroll.com']}};
const UA={'User-Agent':'StreamSurferCatalog/1.0 (personal project)'};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function get(url,headers={},tries=3){
  for(let i=0;i<tries;i++){const r=await fetch(url,{headers:{accept:'application/json',...headers}});
    if(r.ok)return r.json();if(r.status===429||r.status>=500){await sleep(1500*(i+1));continue}throw new Error(r.status+' '+url.replace(KEY,'KEY'))}
  throw new Error('gave up '+url.replace(KEY,'KEY'));
}
const bearer=KEY.length>60;
const tmdb=(path,p={})=>{const u=new URL('https://api.themoviedb.org/3'+path);for(const[k,v]of Object.entries(p))u.searchParams.set(k,v);
  if(!bearer)u.searchParams.set('api_key',KEY);return get(u.toString(),bearer?{Authorization:'Bearer '+KEY}:{})};
async function pool(items,n,fn){const out=[];let i=0;await Promise.all(Array.from({length:n},async()=>{while(i<items.length){const k=i++;try{out[k]=await fn(items[k])}catch(e){out[k]=null}}}));return out}
const hostOk=(url,svc)=>{try{const u=new URL(url);const h=u.hostname.replace(/^www\./,'');return u.protocol==='https:'&&SVC[svc].hosts.some(x=>h===x||h.endsWith('.'+x))}catch(e){return false}};

// 1. TMDB provider ids for each service in this region (matched by name, not hard-coded)
const ids={};
for(const type of ['tv','movie']){const js=await tmdb(`/watch/providers/${type}`,{watch_region:REGION});
  for(const p of js.results||[])for(const [s,v] of Object.entries(SVC))if(v.re.test(p.provider_name))(ids[s]??=new Set()).add(p.provider_id)}
// Genre names
const genres={};for(const type of ['tv','movie']){const js=await tmdb(`/genre/${type}/list`,{language:'en-US'});for(const g of js.genres||[])genres[g.id]=g.name}
// 2. Popular titles streaming on each service
const titles=new Map();
for(const s of Object.keys(SVC)){if(!ids[s])continue;const pid=[...ids[s]].join('|');
  for(const [type,pages] of [['tv',TV_PAGES],['movie',MOVIE_PAGES]])for(let page=1;page<=pages;page++){
    const js=await tmdb(`/discover/${type}`,{watch_region:REGION,with_watch_providers:pid,with_watch_monetization_types:'flatrate|ads',sort_by:'popularity.desc',page,language:'en-US'});
    for(const r of js.results||[]){const id=`tm${type}${r.id}`;const t=titles.get(id)||{id,tmdb:r.id,type,title:r.name||r.title,
        year:(r.first_air_date||r.release_date||'').slice(0,4),blurb:(r.overview||'').slice(0,240),
        poster:r.poster_path?'https://image.tmdb.org/t/p/w342'+r.poster_path:'',pop:r.popularity||0,genres:(r.genre_ids||[]).map(g=>genres[g]).filter(Boolean).slice(0,3),svcs:[],links:{}};
      if(!t.svcs.includes(s))t.svcs.push(s);titles.set(id,t)}
    if((js.total_pages||1)<=page)break}}
const list=[...titles.values()].sort((a,b)=>b.pop-a.pop);
// Trending this week, kept only where we know which of the 8 services has it
const trending=[];for(const type of ['tv','movie'])for(const page of [1,2]){try{const js=await tmdb(`/trending/${type}/week`,{page,language:'en-US'});
  for(const r of js.results||[]){const id=`tm${type}${r.id}`;if(titles.has(id))trending.push([r.popularity||0,id])}}catch(e){}}
const trendIds=trending.sort((a,b)=>b[0]-a[0]).map(x=>x[1]).filter((v,i,a)=>a.indexOf(v)===i).slice(0,40);
console.log(list.length,'titles');
// 3. Wikidata ids from TMDB, then each title's page on its services from Wikidata's external ids
await pool(list,8,async t=>{const js=await tmdb(`/${t.type}/${t.tmdb}/external_ids`);t.wd=js.wikidata_id||''});
const wd=list.filter(t=>t.wd),claims={};
for(let i=0;i<wd.length;i+=50){const q=wd.slice(i,i+50).map(t=>t.wd).join('|');
  try{const js=await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${q}&props=claims&format=json`,UA);Object.assign(claims,js.entities||{})}catch(e){console.log('wikidata',e.message)}
  await sleep(300)}
const pids=new Set();
for(const e of Object.values(claims))for(const [pid,cs] of Object.entries(e.claims||{}))if(cs[0]?.mainsnak?.datatype==='external-id')pids.add(pid);
const fmt={};const pl=[...pids];
for(let i=0;i<pl.length;i+=50){try{const js=await get(`https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${pl.slice(i,i+50).join('|')}&props=claims&format=json`,UA);
  for(const [pid,e] of Object.entries(js.entities||{})){const f=(e.claims?.P1630||[]).map(c=>c.mainsnak?.datavalue?.value).filter(v=>typeof v==='string');if(f.length)fmt[pid]=f}}catch(e){console.log('wikidata props',e.message)}
  await sleep(300)}
let linked=0;
for(const t of wd){const e=claims[t.wd];if(!e)continue;
  for(const [pid,cs] of Object.entries(e.claims||{})){const f=fmt[pid];if(!f)continue;
    for(const c of cs){const v=c.mainsnak?.datavalue?.value;if(typeof v!=='string')continue;
      for(const pat of f){const url=pat.replace('$1',encodeURIComponent(v).replace(/%2F/g,'/'));
        for(const s of t.svcs)if(!t.links[s]&&hostOk(url,s))t.links[s]=url}}}
  if(Object.keys(t.links).length)linked++}
console.log(linked,'titles with an exact link');
const out={region:REGION,generated:new Date().toISOString(),trending:trendIds,
  titles:list.map(({id,type,title,year,blurb,poster,genres,svcs,links})=>({id,type,title,year,blurb,poster,genres,genre:genres[0]||(type==='movie'?'Movie':'Show'),svcs,links}))};
writeFileSync(OUT,JSON.stringify(out));
const per={};for(const t of list)for(const s of t.svcs){per[s]=per[s]||{n:0,exact:0};per[s].n++;if(t.links[s])per[s].exact++}
console.log(JSON.stringify(per));
