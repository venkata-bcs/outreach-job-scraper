import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const root=process.env.RESEARCH_BASE_URL??'http://127.0.0.1:4190';const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(root);
 await page.getByLabel('Input type').selectOption('name');await page.getByLabel('Company name',{exact:true}).fill('Outbox');await page.getByLabel('Known domain',{exact:false}).fill('outbox.vc');
 const jobs=await(await page.request.get(root+'/api/jobs')).json();const job=jobs.find(j=>j.sourceCount>0 && j.url.includes('tinitiate.com'));assert.ok(job);
 await page.goto(root+'/companies/'+job.id);await page.getByRole('heading',{name:'Published company information',exact:true}).waitFor();
 for(const title of ['Overview','People & Contacts','Products & Projects','Recent Activity','Hiring','Social Profiles','Sources & Coverage'])await page.getByRole('heading',{name:title,exact:true}).waitFor();
 await page.getByText(/unique facts/).waitFor();await page.setViewportSize({width:390,height:844});assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);assert.deepEqual(errors,[]);
 await page.screenshot({path:'research-workspace/data/verification/details-sections-mobile.png'});
 console.log(JSON.stringify({id:job.id,inputModes:'PASS',sevenSections:'PASS',counts:'PASS',mobile:'PASS',pageErrors:errors,note:'Uses preserved real saved results; does not establish new extraction coverage'}));
}finally{await browser.close();}
