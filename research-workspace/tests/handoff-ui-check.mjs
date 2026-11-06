import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const root=process.env.RESEARCH_BASE_URL??'http://127.0.0.1:4188';
const browser=await chromium.launch({headless:true});
try{
 const page=await browser.newPage();const errors=[];page.on('pageerror',error=>errors.push(error.message));
 await page.goto(root);await page.getByLabel('Company website URL').fill('https://www.linkedin.com/company/microsoft');await page.getByRole('button',{name:'Start research'}).click();
 await page.waitForURL('**/jobs/*');await page.getByRole('heading',{name:'Human browser action'}).waitFor();
 await page.getByRole('button',{name:'Open browser / render page',exact:true}).waitFor();
 const id=page.url().split('/').pop();const job=await(await page.request.get(root+'/api/jobs/'+id)).json();
 assert.equal(job.status,'needs-action');assert.equal(job.url,'https://www.linkedin.com/company/microsoft');assert.equal(job.findings.length,0);assert.equal(job.sources.length,0);
 await page.getByRole('button',{name:'Cancel research',exact:true}).click();await page.getByText('CANCELLED',{exact:true}).waitFor();
 assert.equal((await(await page.request.get(root+'/api/jobs/'+id)).json()).status,'cancelled');assert.deepEqual(errors,[]);
 console.log(JSON.stringify({id,directProfilePath:'PASS',needsActionUI:'PASS',noShellFacts:'PASS',cancellation:'PASS',pageErrors:errors,liveLogin:'NOT TESTED'}));
}finally{await browser.close();}
