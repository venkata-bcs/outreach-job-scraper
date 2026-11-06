import { describe,it,expect } from 'vitest';
import { extractResearchRecords,mergeRecords,publishedDate } from '../adapters/scraper/research-records.js';
import type { FetchEnvelope } from '../../src/core/contracts/fetch-envelope.js';
const envelope=(data:unknown,url='https://company.example/careers/engineer'):FetchEnvelope=>{const html=`<body><script type="application/ld+json">${JSON.stringify(data)}</script></body>`;return{requestedUrl:url,finalUrl:url,redirects:[],statusCode:200,headers:{'content-type':'text/html'},rawBody:html,bodyBytes:html.length,bodyTruncated:false,fetchDurationMs:0};};
const company={url:'https://company.example',name:'Example Co'};
const now=new Date('2026-11-03T12:00:00Z');
const job={ '@type':'JobPosting',title:'Senior engineer',description:'Build public tools with Python and React.',hiringOrganization:{name:'Example Co',url:company.url},jobLocation:{address:{addressLocality:'Hyderabad'}},jobLocationType:'TELECOMMUTE',experienceRequirements:'5 years',skills:'Python',datePosted:'2024-01-05',validThrough:'2024-04-01',url:'https://company.example/apply/1'};
describe('evidenced research records',()=>{
 it('collects external product cards and signed professional roles while treating an undated careers statement as unknown status',()=>{
  const html='<main><section><h2>Our Products</h2><a href="https://product.example"><h3>ResearchKit</h3><p>Published product description</p></a></section><p>Nothing open today, but we read speculative applications.</p><p>Ada Example</p><p>Founder · Example Co</p></main>';
  const page={...envelope({}),rawBody:html};const records=extractResearchRecords(page,company,now);expect(records.some(r=>r.kind==='product' && r.title==='ResearchKit' && r.details.url==='https://product.example/')).toBe(true);expect(records.some(r=>r.kind==='person' && r.title==='Ada Example')).toBe(true);expect(records.find(r=>r.title==='Careers page status statement')?.status).toBe('unknown');
 });
 it('keeps publication dates separate, marks expired hiring closed and technologies as hiring requirements',()=>{
  const records=extractResearchRecords(envelope(job),company,now);const hiring=records.find(r=>r.kind==='hiring')!;
  expect(hiring.publishedAt).toBe('2024-01-05');expect(hiring.evidence[0]?.observedAt).toBe(now.toISOString());expect(hiring.status).toBe('closed');expect(hiring.temporal).toBe('historical');expect(hiring.details.workplace).toBe('remote');expect(records.find(r=>r.title==='Python')?.technologyContext).toBe('hiring requirement');
 });
 it('does not label a future-expiry or undated page active and rejects invalid dates',()=>{
  const records=extractResearchRecords(envelope({...job,datePosted:undefined,validThrough:'2027-01-01'}),company,now);const hiring=records.find(r=>r.kind==='hiring')!;expect(hiring.status).toBe('unknown');expect(hiring.publishedAt).toBeUndefined();expect(hiring.temporal).toBe('undated');expect(publishedDate('2026-02-30')).toBeUndefined();expect(publishedDate('yesterday')).toBeUndefined();
  expect(publishedDate('23 October, 2026')).toBe('2026-10-23');expect(publishedDate('October 23rd, 2026')).toBe('2026-10-23');
 });
 it('deduplicates reposts while retaining source evidence and excludes another employer',()=>{
  const a=extractResearchRecords(envelope(job),company,now);const b=extractResearchRecords(envelope(job,'https://jobs.example/job/1'),company,now);const merged=mergeRecords(a,b);expect(merged.filter(r=>r.kind==='hiring')).toHaveLength(1);expect(merged.find(r=>r.kind==='hiring')?.evidence).toHaveLength(2);
  expect(extractResearchRecords(envelope({...job,hiringOrganization:{name:'Other Co',url:'https://other.example'}}),company,now)).toEqual([]);
 });
 it('does not claim an undated project is ongoing or a project technology is confirmed deployed',()=>{
  const records=extractResearchRecords(envelope({'@type':'Project',name:'Migration case study',description:'Published case study discusses Kubernetes and AWS.'}),company,now);expect(records.find(r=>r.kind==='project')?.temporal).toBe('undated');expect(records.find(r=>r.title==='AWS')?.details.context).toContain('not independently verified');
 });
 it('does not attribute visible external-product testimonials as parent-company people',()=>{
  const html='<main><p>Client Example</p><p>CEO · Other company</p></main>';const page={...envelope({},'https://product.example/'),rawBody:html};expect(extractResearchRecords(page,company,now).filter(r=>r.kind==='person')).toEqual([]);
 });
});
