import type { Job } from './store.js';
import type { ResearchBrowser } from '../adapters/scraper/browser.js';

/** Called only while the request scheduler is idle. No challenge navigation. */
export async function resumeVerified(job:Job,browser:Pick<ResearchBrowser,'syncActions'|'ready'>,source:()=>unknown,search:()=>unknown){
  if(!['needs-action','partial'].includes(job.status))return false;
  browser.syncActions(job);
  if(job.action?.sessionId && await browser.ready(job)){
    job.events.push('Human verification completed; continuing the requested source in the retained session');
    await source();return true;
  }
  if(job.search?.status==='blocked' && job.search.action?.sessionId && await browser.ready(job,true)){
    job.events.push('Google verification completed; continuing the saved query in the retained session');
    await search();return true;
  }
  return false;
}
