import assert from 'node:assert/strict';
import { ResearchBrowser } from '../adapters/scraper/browser.js';
import { extractWebsite } from '../adapters/scraper/website.js';
import type { Job } from '../api/store.js';
const browser=await ResearchBrowser.create(true);
try{
 const job={id:'live-website-browser-check',url:'https://www.tinitiate.com/'} as Job;
 assert.equal(await browser.open(job),true);
 const rendered=await browser.read(job,job.url);const result=await extractWebsite(rendered);
 assert.ok(result.findings.length>0);
 console.log(JSON.stringify({source:job.url,transport:'Public-IP-pinned HTTPS proxy',render:'PASS',findings:result.findings.length,title:result.title}));
 await browser.close(job.id);
 const social={id:'live-public-social-check',url:'https://www.linkedin.com/company/microsoft'} as Job;
 try{
  const allowed=await browser.open(social);
  if(allowed){const profile=await browser.read(social,social.url);const facts=await extractWebsite(profile);console.log(JSON.stringify({source:social.url,status:'Public rendered profile readable',findings:facts.findings.length,title:facts.title,authenticatedAccess:'NOT TESTED'}));}
  else console.log(JSON.stringify({source:social.url,status:'Needs human action or access denied',reason:social.action?.reason,authenticatedAccess:'NOT TESTED'}));
 }catch(error){console.log(JSON.stringify({source:social.url,status:'INACCESSIBLE in this environment',reason:error instanceof Error?error.message:'Browser read failed',authenticatedAccess:'NOT TESTED'}));}
}finally{await browser.closeAll();}
