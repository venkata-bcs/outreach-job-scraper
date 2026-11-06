import { describe,it,expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import { ResearchStore,type Job } from '../api/store.js';
import { ResearchRunner } from '../api/runner.js';
import { canonical,scopeReason } from '../adapters/scraper/scope.js';
import type { FetchEnvelope } from '../../src/core/contracts/fetch-envelope.js';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { unlink } from 'node:fs/promises';
const page=(url:string,html:string):FetchEnvelope=>({requestedUrl:url,finalUrl:url,redirects:[],statusCode:200,headers:{'content-type':'text/html'},rawBody:html,bodyBytes:html.length,bodyTruncated:false,fetchDurationMs:0});
const job=():Job=>({id:randomUUID(),url:'https://example.com/',status:'queued',stage:'Queued',sources:[],findings:[],warnings:[],errors:{},events:[],attempts:{},createdAt:new Date().toISOString()});
describe('durable scoped research',()=>{
 it('restores all pending queue entries across database reopen',async()=>{
  const path=join(tmpdir(),`research-queue-${randomUUID()}.sqlite`);let store=new ResearchStore(path);const j=job();
  try{store.enqueue(j.id,Array.from({length:150},(_,i)=>'https://example.com/'+i));store.save(j);store.close();store=new ResearchStore(path);expect(store.counts(j.id).pending).toBe(150);expect(store.jobs()[0]?.id).toBe(j.id);expect(store.next(j.id)).toBe('https://example.com/0');}finally{store.close();for(const suffix of ['','-wal','-shm'])await unlink(path+suffix).catch(()=>{});}
 });
 it('drains more than 100 discovered URLs and more than 12 pages without dropped entries',async()=>{
  const store=new ResearchStore(':memory:');const j=job();store.enqueue(j.id,[j.url]);
  const runner=new ResearchRunner(store,async(_j,url)=>page(url,`<html><title>Business ${url}</title><body><h1>Business ${url}</h1><p>Published company services and contact information for this unique page.</p>${url===j.url?Array.from({length:110},(_,i)=>`<a href="/service/${i}">Service ${i}</a>`).join(''):''}</body></html>`),0);
  await runner.run(j);expect(j.status).toBe('complete');expect(j.sources).toHaveLength(111);expect(store.counts(j.id)).toEqual({done:111});store.close();
 },15000);
 it('pauses between requests, resumes pending work, and clears recovered errors while retaining history',async()=>{
  const store=new ResearchStore(':memory:');const j=job();store.enqueue(j.id,[j.url]);let failed=true;
  const runner=new ResearchRunner(store,async(_j,url)=>{if(failed)throw Error('HTTP 404');j.control='pause';return page(url,'<title>Company</title><body><h1>Published company</h1><p>'+('Professional services and public company information. '.repeat(50))+'</p><a href="/team">Team</a></body>');},0);
  await runner.run(j);expect(j.status).toBe('failed');expect(j.errors[j.url]).toContain('404');
  failed=false;store.resume(j.id);await runner.run(j);expect(j.status).toBe('paused');expect(j.errors).toEqual({});expect(j.events.length).toBeGreaterThan(0);expect(store.counts(j.id).pending).toBe(1);store.close();
 });
 it('rejects HTTP-200 CAPTCHA content before recording facts',async()=>{
  const store=new ResearchStore(':memory:');const j=job();store.enqueue(j.id,[j.url]);
  await new ResearchRunner(store,async(_j,url)=>page(url,'<html><title>Verify you are human</title><body><h1>Verify you are human</h1><p>Complete the CAPTCHA to continue</p><iframe src="https://www.google.com/recaptcha/api2/anchor"></iframe></body></html>'),0).run(j);
  expect(j.status).toBe('needs-action');expect(j.findings).toEqual([]);expect(j.sources).toEqual([]);expect(store.counts(j.id).blocked).toBe(1);store.close();
 });
 it('normalizes tracking without losing pagination, rejects unrelated profiles and traps, and allows deep nesting',()=>{
  expect(canonical('https://example.com/team/?page=2&utm_source=test#top')).toBe('https://example.com/team?page=2');
  expect(scopeReason('https://linkedin.com/company/acme','https://linkedin.com/company/other')).toContain('Unrelated');
  expect(scopeReason('https://example.com/','https://example.com/account')).toBeTruthy();
  expect(scopeReason('https://example.com/','https://example.com/?color=blue')).toContain('facet');
  expect(scopeReason('https://example.com/','https://example.com/'+Array.from({length:80},(_,i)=>'s'+i).join('/'))).toBeUndefined();
 });
});
