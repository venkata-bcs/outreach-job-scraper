import { describe,it,expect } from 'vitest';
import { ResearchRunner } from '../api/runner.js';
import { ResearchStore,type Job } from '../api/store.js';
import { linkedSources,sourceReason,approveSource } from '../adapters/scraper/source-scope.js';
import { NeedsAction } from '../adapters/scraper/website.js';
import type { FetchEnvelope } from '../../src/core/contracts/fetch-envelope.js';
const job=():Job=>({id:'multi-test',url:'https://company.example/',status:'queued',stage:'',createdAt:new Date().toISOString(),sources:[],findings:[],warnings:[],errors:{},events:[],attempts:{}});
const page=(url:string,html:string):FetchEnvelope=>({requestedUrl:url,finalUrl:url,redirects:[],statusCode:200,headers:{'content-type':'text/html'},rawBody:html,bodyBytes:html.length,bodyTruncated:false,fetchDurationMs:0});
describe('company scoped multi-source research',()=>{
 it('discovers published product links and a corporate careers subdomain without following arbitrary partners',()=>{
  const j=job();const linked=linkedSources('<section><h2>Our Products</h2><a href="https://product.example"><h3>ResearchKit</h3></a></section><a href="https://careers.company.example">Careers</a><a href="https://partner.example">Partner</a>',j.url);expect(linked.map(c=>c.url)).toEqual(['https://product.example/','https://careers.company.example/']);for(const c of linked)approveSource(j,c,'official-link');expect(sourceReason(j,'https://product.example/unrelated')).toBeTruthy();expect(sourceReason(j,'https://careers.company.example/roles/engineer')).toBeUndefined();
 });
 it('accepts linked profiles and company job-board prefixes without authorizing unrelated profiles',()=>{
  const j=job(),linked=linkedSources('<a href="https://www.linkedin.com/company/our-company">Profile</a><a href="https://jobs.ashbyhq.com/our-company">Jobs</a><a href="https://unrelated.example">Partner</a>',j.url);expect(linked).toHaveLength(2);for(const candidate of linked)approveSource(j,candidate,'official-link');
  expect(sourceReason(j,'https://www.linkedin.com/company/our-company/about')).toBeUndefined();expect(sourceReason(j,'https://www.linkedin.com/company/other')).toBeTruthy();expect(sourceReason(j,'https://jobs.ashbyhq.com/our-company/job1')).toBeUndefined();expect(sourceReason(j,'https://jobs.ashbyhq.com/other/job1')).toBeTruthy();
 });
 it('continues independent company sources while a social source waits for human action',async()=>{
  const j=job(),store=new ResearchStore(':memory:');store.enqueue(j.id,[j.url]);
  const runner=new ResearchRunner(store,async(_j,url)=>{if(url.includes('linkedin.com'))throw new NeedsAction('LOGIN_REQUIRED',url);return page(url,`<html><title>Company ${url}</title><body><h1>Company ${url}</h1><p>${'Public business services information. '.repeat(50)}</p>${url===j.url?'<a href="https://www.linkedin.com/company/our-company">Social</a><a href="/careers/engineering">Engineering</a>':''}</body></html>`);},0);
  await runner.run(j);expect(j.status).toBe('needs-action');expect(j.sources.some(s=>s.url.endsWith('/careers/engineering'))).toBe(true);expect(j.sources).toHaveLength(2);expect(j.blocked?.['https://www.linkedin.com/company/our-company']).toBe('LOGIN_REQUIRED');expect(store.counts(j.id)).toEqual({blocked:1,done:2});store.close();
 });
});
