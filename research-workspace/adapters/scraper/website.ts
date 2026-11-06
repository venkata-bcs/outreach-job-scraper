import { lookup } from 'node:dns/promises';
import { request } from 'node:https';
import { isIP, BlockList } from 'node:net';
import { load } from 'cheerio';
import { JsonLdExtractor } from '../../../src/parser/extractors/json-ld.extractor.js';
import type { FetchEnvelope } from '../../../src/core/contracts/fetch-envelope.js';
import { PageStateClassifier } from '../../../src/page-state/page-state-classifier.js';

export class NeedsAction extends Error {
  constructor(readonly reason:string, readonly url:string){super(reason);}
}

const denied = new BlockList();
for (const [ip, prefix] of [['0.0.0.0',8],['10.0.0.0',8],['100.64.0.0',10],['127.0.0.0',8],['169.254.0.0',16],['172.16.0.0',12],['192.168.0.0',16],['192.0.0.0',24],['198.18.0.0',15],['224.0.0.0',4],['240.0.0.0',4]] as const) denied.addSubnet(ip,prefix,'ipv4');
export function publicUrl(value: string): URL {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password || (url.port && url.port !== '443') || isIP(url.hostname.replace(/[\[\]]/g,'')) || !url.hostname.includes('.') || /\.(localhost|local|internal)$/i.test(url.hostname)) throw new Error('Use a public HTTPS company URL without credentials or a custom port.');
  url.hash = ''; return url;
}
export async function resolvePublicIPv4(hostname:string,resolver=(host:string)=>lookup(host,{all:true,family:4})){
  const addresses=await resolver(hostname);
  if(!addresses.length || addresses.some(a=>!isIP(a.address) || isIP(a.address)!==4 || denied.check(a.address,'ipv4')))throw new Error('Private or reserved network destination rejected.');
  return addresses[0]!.address;
}
// Pin the validated IPv4 address to the connection; redirects are validated separately.
export async function fetchWebsite(value: string, redirects = 0): Promise<FetchEnvelope> {
  const url = publicUrl(value);
  const address = await resolvePublicIPv4(url.hostname);
  const started = Date.now();
  const response = await new Promise<{status: number; headers: Record<string,string|string[]>; body: Buffer}>((resolve,reject) => {
    const req = request(url, { family: 4, lookup: (_host, _opts, cb) => cb(null, address, 4), headers: {'user-agent':'CompanyResearch/1.0', 'accept':'text/html', 'accept-encoding':'identity'} }, res => {
      const chunks: Buffer[] = []; let size = 0;
      res.on('data', (chunk: Buffer) => { size += chunk.length; if (size > 2_000_000) res.destroy(new Error('Page exceeds 2 MB scope limit.')); else chunks.push(chunk); });
      res.on('error',reject);
      res.on('end',() => resolve({status:res.statusCode ?? 0, headers:res.headers as Record<string,string|string[]>,body:Buffer.concat(chunks)}));
    });
    const timer = setTimeout(() => req.destroy(new Error('Website request timed out after 20 seconds.')),20_000);
    req.on('close',() => clearTimeout(timer)); req.on('error',reject); req.end();
  });
  if (response.status >= 300 && response.status < 400) {
    if (redirects >= 4 || typeof response.headers.location !== 'string') throw new Error('Redirect limit or invalid redirect.');
    return fetchWebsite(new URL(response.headers.location,url).href,redirects+1);
  }
  if ([401,403,429].includes(response.status))throw new NeedsAction(`HTTP ${response.status}: browser review required`,value);
  if (response.status !== 200) throw new Error(`Website returned HTTP ${response.status}. Access may be blocked; no bypass attempted.`);
  if (!String(response.headers['content-type']).includes('text/html')) throw new Error('Source is not an HTML page.');
  return {requestedUrl:value,finalUrl:url.href,redirects:[],statusCode:response.status,headers:response.headers,rawBody:response.body,bodyBytes:response.body.length,bodyTruncated:false,fetchDurationMs:Date.now()-started};
}
export type Finding = { field: string; value: string; sourceUrl: string; observedAt: string; evidence: string; verification: 'unverified' };
export async function extractWebsite(envelope: FetchEnvelope) {
  const $ = load(String(envelope.rawBody)); const findings: Finding[] = [];
  const state=await new PageStateClassifier().classify(String(envelope.rawBody),envelope.finalUrl,envelope.statusCode);
  if(['LOGIN_REQUIRED','CAPTCHA','SECURITY_CHALLENGE','ACCESS_DENIED','SOFT_INTERSTITIAL'].includes(state.state))throw new NeedsAction(state.state,envelope.finalUrl);
  if(state.state==='OTHER_BLOCKED_STATE' && $('script[src]').length>0 && state.metrics.meaningfulTextLength<200)throw new NeedsAction('JavaScript shell requires browser rendering',envelope.finalUrl);
  const social=/(^|\.)(linkedin\.com|instagram\.com|facebook\.com|x\.com|twitter\.com|youtube\.com|tiktok\.com)$/i.test(new URL(envelope.finalUrl).hostname);
  const add = (field: string, value: unknown, evidence: string) => {
    if (typeof value !== 'string' || !value.trim()) return;
    const clean = value.trim().slice(0,2000);
    if (!findings.some(f => f.field === field && f.value === clean)) findings.push({field,value:clean,sourceUrl:envelope.finalUrl,observedAt:new Date().toISOString(),evidence,verification:'unverified'});
  };
  const raw = await new JsonLdExtractor().extract({envelope});
  // Keep organization facts within the matching JSON-LD object, never infer employment from a Person node.
  $('script[type="application/ld+json"]').each((_i,el) => {
    try {
      const visit = (node: any, root=false) => {
        if (!node || typeof node !== 'object') return;
        const types = [node['@type']].flat();
        let matches=false;
        try { const rawIdentity=node.url || node['@id'];if(typeof rawIdentity==='string'){const identity=new URL(rawIdentity,envelope.finalUrl);const page=new URL(envelope.finalUrl);matches=identity.origin===page.origin && (!social || identity.pathname.replace(/\/$/,'')===page.pathname.replace(/\/$/,''));} } catch {}
        if (types.some(t => typeof t === 'string' && /^(Organization|Corporation|LocalBusiness|ProfessionalService)$/.test(t)) && (matches || (root && !social && !node.url && !node['@id']))) {
          for (const [key,field] of Object.entries({name:'name',description:'about',email:'email',telephone:'phone'})) add(field,node[key],`Organization ${key}`);
          add('logo',typeof node.logo === 'string' ? node.logo : node.logo?.url,'Organization logo');
          if (node.address && typeof node.address === 'object') add('location',['streetAddress','addressLocality','addressRegion','postalCode','addressCountry'].map(k => typeof node.address[k] === 'string' ? node.address[k] : '').filter(Boolean).join(', '),'Organization address');
          for (const person of [node.founder,node.employee].flat()) if (person && typeof person === 'object' && typeof person.name === 'string') add('key person',`${person.name}${person.jobTitle ? ` — ${person.jobTitle}` : ''}`, 'Published organization founder/employee association; current status unverified');
        }
        for (const child of Object.values(node)) if (typeof child === 'object') Array.isArray(child) ? child.forEach(item=>visit(item)) : visit(child);
      }; visit(JSON.parse($(el).text()),true);
    } catch { /* malformed structured data is reported by the existing extractor */ }
  });
  if (!social && !findings.some(f => f.field === 'name')) add('name',$('meta[property="og:site_name"]').attr('content'),'og:site_name');
  if(!social && !findings.some(f=>f.field==='name')){
    const prefix=$('title').text().split(/[:|—]/)[0]?.trim()??'',brand=new URL(envelope.finalUrl).hostname.replace(/^www\./,'').split('.')[0]!;
    if(prefix.length>=brand.length && prefix.length<80 && prefix.toLowerCase().replace(/\s/g,'').startsWith(brand.toLowerCase()))add('name',prefix,'Published document title prefix matching domain brand; identity unverified');
  }
  if(social){add('profile URL',envelope.finalUrl,'Requested profile URL; identity unverified');add('profile title',$('meta[property="og:title"]').attr('content') || $('h1').first().text(),'Published profile title; platform owner is not company identity');}
  if (!social && !findings.some(f=>f.field==='name')) {
    $('header a[href]').each((_i,el)=>{try {
      const rawHref=$(el).attr('href')!.trim();if(!rawHref || rawHref.startsWith('#'))return;
      const href=new URL(rawHref,envelope.finalUrl);
      const text=$(el).text().replace(/\s+/g,' ').trim();
      if(href.origin===new URL(envelope.finalUrl).origin && href.pathname==='/' && text.length>1 && text.length<100 && !/^(home|back|menu)$/i.test(text)) add('name',text,'Published header home-link text; identity unverified');
    } catch {}});
  }
  if(!social)$('header img[alt], a[href="/"] img[alt]').each((_i,el) => {
    const alt=$(el).attr('alt')?.trim() ?? '';
    const brandMarkup=($(el).attr('class')??'')+' '+($(el).closest('a').attr('class')??'');
    if (!/logo/i.test(alt) && !/\b(brand|brand-logo|logo)\b/i.test(brandMarkup)) return;
    if (!findings.some(f=>f.field==='name')) add('name',alt.replace(/\blogo\b/ig,'').trim(),'Published logo alternative text; identity unverified');
    const src=$(el).attr('src');if(!src)return;
    try { add('logo',publicUrl(new URL(src,envelope.finalUrl).href).href,`Image labelled ${alt}`); } catch {}
  });
  $('address').each((_i,el) => add('location',$(el).text().replace(/\s+/g,' '),'Published address element; may include contact details'));
  if (!findings.some(f => f.field === 'name')) add('page title',$('title').text(),'Page title; company identity not confirmed');
  if (!findings.some(f => f.field === 'about')) add('about',$('meta[name="description"]').attr('content'),'meta description');
  $('a[href]').each((_i,el) => { const href = $(el).attr('href')!; if (/^mailto:/i.test(href)) add('email',href.slice(7).split('?')[0],'Published mailto link'); if (/^tel:/i.test(href)) add('phone',href.slice(4),'Published tel link'); });
  $('[data-cfemail]').each((_i,el)=>{try{const encoded=$(el).attr('data-cfemail')!;if(!/^(?:[a-f\d]{2}){4,}$/i.test(encoded))return;const bytes=Buffer.from(encoded,'hex'),key=bytes[0]!;const email=Buffer.from(bytes.subarray(1).map(byte=>byte^key)).toString('utf8');if(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))add('email',email,'Published business email from the page email-protection attribute');}catch{}});
  const links: string[] = [];
  $('a[href]').each((_i,el) => { try { const link = publicUrl(new URL($(el).attr('href')!,envelope.finalUrl).href); if (link.origin === new URL(envelope.finalUrl).origin) { links.push(link.href); if (/contact/i.test(link.pathname)) add('contact page',link.href,'Website contact link'); } else if(/(^|\.)(linkedin\.com|instagram\.com|facebook\.com|x\.com|youtube\.com)$/i.test(link.hostname))add('social profile candidate',link.href,'Company website link; association requires review'); } catch {} });
  const continuation: string[]=[];
  $('a[rel~="next"],link[rel~="next"]').each((_i,el)=>{try{const next=publicUrl(new URL($(el).attr('href')!,envelope.finalUrl).href);if(next.origin===new URL(envelope.finalUrl).origin)continuation.push(next.href);}catch{}});
  return {findings,links:[...new Set(links)],continuation:[...new Set(continuation)],warnings:raw.warnings.map(w => w.message),title:$('title').text()};
}
