const {chromium}=require('playwright');
const {get}=require('node:http');const fs=require('node:fs');const assert=require('node:assert/strict');
const read=url=>new Promise((resolve,reject)=>{const req=get(url,res=>{let b='';res.on('data',v=>b+=v);res.on('end',()=>res.statusCode===200?resolve(b):reject(Error('HTTP '+res.statusCode)));});req.setTimeout(4000,()=>req.destroy(Error('timeout')));req.on('error',reject);});
(async()=>{
 const artifactDir=require('node:path').resolve('research-workspace/data/verification');fs.mkdirSync(artifactDir,{recursive:true});
 let base;for(const port of [4188,4190]){try{await read(`http://127.0.0.1:${port}/`);base=`http://127.0.0.1:${port}`;break;}catch{}}assert.ok(base,'No existing server responds');
 const browser=await chromium.launch({headless:true});try{
 const page=await browser.newPage({viewport:{width:1280,height:900}});const errors=[];page.on('pageerror',e=>errors.push(e.message));
 const id='cdd13b02-ff3a-4169-8ad8-73a1ddcb6c4b';const before=JSON.parse(await read(base+'/api/jobs/'+id));
 await page.goto(base+'/companies/'+id);await page.locator('#overview table').waitFor();
 assert.ok((await page.locator('#people').innerText()).includes('Founder'));
 assert.ok(!(await page.locator('#people').innerText()).includes('Not found in checked sources.'));
 const products=await page.locator('#projects').innerText();assert.ok(products.includes('AI-powered email outreach'));assert.ok(products.includes('ReferralStack'));
 const people=await page.locator('#people').innerText();for(const name of ['OpenInApp','Adof Games','Free Paisa','txtBrowser'])assert.ok(people.includes(name),name+' missing');
 assert.equal(await page.locator('#people > .summary-table-wrap').first().locator('tbody > tr').count()>0,true);
 assert.ok((await page.locator('#hiring').innerText()).includes('2026-10-23'));
 await page.locator('#overview').scrollIntoViewIfNeeded();await page.screenshot({path:artifactDir+'/company-summary-desktop.png'});
 const proof=page.locator('#overview details').first();await proof.locator('summary').click();assert.ok(await proof.evaluate(n=>n.open));await page.waitForTimeout(2500);assert.ok(await page.locator('#overview details').first().evaluate(n=>n.open),'polling collapsed evidence');
 await page.setViewportSize({width:390,height:844});await page.locator('#people').scrollIntoViewIfNeeded();assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);await page.screenshot({path:artifactDir+'/company-summary-mobile.png'});
 const after=JSON.parse(await read(base+'/api/jobs/'+id));for(const key of ['findings','records','sources'])assert.deepEqual(after[key],before[key],key+' changed');
 await page.goto(base+'/companies/2b6dc24e-e218-4def-a6d5-d5cf3648820b');await page.locator('#overview table').waitFor();assert.ok((await page.locator('#overview').innerText()).includes('info@kimball-house.com'));assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false);
 assert.deepEqual(errors,[]);console.log(JSON.stringify({base,outbox:'PASS',restaurant:'PASS',mobile:'PASS',evidenceAcrossPoll:'PASS',savedDataUnchanged:'PASS',errors}));
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1});

