import { BrowserSessionManager } from '../../../src/browser-session/browser-session-manager.js';
import { BrowserSessionError } from '../../../src/browser-session/browser-session-error.js';
import { PlaywrightRenderer } from '../../../src/browser/playwright-renderer.js';
import { BrowserRenderError } from '../../../src/core/contracts/browser/browser-render-error.js';
import { PageStateClassifier } from '../../../src/page-state/page-state-classifier.js';
import type { FetchEnvelope } from '../../../src/core/contracts/fetch-envelope.js';
import type { Job } from '../../api/store.js';
import { createBrowserProxy } from './browser-proxy.js';
import { canonical,platform } from './scope.js';
import { fetchWebsite,NeedsAction,publicUrl } from './website.js';
import { parseGoogleResults,isGoogleSearchUrl,hasGoogleResults,googleResultRedirects } from './discovery.js';
import { profileEvidence } from './profile-evidence.js';
import { sourceReason } from './source-scope.js';

class PrivateEvidenceRenderer extends PlaywrightRenderer {
  override render(url:string,options:Parameters<PlaywrightRenderer['render']>[1]={}){
    return super.render(url,{...options,recoverSoftInterstitial:false,network:{enabled:false}});
  }
}

export class ResearchBrowser {
  private readonly sessions=new Map<string,string>();
  private readonly targets=new Map<string,string>();
  private constructor(readonly proxy:Awaited<ReturnType<typeof createBrowserProxy>>,readonly manager:BrowserSessionManager){}
  static async create(headless=false,ttlMs?:number){
    const proxy=await createBrowserProxy();
    return new ResearchBrowser(proxy,new BrowserSessionManager({headless,ttlMs,maxSessions:8,contextOptions:{proxy:{server:proxy.url,bypass:'<-loopback>'},serviceWorkers:'block',acceptDownloads:false},launchArgs:['--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp']}));
  }
  private key(job:Job,url:string){return job.id+':source:'+(platform(url)==='website'?new URL(url).origin:platform(url));}
  private async session(key:string,create:boolean){
    let id=this.sessions.get(key);
    if(id)try{return await this.manager.acquire(id);}catch(error){
      if(!(error instanceof BrowserSessionError))throw error;
      this.sessions.delete(key);this.targets.delete(id);id=undefined;
    }
    if(!create)return undefined;
    const info=await this.manager.create();this.sessions.set(key,info.sessionId);
    return this.manager.acquire(info.sessionId);
  }
  private render(id:string,url:string,navigation:'CURRENT_PAGE'|'NAVIGATE',normal=false){
    return new PrivateEvidenceRenderer({sessionManager:this.manager}).render(url,{timeoutMs:30_000,settleTimeMs:500,requireNormalContent:normal,browserSession:{sessionId:id,navigation}});
  }
  async open(job:Job){
    const url=publicUrl(job.action?.url??job.url).href;
    const resources=(await this.session(this.key(job,url),true))!,id=resources.info.sessionId;
    // Reopening the SAME handoff only brings it forward. Never reload a challenge
    // or destroy its authenticated context when the human asks to see it again.
    const navigation=this.targets.get(id)===canonical(url)?'CURRENT_PAGE':'NAVIGATE';
    this.targets.set(id,canonical(url));
    await this.manager.retain(id);
    job.action={url,reason:'Checking the retained browser',sessionId:id};
    try{
      const rendered=await this.render(id,url,navigation);
      const ready=rendered.pageState?.final.state==='NORMAL_CONTENT' && !sourceReason(job,rendered.finalUrl);
      job.action.reason=ready?'Requested source is ready':rendered.pageState?.final.state==='NORMAL_CONTENT'?'Login redirected away from the requested profile; continue to recheck the target in this session':rendered.pageState?.final.state??'Browser content not ready';
      return ready;
    }finally{await this.manager.restoreWindow(id);}
  }
  async search(job:Job,query:string){
    const key=job.id+':search',url='https://www.google.com/search?q='+encodeURIComponent(query);
    const resources=(await this.session(key,true))!,id=resources.info.sessionId;
    await this.manager.retain(id);
    const current=resources.page.url();
    // A pending handoff stays on its current page, including regional redirects.
    // Only a NEW query navigates. Repeated Continue cannot reset verification.
    const sameQuery=this.targets.get(id)===url || isGoogleSearchUrl(current,query);
    this.targets.set(id,url);
    if(job.search)job.search.action={url,reason:'Checking Google results in the retained session',sessionId:id};
    const rendered=await this.render(id,url,sameQuery?'CURRENT_PAGE':'NAVIGATE');
    const state=rendered.pageState?.final.state;
    if(state!=='NORMAL_CONTENT' || !isGoogleSearchUrl(rendered.finalUrl,query) || !hasGoogleResults(rendered.html,rendered.finalUrl)){
      const reason=state!=='NORMAL_CONTENT'?state??'Search content not ready':!isGoogleSearchUrl(rendered.finalUrl,query)?'Verification has not returned to results for the requested query':'Search results have not loaded';
      if(job.search)job.search.action={url,reason,sessionId:id};
      await this.manager.restoreWindow(id);throw new NeedsAction('Google: '+reason,url);
    }
    const resolved:Record<string,string>={};const redirects=googleResultRedirects(rendered.html,rendered.finalUrl);
    for(const redirect of redirects)try{
      // Context API uses the same secured proxy/cookies. Never follow the
      // destination here: validate the 3xx Location as a research lead only.
      const response=await resources.context.request.get(redirect,{maxRedirects:0,timeout:10_000});
      try{if(response.status()>=300 && response.status()<400 && response.headers().location)resolved[redirect]=publicUrl(new URL(response.headers().location!,redirect).href).href;}finally{await response.dispose();}
    }catch{job.events?.push('A Google result redirect could not be resolved; no destination guessed');}
    const candidates=parseGoogleResults(rendered.html,rendered.finalUrl,job.input?.kind==='name'?undefined:job.url,resolved);
    if(redirects.length && !candidates.length)throw new Error('Google results are visible, but result destinations could not be resolved; retained session preserved');
    if(job.search)delete job.search.action;
    await this.manager.retain(id,false);
    return {url:rendered.finalUrl,candidates};
  }
  /** Read only the current page while the human owns it; never reload a challenge. */
  async ready(job:Job,search=false){
    const action=search?job.search?.action:job.action;
    if(!action?.sessionId)return false;
    try{
      let resources=await this.manager.acquire(action.sessionId);
      // A social/OAuth login can complete in a popup while its original tab
      // still displays a login dialog. Inspect only eligible same-provider
      // pages, then let read() return to the exact approved profile.
      for(const page of resources.context.pages().slice().reverse()){
        if(page===resources.page || page.isClosed())continue;
        const url=page.url();if(!url.startsWith('https:'))continue;
        const eligible=search?isGoogleSearchUrl(url,new URL(action.url).searchParams.get('q')!):!sourceReason(job,url) || (platform(action.url)!=='website' && platform(action.url)===platform(url) && !/\/(?:login|signin|authwall|checkpoint|challenge|uas)(?:[/?]|$)/i.test(new URL(url).pathname));
        if(!eligible)continue;
        const html=await page.content();
        if((await new PageStateClassifier().classify(html,url)).state!=='NORMAL_CONTENT' || (search && !hasGoogleResults(html,url)))continue;
        await this.manager.adoptPage(action.sessionId,page);resources=await this.manager.acquire(action.sessionId);break;
      }
      const current=resources.page.url();if(!current.startsWith('https:'))return false;
      const rendered=await this.render(action.sessionId,current,'CURRENT_PAGE');
      if(rendered.pageState?.final.state!=='NORMAL_CONTENT')return false;
      if(search){const query=new URL(action.url).searchParams.get('q')!;return isGoogleSearchUrl(rendered.finalUrl,query) && hasGoogleResults(rendered.html,rendered.finalUrl);}
      // After login, a platform may land on a feed. Signal readiness to the
      // runner, which navigates back to the exact target before any extraction.
      return (!sourceReason(job,rendered.finalUrl) && (platform(action.url)==='website' || !!profileEvidence(rendered.html,rendered.finalUrl))) || (!!sourceReason(job,rendered.finalUrl) && platform(action.url)!=='website' && platform(action.url)===platform(rendered.finalUrl) && !/\/(?:login|signin|authwall|checkpoint|challenge|uas)(?:[/?]|$)/i.test(new URL(rendered.finalUrl).pathname));
    }catch{return false;}
  }
  /** Refresh stale action metadata without declaring an active held session expired. */
  syncActions(job:Job){
    for(const action of [job.action,job.search?.action])if(action?.sessionId){
      try{const info=this.manager.getInfo(action.sessionId);if(!info.held && info.expiresAt<=Date.now())throw Error('expired');if(info.held)delete action.expiresAt;else action.expiresAt=info.expiresAt;}
      catch{delete action.sessionId;delete action.expiresAt;action.reason='Browser session unavailable or expired; saved evidence retained';}
    }
  }
  async read(job:Job,url:string):Promise<FetchEnvelope>{
    const resources=await this.session(this.key(job,url),false);
    if(!resources){
      if(platform(url)!=='website' || job.action?.url===url)throw new NeedsAction('Browser session unavailable or expired; open a session for this source',url);
      return fetchWebsite(url);
    }
    const id=resources.info.sessionId;
    try{
      await this.manager.retain(id);
      // Never extract a feed/inbox reached after login. Return to the exact
      // target in the SAME context, preserving cookies and browser storage.
      const current=resources.page.url();
      const navigation=current.startsWith('https:') && canonical(current)===canonical(url)?'CURRENT_PAGE':'NAVIGATE';
      const rendered=await this.render(id,url,navigation,true);
      const reason=sourceReason(job,rendered.finalUrl);if(reason)throw new NeedsAction(`Returned outside the requested company/profile: ${reason}`,url);
      if(platform(url)!=='website' && !profileEvidence(rendered.html,rendered.finalUrl))throw new NeedsAction('Requested profile content is still loading or its layout is unsupported; retained session kept open',url);
      if(Buffer.byteLength(rendered.html)>2_000_000)throw new Error('Rendered page exceeds 2 MB evidence limit');
      await this.manager.retain(id,false);
      return {requestedUrl:url,finalUrl:rendered.finalUrl,redirects:[],statusCode:200,headers:{'content-type':'text/html; charset=utf-8'},rawBody:rendered.html,bodyBytes:Buffer.byteLength(rendered.html),bodyTruncated:false,fetchDurationMs:0};
    }catch(error){
      const reason=error instanceof BrowserRenderError?error.pageState??error.code:error instanceof Error?error.message:'Browser request failed';
      job.action={url,reason,sessionId:id};
      if(error instanceof NeedsAction)throw error;
      if(error instanceof BrowserRenderError)throw new NeedsAction(reason,url);
      throw error;
    }
  }
  async close(jobId:string){for(const [key,id] of this.sessions)if(key.startsWith(jobId+':source:')){this.sessions.delete(key);this.targets.delete(id);await this.manager.close(id);}}
  async closeSearch(jobId:string){const key=jobId+':search',id=this.sessions.get(key);this.sessions.delete(key);if(id){this.targets.delete(id);await this.manager.close(id);}}
  async closeAll(){await this.manager.closeAll();await this.proxy.close();}
}
