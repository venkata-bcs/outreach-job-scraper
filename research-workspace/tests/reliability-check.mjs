import assert from 'node:assert/strict';
const root=process.env.RESEARCH_BASE_URL??'http://127.0.0.1:4188';
const post=async(path)=>{const response=await fetch(root+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({url:'https://company-research-check.invalid'})});assert.equal(response.status,202);return response.json();};
async function finish(id){
 for(let count=0;count<100;count++){
  const job=await(await fetch(root+'/api/jobs/'+id)).json();
  if(!['queued','running'].includes(job.status))return job;
  await new Promise(resolve=>setTimeout(resolve,200));
 }
 throw Error('Job did not finish within 20 seconds');
}
const job=await post('/api/jobs');const failed=await finish(job.id);
assert.equal(failed.status,'failed');assert.equal(failed.sources.length,0);assert.equal(failed.findings.length,0);
assert.equal(failed.attempts[failed.url],2);assert.equal(failed.queue.failed,1);
await post('/api/jobs/'+job.id+'/resume');const resumed=await finish(job.id);
assert.equal(resumed.status,'failed');assert.equal(resumed.attempts[resumed.url],4);assert.equal(Object.keys(resumed.errors).length,1);assert.ok(resumed.events.length>=2);
console.log(JSON.stringify({id:job.id,failureStatus:'PASS',boundedRetry:'PASS',manualResume:'PASS',noFabricatedResults:'PASS'}));
