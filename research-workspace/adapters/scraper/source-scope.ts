import { load } from 'cheerio';
import { canonical,platform,profilePath,scopeReason } from './scope.js';
import type { Candidate } from './discovery.js';
import type { Job } from '../../api/store.js';
import { getDomain } from 'tldts';
export type ApprovedSource={url:string;relation:'official-link'|'reviewed';sourceUrl:string;subtree:boolean};
const jobHost=/(^|\.)(jobs\.lever\.co|jobs\.ashbyhq\.com|boards\.greenhouse\.io|job-boards\.greenhouse\.io|apply\.workable\.com)$/i;
export function sourceReason(job:Job,url:string):string|undefined{
  const rootReason=scopeReason(job.url,url);if(!rootReason)return;
  const candidate=new URL(canonical(url));
  for(const source of job.approvedSources??[]){
    const seed=new URL(canonical(source.url));
    if(candidate.href===seed.href)return scopeReason(source.url,url);
    if(source.subtree && candidate.origin===seed.origin && (candidate.pathname===seed.pathname || candidate.pathname.startsWith(seed.pathname.replace(/\/$/,'')+'/')) && !scopeReason(source.url,url))return;
  }
  return rootReason;
}
export function linkedSources(html:string,sourceUrl:string):Candidate[]{
  const $=load(html),results:Candidate[]=[];const links:string[]=[];const anchors=new Map<string,import('domhandler').Element>();
  $('a[href]').each((_i,el)=>{const href=$(el).attr('href')!;links.push(href);try{anchors.set(canonical(new URL(href,sourceUrl).href),el);}catch{}});
  $('script[type="application/ld+json"]').each((_i,el)=>{try{const visit=(node:any)=>{if(!node || typeof node!=='object')return;if(node.sameAs)links.push(...[node.sameAs].flat().filter(v=>typeof v==='string'));for(const child of Object.values(node))if(typeof child==='object')Array.isArray(child)?child.forEach(visit):visit(child);};visit(JSON.parse($(el).text()));}catch{}});
  for(const link of links)try{
    const url=canonical(new URL(link,sourceUrl).href),parsed=new URL(url);
    if(parsed.origin===new URL(sourceUrl).origin)continue;
    const social=platform(url)!=='website';
    const corporateCareers=/^(careers|jobs|apply)\./i.test(parsed.hostname) && getDomain(parsed.hostname)===getDomain(new URL(sourceUrl).hostname);
    const anchor=anchors.get(url);
    const productSection=anchor?$(anchor).closest('section'):undefined;
    const product=!!anchor && $(anchor).find('h2,h3').length>0 && !!productSection?.find('h1,h2,h3').toArray().some(h=>/^(our\s+)?products$/i.test($(h).text().trim()));
    if(social && (!profilePath(url) || scopeReason(url,url)))continue;
    if(!social && !jobHost.test(parsed.hostname) && !corporateCareers && !product)continue;
    if(/\/(share|sharer|intent|sharer\.php)(\/|$)/i.test(parsed.pathname))continue;
    if(!results.some(r=>r.url===url))results.push({url,title:product?$(anchor!).find('h2,h3').first().text():url,snippet:product?'Product website listed in the company product section':'Linked by the company website',kind:social?'social':product?'other':'hiring',match:'official-link',evidence:[{sourceUrl,observedAt:new Date().toISOString(),reason:'Explicit company website link; published association, not independently verified identity'}]});
  }catch{}
  return results;
}
export function approveSource(job:Job,candidate:Candidate,relation:ApprovedSource['relation']){
  const url=canonical(candidate.url);job.approvedSources??=[];
  const parsed=new URL(url);const corporateCareers=/^(careers|jobs|apply)\./i.test(parsed.hostname) && getDomain(parsed.hostname)===getDomain(new URL(candidate.evidence[0]?.sourceUrl??job.url).hostname);const subtree=platform(url)!=='website' || (jobHost.test(parsed.hostname) && parsed.pathname!=='/') || corporateCareers;
  if(!job.approvedSources.some(s=>s.url===url))job.approvedSources.push({url,relation,sourceUrl:candidate.evidence[0]?.sourceUrl??job.url,subtree});
}
