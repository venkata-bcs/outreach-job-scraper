import { chromium } from 'playwright';
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
const root=process.env.RESEARCH_BASE_URL??'http://127.0.0.1:4188';
const browser=await chromium.launch({headless:true});
try {
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.goto(root);await page.getByLabel('Company website URL').fill('https://www.tinitiate.com');await page.getByRole('button',{name:'Start research'}).click();
 await page.waitForURL('**/jobs/*');
 await page.getByRole('link',{name:'View company details'}).waitFor({timeout:120_000});
 const id=page.url().split('/').pop();
 await page.getByRole('link',{name:'View company details'}).click();await page.waitForURL('**/companies/*');
 await page.getByRole('heading',{name:'Published company information'}).waitFor();
 await page.getByRole('heading',{name:'Tinitiate Technologies',exact:true}).waitFor();
 const before=await (await page.request.get(root+'/api/jobs/'+id)).json();assert.ok(before.sources.length>0);assert.ok(before.findings.length>0);
 await page.reload();await page.getByRole('heading',{name:'Published company information'}).waitFor();
 const after=await (await page.request.get(root+'/api/jobs/'+id)).json();assert.deepEqual(after,before);
 await mkdir('research-workspace/data/verification',{recursive:true});
 await page.screenshot({path:'research-workspace/data/verification/company-desktop.png',fullPage:true});
 await page.screenshot({path:'research-workspace/data/verification/company-viewport.png'});
 await page.setViewportSize({width:390,height:844});await page.screenshot({path:'research-workspace/data/verification/company-mobile.png',fullPage:true});
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 const invalid=await page.request.post(root+'/api/jobs',{data:{url:'https://127.0.0.1'}});assert.equal(invalid.status(),400);
 assert.deepEqual(errors,[]);
 console.log(JSON.stringify({id,status:after.status,sources:after.sources.length,findings:after.findings.length,refresh:'PASS',mobileOverflow:'PASS',invalidUrl:'PASS',pageErrors:errors}));
} finally {await browser.close();}
