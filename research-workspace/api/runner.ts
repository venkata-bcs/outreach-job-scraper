import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import { canonical, scopeReason, platform } from '../adapters/scraper/scope.js';
import { fetchWebsite, extractWebsite, NeedsAction } from '../adapters/scraper/website.js';
import type { FetchEnvelope } from '../../src/core/contracts/fetch-envelope.js';
import { ResearchStore, type Job } from './store.js';
import { extractResearchRecords,mergeRecords } from '../adapters/scraper/research-records.js';
import { sourceReason,linkedSources,approveSource } from '../adapters/scraper/source-scope.js';
import { profileEvidence } from '../adapters/scraper/profile-evidence.js';
import { mergeCandidates } from '../adapters/scraper/discovery.js';

export class ResearchRunner {
  readonly active=new Set<string>();
  constructor(readonly store:ResearchStore,readonly read:(job:Job,url:string)=>Promise<FetchEnvelope>=(_job,url)=>fetchWebsite(url),readonly yieldMs=100,readonly handoff?:(job:Job)=>Promise<unknown>){}
  checkpoint(job:Job){job.queue=this.store.counts(job.id);this.store.save(job);}
  async run(job:Job){
    if(this.active.has(job.id))return;
    this.active.add(job.id);job.status='running';delete job.control;
    try {
      while(true){
        if(job.control){job.status=job.control==='cancel'?'cancelled':'paused';job.stage='Saved; no further requests will start';break;}
        const url=this.store.next(job.id);if(!url){job.status=(this.store.counts(job.id).blocked??0)>0?'needs-action':job.sources.length?(Object.keys(job.errors).length?'partial':'complete'):'failed';job.stage='Scoped frontier drained; blocked/unresolved sources remain separate from profile completeness';break;}
        job.stage=`Reading source; ${job.sources.length} saved, ${this.store.counts(job.id).pending??0} queued`;this.checkpoint(job);
        try {
          let page:FetchEnvelope|undefined;
          for(let attempt=0;attempt<2;attempt++){
            job.attempts[url]=(job.attempts[url]??0)+1;this.checkpoint(job);
            try{page=await this.read(job,url);break;}catch(error){
              if(error instanceof NeedsAction || attempt===1 || /HTTP (400|404|410)|rejected|Private|scope limit|not an HTML/i.test(String(error)))throw error;
              job.events.push(`${url}: temporary failure; retrying once`);await new Promise(resolve=>setTimeout(resolve,500));
            }
          }
          if(!page)throw new Error('No readable page');
          // A public redirect does not automatically authorize a different company or account page.
          const seed=new URL(job.url),final=new URL(page.finalUrl);
          if(!job.sources.length && platform(job.url)==='website' && final.hostname.replace(/^www\./,'')===seed.hostname.replace(/^www\./,''))job.url=canonical(page.finalUrl);
          const reason=sourceReason(job,page.finalUrl);if(reason)throw new Error(`Redirect outside company scope: ${reason}`);
          const result=await extractWebsite(page);
          const profile=profileEvidence(String(page.rawBody),page.finalUrl);
          if(profile)result.findings.push(...profile.findings.filter(f=>!result.findings.some(old=>old.field===f.field && old.value===f.value)));
          job.records=mergeRecords(job.records??[],profile?.records??[]);
          job.records=mergeRecords(job.records??[],extractResearchRecords(page,{url:job.url,name:job.findings.find(f=>f.field==='name')?.value}));
          const $=load(String(page.rawBody));$('script,style,noscript').remove();
          const hash=createHash('sha256').update($('body').text().replace(/\s+/g,' ').trim() || String(page.rawBody)).digest('hex');
          const duplicate=this.store.duplicate(job.id,hash);
          if(!job.sources.some(s=>canonical(s.url)===canonical(page!.finalUrl)))job.sources.push({url:page.finalUrl,observedAt:new Date().toISOString(),title:result.title});
          const primary=!scopeReason(job.url,page.finalUrl);
          const findings=primary?result.findings:result.findings.filter(f=>['profile title','profile URL','profile headline','profile about'].includes(f.field));
          job.findings.push(...findings.filter(f=>!job.findings.some(old=>old.field===f.field && old.value===f.value && old.sourceUrl===f.sourceUrl)));
          if(primary){const linked=linkedSources(String(page.rawBody),page.finalUrl);job.candidates=mergeCandidates(job.candidates??[],linked);for(const candidate of linked)approveSource(job,candidate,'official-link');this.store.enqueue(job.id,linked.map(c=>c.url));}
          job.warnings.push(...result.warnings.filter(w=>!job.warnings.includes(w)));
          if(!duplicate){
            const accepted:string[]=[];
            for(const link of [...result.links,...result.continuation]){
              const candidate=canonical(link);const excluded=sourceReason(job,candidate);
              if(excluded){job.discoveryNotes??={};job.discoveryNotes[excluded]=(job.discoveryNotes[excluded]??0)+1;}else accepted.push(candidate);
            }
            this.store.enqueue(job.id,accepted);
          }else {job.discoveryNotes??={};job.discoveryNotes['Repeated content; expansion stopped']=(job.discoveryNotes['Repeated content; expansion stopped']??0)+1;}
          delete job.errors[url];if(job.blocked)delete job.blocked[url];if(job.action?.url===url)delete job.action;this.store.finish(job,url,'done',hash);
        }catch(error){
          const message=error instanceof Error?error.message:'Source failed';job.errors[url]=message;job.events.push(`${url}: ${message}`);
          if(error instanceof NeedsAction){
            job.blocked??={};job.blocked[url]=message;
            if(!job.action){job.action={url,reason:message};if(this.handoff)try{await this.handoff(job);}catch(handoffError){job.events.push(`Browser handoff unavailable: ${handoffError instanceof Error?handoffError.message:'unknown error'}`);}}
            this.store.finish(job,url,'blocked');continue;
          }
          this.store.finish(job,url,'failed');
        }
        this.checkpoint(job);
        // Yield each page, keeping request concurrency one and control actions responsive.
        await new Promise(resolve=>setTimeout(resolve,this.yieldMs));
      }
    }catch(error){job.status='failed';job.stage=error instanceof Error?error.message:'Research failed';}
    finally{
      if(job.control){job.status=job.control==='cancel'?'cancelled':'paused';job.stage='Saved; no further requests will start';}
      this.active.delete(job.id);this.checkpoint(job);
    }
  }
}
