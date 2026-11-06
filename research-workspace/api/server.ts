import { createServer } from 'node:http';
import { mkdir, readFile, readdir, rename } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { publicUrl } from '../adapters/scraper/website.js';
import { canonical, platform, scopeReason } from '../adapters/scraper/scope.js';
import { ResearchStore, type Job } from './store.js';
import { ResearchRunner } from './runner.js';
import { ResearchBrowser } from '../adapters/scraper/browser.js';
import { discoverCompany } from './discovery-runner.js';
import { approveSource } from '../adapters/scraper/source-scope.js';
import { resumeVerified } from './continuation.js';

const data=fileURLToPath(new URL('../data/',import.meta.url));await mkdir(data,{recursive:true});
const store=new ResearchStore(`${data}/research.sqlite`);
const jobs=new Map(store.jobs().map(job=>[job.id,job]));
// Import previous snapshots once. Preserve originals; isolate unreadable records.
for(const file of await readdir(data))if(/^[\w-]+\.json$/.test(file)){
  try{
    const job=JSON.parse(await readFile(`${data}/${file}`,'utf8')) as Job;
    if(!job.id || !job.url || !Array.isArray(job.sources) || !Array.isArray(job.findings))throw Error('Invalid record');
    if(jobs.has(job.id))continue;
    job.errors={};job.events=[];job.attempts??={};job.warnings??=[];
    store.enqueue(job.id,[...(job.visited??[]),...(job.frontier??[]),...(job.failedUrls??[])].map(canonical));
    for(const url of job.visited??[])store.state(job.id,canonical(url),'done');
    for(const url of job.failedUrls??[])store.state(job.id,canonical(url),'failed');
    if(job.limitReached)job.status='paused';
    delete job.frontier;delete job.visited;delete job.failedUrls;delete job.maxPages;delete job.limitReached;
    store.save(job);jobs.set(job.id,job);
  }catch{await rename(`${data}/${file}`,`${data}/${file}.quarantined`);console.warn(`Quarantined invalid saved record: ${file}`);}
}
for(const job of jobs.values()){
  job.errors??={};job.events??=[];job.attempts??={};
  if(['running','queued','opening-browser'].includes(job.status)){job.status='paused';job.stage='Server restarted; resume the saved queue or reopen the browser';}
  if(job.action?.sessionId){delete job.action.sessionId;delete job.action.expiresAt;job.action.reason='Browser session ended with server restart; open a new session';}
  if(job.search?.action){delete job.search.action;job.search.status='blocked';job.search.error='Search browser session ended with server restart; retry to open a new session';}
  if(job.status==='discovering'){job.status='paused';job.stage='Search interrupted by restart; retry the saved query';}
  job.queue=store.counts(job.id);store.save(job);
}
const browser=await ResearchBrowser.create();
const runner=new ResearchRunner(store,(job,url)=>browser.read(job,url),100,job=>browser.open(job));
const opening=new Set<string>();
const discovering=new Set<string>();
function search(job:Job){
  discovering.add(job.id);job.status='discovering';delete job.control;runner.checkpoint(job);
  void discoverCompany(job,(j,q)=>browser.search(j,q),j=>runner.checkpoint(j)).finally(async()=>{
    if(job.control)job.status=job.control==='cancel'?'cancelled':'paused';
    else job.status=(store.counts(job.id).blocked??0)>0?'needs-action':job.sources.length?(job.search?.status==='blocked' || Object.keys(job.errors).length?'partial':'complete'):(job.search?.status==='blocked'?'needs-action':'needs-review');
    job.stage=job.search?.status==='blocked'?'Google access blocked; source evidence and candidates retained':job.sources.length?'Search pass finished; unresolved candidates require review':'Select the intended company website from search candidates';
    if(job.control==='cancel')await browser.closeSearch(job.id);
    discovering.delete(job.id);runner.checkpoint(job);
  });
}
function start(job:Job){void runner.run(job).finally(async()=>{
  if(job.status==='cancelled'){await browser.close(job.id);await browser.closeSearch(job.id);browser.syncActions(job);runner.checkpoint(job);}
  if(!job.control && !['cancelled','paused'].includes(job.status) && job.input?.kind==='url' && !job.search)search(job);
});}
function continueSource(job:Job){
  const target=canonical(job.action?.url??job.url);
  // Resume only this verified source. Other blocked sources keep their handoffs.
  store.enqueue(job.id,[target]);store.state(job.id,target,'pending');
  delete job.control;job.status='queued';runner.checkpoint(job);start(job);
}
let checking=false;
const completionTimer=setInterval(()=>{void (async()=>{
  if(checking || runner.active.size || opening.size || discovering.size)return;
  checking=true;
  try{for(const job of jobs.values()){
    if(await resumeVerified(job,browser,()=>continueSource(job),()=>search(job)))break;
  }}finally{checking=false;}
})();},5000);completionTimer.unref();
const expiryTimer=setInterval(()=>{void browser.manager.sweepExpired();},30_000);expiryTimer.unref();
const port=Number(process.env.RESEARCH_PORT??4188);
const server=createServer(async(req,res)=>{
  res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self'; img-src 'none'; frame-ancestors 'none'; base-uri 'none'");res.setHeader('X-Content-Type-Options','nosniff');
  const send=(status:number,body:unknown)=>{res.writeHead(status,{'content-type':'application/json; charset=utf-8','cache-control':'no-store'});res.end(JSON.stringify(body));};
  try{
    const requestUrl=new URL(req.url!,'http://localhost'),path=requestUrl.pathname;
    if(req.method==='POST' && req.headers.origin && req.headers.origin!==`http://${req.headers.host}`)return send(403,{error:'Origin rejected'});
    if(req.method==='POST' && path==='/api/jobs'){
      let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,{error:'Input too large'});}
      const input=JSON.parse(body);const name=typeof input.name==='string'?input.name.trim():'';
      if(!input.url && (name.length<2 || name.length>200))return send(400,{error:'Enter a public company URL or a company name (2-200 characters)'});
      const domain=input.domain?publicUrl('https://'+String(input.domain).replace(/^https:\/\//,'')).hostname:undefined;
      const url=input.url?canonical(publicUrl(input.url).href):'https://www.google.com/search?q='+encodeURIComponent(name);
      if(platform(url)!=='website' && scopeReason(url,url))return send(400,{error:'Enter a supported company/professional profile URL; homepages, feeds and account pages are unsupported'});
      if(runner.active.size || opening.size || discovering.size || [...jobs.values()].some(j=>j.status==='queued'))return send(409,{error:'A run is active; pause it before starting another'});
      const job:Job={id:randomUUID(),url,status:'queued',stage:'Queued',sources:[],findings:[],warnings:[],errors:{},events:[],attempts:{},createdAt:new Date().toISOString()};
      job.input=input.url?{kind:'url',value:url}:{kind:'name',value:name,domain,locality:typeof input.locality==='string'?input.locality.slice(0,200):undefined};
      if(!input.url && domain)job.candidates=[{url:canonical('https://'+domain),title:domain,snippet:'User-supplied domain hint; confirm the company association before research',kind:'website',match:'unresolved',evidence:[{sourceUrl:'https://'+domain,observedAt:new Date().toISOString(),reason:'User-supplied hint, not fetched or independently verified'}]}];
      jobs.set(job.id,job);if(input.url)store.enqueue(job.id,[url]);runner.checkpoint(job);send(202,job);if(input.url)start(job);else search(job);return;
    }
    const discoveryAction=path.match(/^\/api\/jobs\/([\w-]+)\/(discover|select-company|search-continue)$/);
    if(req.method==='POST' && discoveryAction){
      const job=jobs.get(discoveryAction[1]!);if(!job)return send(404,{error:'Run not found'});
      if(checking || runner.active.size || opening.size || discovering.size)return send(409,{error:'A request is active; pause or wait before changing discovery'});
      if(job.status==='cancelled')return send(400,{error:'Run is cancelled'});
      if(discoveryAction[2]==='select-company'){
        let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,{error:'Input too large'});}
        const url=canonical(JSON.parse(body).url);const candidate=job.candidates?.find(c=>c.url===url);
        if(!candidate || ['social','hiring'].includes(candidate.kind))return send(400,{error:'Select a website candidate from this run; social/job sources are reviewed separately'});
        candidate.match='reviewed';candidate.evidence.push({sourceUrl:url,observedAt:new Date().toISOString(),reason:'User explicitly selected this company website; identity still subject to source evidence'});
        await browser.closeSearch(job.id);
        job.companyName=job.input?.value;job.input={kind:'url',value:url};job.url=url;delete job.search;store.enqueue(job.id,[url]);job.status='queued';runner.checkpoint(job);send(202,job);start(job);return;
      }
      send(202,job);search(job);return;
    }
    const review=path.match(/^\/api\/jobs\/([\w-]+)\/candidates\/review$/);
    if(req.method==='POST' && review){
      const job=jobs.get(review[1]!);if(!job)return send(404,{error:'Run not found'});
      if(runner.active.size || discovering.size || opening.size)return send(409,{error:'A source is active; wait or pause first'});
      if(job.status==='cancelled')return send(400,{error:'Run is cancelled'});
      let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,{error:'Input too large'});}
      const url=canonical(JSON.parse(body).url),candidate=job.candidates?.find(c=>c.url===url);if(!candidate)return send(400,{error:'Candidate not found in this run'});
      candidate.match='reviewed';candidate.evidence.push({sourceUrl:url,observedAt:new Date().toISOString(),reason:'User reviewed company association and requested this source'});approveSource(job,candidate,'reviewed');store.enqueue(job.id,[url]);job.status='queued';runner.checkpoint(job);send(202,job);start(job);return;
    }
    const browserAction=path.match(/^\/api\/jobs\/([\w-]+)\/browser\/(open|continue|close)$/);
    if(req.method==='POST' && browserAction){
      const job=jobs.get(browserAction[1]!);if(!job)return send(404,{error:'Run not found'});
      if(checking || runner.active.size || opening.size || discovering.size)return send(409,{error:'Wait for the current request or pause the active run'});
      if(job.status==='cancelled')return send(400,{error:'Run is cancelled; start a new run'});
      if(browserAction[2]==='close'){
        await browser.close(job.id);if(job.action){delete job.action.sessionId;delete job.action.expiresAt;job.action.reason='Browser closed; saved work retained';}
        job.status='paused';job.stage='Browser closed; open a new session to continue protected sources';runner.checkpoint(job);return send(200,job);
      }
      if(browserAction[2]==='continue' && !job.action?.sessionId)return send(400,{error:'Browser session unavailable or expired; open a new session'});
      opening.add(job.id);
      try{
        if(browserAction[2]==='open'){
          let body='';for await(const chunk of req){body+=chunk;if(body.length>4096)return send(413,{error:'Input too large'});}
          if(body){const url=canonical(JSON.parse(body).url);if(!job.blocked?.[url])return send(400,{error:'Select a blocked source from this run'});job.action={url,reason:job.blocked[url]!};}
          job.status='opening-browser';job.stage='Opening secured Chromium';runner.checkpoint(job);
          const ready=await browser.open(job);
          if(!ready){job.status='needs-action';job.stage='Complete login or CAPTCHA in the browser, then continue';runner.checkpoint(job);return send(200,job);}
        }
        delete job.control;job.status='queued';runner.checkpoint(job);send(202,job);continueSource(job);return;
      }catch(error){
        job.status='needs-action';job.stage=error instanceof Error?error.message:'Browser unavailable';runner.checkpoint(job);return send(400,{error:job.stage});
      }finally{opening.delete(job.id);}
    }
    const action=path.match(/^\/api\/jobs\/([\w-]+)\/(resume|pause|cancel)$/);
    if(req.method==='POST' && action){
      const job=jobs.get(action[1]!);if(!job)return send(404,{error:'Run not found'});
      if(opening.size)return send(409,{error:'Browser opening; wait for it to finish before controlling the run'});
      if(discovering.has(job.id) && action[2]!=='resume'){job.control=action[2]==='cancel'?'cancel':'pause';return send(202,job);}
      if(action[2]==='resume'){
        if(runner.active.size || discovering.size || [...jobs.values()].some(j=>j.status==='queued'))return send(409,{error:'A run is active'});
        if(job.status==='cancelled')return send(400,{error:'Cancelled run retained for review; start a new run'});
        store.resume(job.id);if(!store.next(job.id))return send(400,{error:'No pending or failed sources'});
        job.status='queued';delete job.control;runner.checkpoint(job);send(202,job);start(job);return;
      }
      const control=action[2]==='cancel'?'cancel':'pause';
      if(runner.active.has(job.id)){job.control=control;return send(202,{...job,stage:'Stopping after the current request'});}
      if(control==='cancel'){await browser.close(job.id);await browser.closeSearch(job.id);browser.syncActions(job);}
      job.status=control==='cancel'?'cancelled':'paused';job.stage='Saved; no further requests will start';runner.checkpoint(job);return send(200,job);
    }
    if(req.method==='GET' && path==='/api/jobs'){
      const offset=Math.max(0,Number(requestUrl.searchParams.get('offset'))||0);
      return send(200,[...jobs.values()].reverse().slice(offset,offset+50).map(j=>({id:j.id,url:j.url,label:j.findings.find(f=>f.field==='name')?.value||j.companyName||j.input?.value||j.url,status:j.status,createdAt:j.createdAt,sourceCount:j.sources.length,findingCount:j.findings.length,recordCount:j.records?.length??0,queue:store.counts(j.id)})));
    }
    if(req.method==='GET' && /^\/api\/jobs\/[\w-]+$/.test(path)){
      const job=jobs.get(path.split('/').pop()!);
      if(job){job.queue=store.counts(job.id);browser.syncActions(job);}
      return send(job?200:404,job??{error:'Run not found'});
    }
    const assets:Record<string,string>={'/app.js':'app.js','/styles.css':'styles.css'};
    if(req.method==='GET' && (path==='/' || /^\/(jobs|companies)\/[\w-]+$/.test(path) || assets[path])){
      const file=assets[path]??'index.html';res.writeHead(200,{'content-type':file.endsWith('.js')?'text/javascript; charset=utf-8':file.endsWith('.css')?'text/css':'text/html; charset=utf-8'});res.end(await readFile(new URL(`../web/${file}`,import.meta.url)));return;
    }
    send(404,{error:'Not found'});
  }catch(error){send(400,{error:error instanceof Error?error.message:'Request failed'});}
});
server.listen(port,'127.0.0.1',()=>console.log(`Research workspace: http://127.0.0.1:${port}`));
async function shutdown(){clearInterval(expiryTimer);clearInterval(completionTimer);await browser.closeAll();server.close();store.close();process.exit(0);}
process.once('SIGINT',()=>{void shutdown();});process.once('SIGTERM',()=>{void shutdown();});
