import { describe, expect, it } from 'vitest';
import { extractWebsite, fetchWebsite, publicUrl } from '../adapters/scraper/website.js';
import type { FetchEnvelope } from '../../src/core/contracts/fetch-envelope.js';

describe('website research boundaries',()=>{
  it('reads a published obfuscated business email without crawling the protection endpoint',async()=>{
    const email='office@example.com',key=42,encoded=Buffer.from([key,...Buffer.from(email).map(b=>b^key)]).toString('hex');const html=`<title>Example: Company</title><main><p>${'Published professional business information. '.repeat(50)}</p><a data-cfemail="${encoded}" href="/cdn-cgi/l/email-protection">Email</a></main>`;
    const result=await extractWebsite({requestedUrl:'https://example.com/',finalUrl:'https://example.com/',redirects:[],statusCode:200,headers:{'content-type':'text/html'},rawBody:html,bodyBytes:html.length,bodyTruncated:false,fetchDurationMs:0});expect(result.findings.some(f=>f.field==='email' && f.value===email)).toBe(true);expect(result.findings.find(f=>f.field==='name')?.value).toBe('Example');
  });
  it('uses published brand alt text instead of hash-navigation menu labels',async()=>{
    const html='<title>Tinitiate</title><header><a class="brand" href="#top"><img class="brand-logo" src="/logo.png" alt="Tinitiate Technologies"></a><a href="#enterprise">Enterprise Services</a></header><main><h1>Company services</h1><p>'+('Public business information. '.repeat(100))+'</p></main>';
    const result=await extractWebsite({requestedUrl:'https://example.com/',finalUrl:'https://example.com/',redirects:[],statusCode:200,headers:{'content-type':'text/html'},rawBody:html,bodyBytes:html.length,bodyTruncated:false,fetchDurationMs:0});
    expect(result.findings.filter(f=>f.field==='name').map(f=>f.value)).toEqual(['Tinitiate Technologies']);expect(result.findings.find(f=>f.field==='logo')?.value).toBe('https://example.com/logo.png');
  });
  it('rejects private/literal/credential URLs before requesting',()=>{
    for(const value of ['http://example.com','https://127.0.0.1','https://[::1]','https://localhost','https://a.internal','https://user:pass@example.com','https://example.com:8443']) expect(()=>publicUrl(value)).toThrow();
  });
  it('rejects literal private destinations',async()=>{
    await expect(fetchWebsite('https://127.0.0.1')).rejects.toThrow();
  });
  it('keeps organization facts sourced and does not infer employment from unrelated people',async()=>{
    const html=`<title>Test company</title><script type="application/ld+json">{"@type":"Organization","name":"Published company","address":{"streetAddress":"1 Main St"},"founder":{"@type":"Person","name":"Published founder"}}</script><script type="application/ld+json">{"@type":"Person","name":"Unrelated person"}</script><a href="mailto:office@example.com">Email</a><a href="/contact">Contact</a><a href="https://other.example/about">Other</a><a rel="next" href="/page/2">Next</a><a rel="next" href="https://other.example/page/2">External next</a>`;
    const envelope:FetchEnvelope={requestedUrl:'https://example.com/',finalUrl:'https://example.com/',redirects:[],statusCode:200,headers:{'content-type':'text/html'},rawBody:html,bodyBytes:html.length,bodyTruncated:false,fetchDurationMs:1};
    const result=await extractWebsite(envelope);
    expect(result.findings.some(f=>f.value==='Published company')).toBe(true);
    expect(result.findings.some(f=>f.value.includes('Published founder'))).toBe(true);
    expect(result.findings.some(f=>f.value.includes('Unrelated person'))).toBe(false);
    expect(result.findings.every(f=>f.sourceUrl===envelope.finalUrl && !Number.isNaN(Date.parse(f.observedAt)) && f.verification==='unverified')).toBe(true);
    expect(result.links).toEqual(['https://example.com/contact','https://example.com/page/2']);
    expect(result.continuation).toEqual(['https://example.com/page/2']);
  });
});
