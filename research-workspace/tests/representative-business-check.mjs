import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir,writeFile } from 'node:fs/promises';
const root=process.env.RESEARCH_BASE_URL??'http://127.0.0.1:4190';
const target=process.env.RESEARCH_TEST_URL,expected=process.env.RESEARCH_EXPECT_NAME;
assert.ok(target && expected,'Set RESEARCH_TEST_URL and RESEARCH_EXPECT_NAME to the chosen live business');
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(root);await page.getByLabel('Company website URL').fill(target);await page.getByRole('button',{name:'Start research',exact:true}).click();await page.waitForURL('**/jobs/*');
 const id=page.url().split('/').pop();let job;const deadline=Date.now()+180_000;
 do{job=await(await page.request.get(root+'/api/jobs/'+id)).json();if(!['queued','running','discovering','opening-browser'].includes(job.status))break;await new Promise(resolve=>setTimeout(resolve,500));}while(Date.now()<deadline);
 assert.ok(!['queued','running','discovering','opening-browser'].includes(job.status),'Run still processing');
 assert.ok(job.sources.length>=2,'Expected multiple readable pages');assert.ok(job.findings.length>0,'Expected actual sourced findings');
 assert.ok(job.findings.every(f=>job.sources.some(s=>s.url===f.sourceUrl)),'Every finding must refer to a saved source');
 await page.goto(root+'/companies/'+id);await page.getByRole('heading',{name:expected,exact:true}).waitFor();
 for(const title of ['Overview','People & Contacts','Products & Projects','Recent Activity','Hiring','Social Profiles','Sources & Coverage'])await page.getByRole('heading',{name:title,exact:true}).waitFor();
 await page.reload();await page.getByRole('heading',{name:expected,exact:true}).waitFor();const after=await(await page.request.get(root+'/api/jobs/'+id)).json();assert.deepEqual(after.sources,job.sources);assert.deepEqual(after.findings,job.findings);assert.deepEqual(after.records,job.records);
 await mkdir('research-workspace/data/verification',{recursive:true});await page.screenshot({path:'research-workspace/data/verification/representative-desktop.png'});await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:'research-workspace/data/verification/representative-mobile.png'});assert.deepEqual(errors,[]);
 const result={id,input:target,company:expected,status:job.status,sources:job.sources.length,findings:job.findings.length,uniqueFacts:new Set(job.findings.map(f=>f.field+'|'+f.value)).size,records:job.records?.length??0,recordKinds:[...new Set((job.records??[]).map(r=>r.kind))],sourceUrls:job.sources.map(s=>s.url),blocked:job.blocked??{},errors:job.errors,search:job.search?.status,refresh:'PASS',sections:'PASS',mobile:'PASS',pageErrors:errors};
 await writeFile('research-workspace/data/verification/representative-result.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
}finally{await browser.close();}
