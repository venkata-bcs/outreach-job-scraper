import { describe,it,expect,vi } from 'vitest';
import { ResearchBrowser } from '../adapters/scraper/browser.js';
import { resolvePublicIPv4,extractWebsite,NeedsAction } from '../adapters/scraper/website.js';
import type { Job } from '../api/store.js';
import { createServer } from 'node:net';
import { ResearchStore } from '../api/store.js';
import { ResearchRunner } from '../api/runner.js';
import { discoverCompany } from '../api/discovery-runner.js';
import { resumeVerified } from '../api/continuation.js';

describe('secured browser handoff',()=>{
 it('prevents Chromium from bypassing the proxy to connect to loopback',async()=>{
  const browser=await ResearchBrowser.create(true);let connections=0;
  const listener=createServer(socket=>{connections++;socket.destroy();});await new Promise<void>(resolve=>listener.listen(0,'127.0.0.1',resolve));
  try{const address=listener.address();if(!address || typeof address==='string')throw Error('Test listener unavailable');const session=await browser.manager.create();const resources=await browser.manager.acquire(session.sessionId);await expect(resources.page.goto(`https://127.0.0.1:${address.port}`,{timeout:3000})).rejects.toThrow();const denied=await resources.context.request.get(`https://127.0.0.1:${address.port}`,{timeout:3000});expect(denied.status()).toBe(403);await denied.dispose();expect(connections).toBe(0);}finally{await browser.closeAll();await new Promise<void>(resolve=>listener.close(()=>resolve()));}
 },10000);
 it('rejects private DNS answers and mixed public/private answers before connecting',async()=>{
  await expect(resolvePublicIPv4('public-name.example',async()=>[{address:'10.0.0.1',family:4}])).rejects.toThrow('rejected');
  await expect(resolvePublicIPv4('rebind.example',async()=>[{address:'1.1.1.1',family:4},{address:'127.0.0.1',family:4}])).rejects.toThrow('rejected');
  expect(await resolvePublicIPv4('public.example',async()=>[{address:'1.1.1.1',family:4}])).toBe('1.1.1.1');
 });
 it('pauses on login and inspects the exact profile in the same session after human completion',async()=>{
  const browser=await ResearchBrowser.create(true);
  const target='https://www.linkedin.com/company/research-fixture';
  const job={id:'fixture-handoff',url:target} as Job;
  const original=browser.manager.create.bind(browser.manager);
  vi.spyOn(browser.manager,'create').mockImplementation(async()=>{
    const info=await original();const resources=await browser.manager.acquire(info.sessionId);
    await resources.context.route('https://www.linkedin.com/**',route=>route.fulfill({contentType:'text/html',body:'<html><title>Sign in</title><body><h1>Sign in to continue</h1><form><input type="password"><button>Sign in</button></form></body></html>'}));
    return info;
  });
  try{
    expect(await browser.open(job)).toBe(false);expect(job.action?.sessionId).toBeTruthy();
    const resources=await browser.manager.acquire(job.action!.sessionId!);
    await resources.context.addCookies([{name:'fixture-session',value:'test-only',url:target}]);
    await resources.page.setContent(`<html><title>Fixture business | LinkedIn</title><body><h1>Fixture business</h1><p>${'Published professional business services. '.repeat(100)}</p><script type="application/ld+json">{"@type":"Organization","name":"Platform owner","url":"https://www.linkedin.com"}</script></body></html>`);
    const navigate=vi.spyOn(resources.page,'goto');
    const page=await browser.read(job,target);const result=await extractWebsite(page);
    expect(navigate).not.toHaveBeenCalled();expect((await resources.context.cookies()).some(c=>c.name==='fixture-session')).toBe(true);
    expect(result.findings.some(f=>f.value==='Platform owner')).toBe(false);
    expect(result.findings.some(f=>f.field==='profile title' && f.value==='Fixture business')).toBe(true);
    expect(page.finalUrl).toBe(target);
    await browser.close(job.id);await expect(browser.read(job,target)).rejects.toBeInstanceOf(NeedsAction);
  }finally{await browser.closeAll();}
 },20000);
 it('holds a human handoff beyond the old TTL, then expires after release',async()=>{
  const browser=await ResearchBrowser.create(true,1500);const target='https://www.linkedin.com/company/expiry-fixture';const job={id:'fixture-expiry',url:target} as Job;
  const original=browser.manager.create.bind(browser.manager);
  vi.spyOn(browser.manager,'create').mockImplementation(async()=>{const info=await original();const resources=await browser.manager.acquire(info.sessionId);await resources.context.route('https://www.linkedin.com/**',route=>route.fulfill({contentType:'text/html',body:'<title>Sign in</title><body><h1>Sign in to continue</h1><form><input type="password"><button>Sign in</button></form></body>'}));return info;});
  try{await browser.open(job);const id=job.action!.sessionId!;const now=Date.now();const clock=vi.spyOn(Date,'now').mockReturnValue(now+60_000);try{expect(await browser.manager.sweepExpired()).toBe(0);expect((await browser.manager.acquire(id)).info.held).toBe(true);browser.syncActions(job);expect(job.action?.sessionId).toBe(id);expect(job.action?.expiresAt).toBeUndefined();await browser.manager.retain(id,false);clock.mockReturnValue(now+62_000);await expect(browser.read(job,target)).rejects.toThrow('unavailable or expired');expect(browser.manager.size).toBe(0);}finally{clock.mockRestore();}}finally{await browser.closeAll();}
 },15000);
 it('reopening and switching protected sources preserves each context; login redirect resumes exact profile and saves sourced results',async()=>{
  const browser=await ResearchBrowser.create(true);const store=new ResearchStore(':memory:');
  const target='https://www.linkedin.com/company/retained-fixture',other='https://x.com/retainedfixture';
  const job:Job={id:'retained-sources',url:target,status:'queued',stage:'Queued',createdAt:new Date().toISOString(),sources:[],findings:[],errors:{},events:[],warnings:[],attempts:{},approvedSources:[{url:other,relation:'reviewed',sourceUrl:target,subtree:true}]};
  let authenticated=false;
  const original=browser.manager.create.bind(browser.manager);const create=vi.spyOn(browser.manager,'create').mockImplementation(async()=>{
    const info=await original();const r=await browser.manager.acquire(info.sessionId);
    await r.context.route('https://**/*',route=>route.fulfill({contentType:'text/html',body:authenticated && route.request().url().startsWith(target)?`<html><title>Retained Business | LinkedIn</title><body><h1>Retained Business</h1><p>${'Published professional services and business research. '.repeat(40)}</p></body></html>`:'<html><title>Sign in</title><body><h1>Sign in to continue</h1><form><input type="password"><button>Sign in</button></form></body></html>'}));
    return info;
  });
  try{
    await browser.open(job);const id=job.action!.sessionId!;const r=await browser.manager.acquire(id);
    await r.context.addCookies([{name:'fixture-auth',value:'fixture-only',url:target}]);
    const goto=vi.spyOn(r.page,'goto');expect(await browser.open(job)).toBe(false);expect(job.action!.sessionId).toBe(id);expect(goto).not.toHaveBeenCalled();expect(create).toHaveBeenCalledTimes(1);
    job.action={url:other,reason:'Other protected source'};await browser.open(job);expect(browser.manager.has(id)).toBe(true);expect(job.action.sessionId).not.toBe(id);
    job.action={url:target,reason:'Return to existing source'};await browser.open(job);expect(job.action.sessionId).toBe(id);expect(create).toHaveBeenCalledTimes(2);
    // Controlled fixture simulates the human login landing on a private feed.
    authenticated=true;const popup=await r.context.newPage();await popup.goto('https://www.linkedin.com/feed/');await popup.setContent(`<title>Fixture feed</title><body><h1>Private feed</h1><p>${'Fixture account data must never be saved. '.repeat(50)}</p></body>`);
    expect(await browser.ready(job)).toBe(true);expect((await browser.manager.acquire(id)).page).toBe(popup);
    job.status='needs-action';store.enqueue(job.id,[target]);expect(await resumeVerified(job,browser,()=>new ResearchRunner(store,(j,url)=>browser.read(j,url),0).run(job),()=>{throw Error('Wrong continuation');})).toBe(true);
    expect(job.status).toBe('complete');expect(job.sources.map(s=>s.url)).toEqual([target]);expect(job.findings.some(f=>f.value==='Retained Business')).toBe(true);expect(JSON.stringify(job)).not.toContain('Private feed');expect(job.findings.every(f=>f.sourceUrl===target)).toBe(true);
    expect((await r.context.cookies()).some(c=>c.name==='fixture-auth')).toBe(true);expect(browser.manager.has(id)).toBe(true);expect((await browser.manager.acquire(id)).info.held).toBe(false);
    expect(store.jobs()[0]?.findings).toEqual(job.findings);
  }finally{store.close();await browser.closeAll();}
 },25000);
 it('continues the same Google handoff after regional verification and persists candidates with real query provenance',async()=>{
  const browser=await ResearchBrowser.create(true);const store=new ResearchStore(':memory:');const query='Fixture business official company website';
  const job:Job={id:'regional-search',url:'https://www.google.com/search?q=Fixture',input:{kind:'name',value:'Fixture business'},status:'discovering',stage:'Search',createdAt:new Date().toISOString(),sources:[],findings:[],errors:{},events:[],warnings:[],attempts:{},search:{queries:[query],index:0,status:'pending',checked:[]}};
  const original=browser.manager.create.bind(browser.manager);const create=vi.spyOn(browser.manager,'create').mockImplementation(async()=>{
    const info=await original();const r=await browser.manager.acquire(info.sessionId);
    vi.spyOn(r.context.request,'get').mockResolvedValue({status:()=>302,headers:()=>({location:'https://business.example/about'}),dispose:async()=>{}} as any);
    await r.context.route('https://**/*',route=>route.fulfill({contentType:'text/html',body:route.request().url().includes('google.co.in')?`<html><title>Fixture search results</title><body><main><input type="file" hidden><a href="/goto?url=opaque-fixture"><h3>Fixture business</h3></a><p>${'Published search result snippet. '.repeat(50)}</p></main></body></html>`:'<html><title>Verify you are human</title><body><h1>Complete the CAPTCHA to continue</h1><iframe src="https://www.google.com/recaptcha/api2/anchor"></iframe></body></html>'}));return info;
  });
  try{
    await discoverCompany(job,(j,q)=>browser.search(j,q),j=>store.save(j));expect(job.search?.status).toBe('blocked');expect(job.search?.index).toBe(0);const id=job.search!.action!.sessionId!;const r=await browser.manager.acquire(id);const goto=vi.spyOn(r.page,'goto');
    await discoverCompany(job,(j,q)=>browser.search(j,q),j=>store.save(j));expect(job.search?.action?.sessionId).toBe(id);expect(goto).not.toHaveBeenCalled();expect(await browser.ready(job,true)).toBe(false);
    // Test-only handoff completion; this does not solve a real CAPTCHA.
    await r.page.goto('https://www.google.co.in/search?q='+encodeURIComponent(query));goto.mockClear();expect(await browser.ready(job,true)).toBe(true);
    job.status='needs-action';expect(await resumeVerified(job,browser,()=>{throw Error('Wrong continuation');},()=>discoverCompany(job,(j,q)=>browser.search(j,q),j=>store.save(j)))).toBe(true);expect(goto).not.toHaveBeenCalled();expect(create).toHaveBeenCalledTimes(1);expect(r.context.request.get).toHaveBeenCalledWith('https://www.google.co.in/goto?url=opaque-fixture',{maxRedirects:0,timeout:10_000});expect(job.search?.status).toBe('complete');expect(job.search?.checked[0]?.url).toContain('google.co.in');expect(job.search?.action).toBeUndefined();expect(job.candidates?.[0]?.url).toBe('https://business.example/about');expect(store.jobs()[0]?.candidates?.[0]?.evidence[0]?.sourceUrl).toContain('google.co.in');
  }finally{store.close();await browser.closeAll();}
 },20000);

 it('retains the context when OAuth closes the original tab',async()=>{
  const browser=await ResearchBrowser.create(true);
  try{const info=await browser.manager.create();await browser.manager.retain(info.sessionId);const initial=await browser.manager.acquire(info.sessionId);const popup=await initial.context.newPage();await popup.setContent('<title>Completed login fixture</title><body>Completed</body>');await initial.page.close();const resumed=await browser.manager.acquire(info.sessionId);expect(resumed.context).toBe(initial.context);expect(resumed.browser).toBe(initial.browser);expect(resumed.page).toBe(popup);expect(browser.manager.has(info.sessionId)).toBe(true);}finally{await browser.closeAll();}
 },10000);

});
