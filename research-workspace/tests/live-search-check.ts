import { ResearchBrowser } from '../adapters/scraper/browser.js';
import type { Job } from '../api/store.js';
const browser=await ResearchBrowser.create(true);
const job:Job={id:'live-google-search-check',url:'https://outbox.vc/',status:'queued',stage:'Search check',createdAt:new Date().toISOString(),sources:[],findings:[],warnings:[],events:[],errors:{},attempts:{},input:{kind:'url',value:'https://outbox.vc/'},search:{queries:['Outbox outbox.vc projects careers'],index:0,status:'running',checked:[]}};
try{
 const result=await browser.search(job,job.search!.queries[0]!);
 console.log(JSON.stringify({status:'READABLE',url:result.url,candidates:result.candidates.map(c=>({url:c.url,match:c.match,kind:c.kind})),note:'Search results are leads, not verified company facts'}));
}catch(error){
 console.log(JSON.stringify({status:'BLOCKED',reason:error instanceof Error?error.message:'Search unavailable',handoff:!!job.search?.action,note:'No substitute results generated; live search coverage remains incomplete'}));
}finally{await browser.closeAll();}
