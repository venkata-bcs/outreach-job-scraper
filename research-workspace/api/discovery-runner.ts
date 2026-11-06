import type { Job } from './store.js';
import { mergeCandidates,searchQueries } from '../adapters/scraper/discovery.js';
import type { Candidate } from '../adapters/scraper/discovery.js';
export async function discoverCompany(job:Job,search:(job:Job,query:string)=>Promise<{url:string;candidates:Candidate[]}>,save:(job:Job)=>void){
  const name=job.companyName || job.findings.find(f=>f.field==='name')?.value || (job.input?.kind==='name'?job.input.value:new URL(job.url).hostname.replace(/^www\./,''));
  const domain=job.input?.kind==='name'?job.input.domain:new URL(job.url).hostname;
  job.search??={queries:searchQueries(name,domain,job.input?.locality),index:0,status:'pending',checked:[]};
  job.search.status='running';save(job);
  while(job.search.index<job.search.queries.length){
    if(job.control){job.search.status='pending';save(job);return;}
    const query=job.search.queries[job.search.index]!;job.stage=`Searching Google: ${query}`;save(job);
    try{
      const result=await search(job,query);job.candidates=mergeCandidates(job.candidates??[],result.candidates);
      job.search.checked.push({query,url:result.url,observedAt:new Date().toISOString(),count:result.candidates.length});
      job.search.index++;delete job.search.error;save(job);
      await new Promise(resolve=>setTimeout(resolve,500));
    }catch(error){job.search.status='blocked';job.search.error=error instanceof Error?error.message:'Search failed';save(job);return;}
  }
  job.search.status='complete';save(job);
}
