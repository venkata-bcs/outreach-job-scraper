import { load } from 'cheerio';
import { canonical,platform } from './scope.js';
import { publicUrl } from './website.js';
export type Candidate={url:string;title:string;snippet:string;kind:'website'|'social'|'hiring'|'other';match:'same-domain'|'official-link'|'unresolved'|'reviewed';evidence:{sourceUrl:string;observedAt:string;reason:string}[]};
export type SearchProgress={queries:string[];index:number;status:'pending'|'running'|'blocked'|'complete';checked:{query:string;url:string;observedAt:string;count:number}[];error?:string;action?:{url:string;reason:string;sessionId?:string;expiresAt?:number}};
/** Validate the actual regional results URL and the requested query, not a prefix. */
export function isGoogleSearchUrl(value:string,query?:string){
  try{const url=new URL(value);return url.protocol==='https:' && /^(www\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(url.hostname) && url.pathname==='/search' && (query===undefined || url.searchParams.get('q')?.replace(/\s+/g,' ').trim()===query.replace(/\s+/g,' ').trim());}catch{return false;}
}
export function hasGoogleResults(html:string,url:string){
  const $=load(html);$('script,style,noscript').remove();
  return parseGoogleResults(html,url).length>0 || googleResultRedirects(html,url).length>0 || /(?:did not match any documents|no results found|couldn't find any results)/i.test($('body').text());
}
const googleHost=(host:string)=>/^(www\.)?google\.(com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/.test(host);
/** Opaque Google /goto links must be resolved in the retained secured context. */
export function googleResultRedirects(html:string,sourceUrl:string){
  if(!isGoogleSearchUrl(sourceUrl))return [];
  const $=load(html),links:string[]=[];
  $('a:has(h3)').each((_i,el)=>{try{const url=new URL($(el).attr('href')!,sourceUrl);if(url.origin===new URL(sourceUrl).origin && url.pathname==='/goto' && url.searchParams.has('url'))links.push(url.href);}catch{}});
  return [...new Set(links)];
}
export function searchQueries(name:string,domain?:string,locality?:string){
  const identity=[name,domain,locality].filter(Boolean).join(' ');
  return domain?[`${identity} official social profiles`,`${identity} projects case studies products`,`${identity} recent news announcements`,`${identity} careers hiring jobs`]:[`${identity} official company website`];
}
export function parseGoogleResults(html:string,sourceUrl:string,companyUrl?:string,resolved:Record<string,string>={}):Candidate[]{
  const $=load(html),results:Candidate[]=[];
  $('a').each((_i,el)=>{
    const heading=$(el).find('h3').first().text().trim();if(!heading)return;
    try{
      let url=new URL($(el).attr('href')!,sourceUrl);
      if(googleHost(url.hostname) && url.pathname==='/goto')url=publicUrl(resolved[url.href]??'');
      else if(googleHost(url.hostname) && url.pathname==='/url')url=publicUrl(url.searchParams.get('q') || url.searchParams.get('url') || '');
      else url=publicUrl(url.href);
      if(googleHost(url.hostname) || /(^|\.)(googleusercontent\.com|gstatic\.com)$/.test(url.hostname))return;
      const value=canonical(url.href);if(results.some(r=>r.url===value))return;
      const snippet=$(el).parent().parent().text().replace(/\s+/g,' ').trim().slice(0,1500);
      const sameDomain=companyUrl && url.hostname.replace(/^www\./,'')===new URL(companyUrl).hostname.replace(/^www\./,'');
      const kind=platform(value)!=='website'?'social':/jobs|careers|lever\.co|greenhouse|ashbyhq|workable/i.test(value)?'hiring':sameDomain?'website':'other';
      results.push({url:value,title:heading,snippet,kind,match:sameDomain?'same-domain':'unresolved',evidence:[{sourceUrl,observedAt:new Date().toISOString(),reason:sameDomain?'Result on the supplied company domain':'Search lead only; identity not established from a similar name'}]});
    }catch{}
  });
  return results;
}
export function mergeCandidates(existing:Candidate[],incoming:Candidate[]){
  const result=existing.map(c=>({...c,evidence:[...c.evidence]}));
  for(const candidate of incoming){const old=result.find(c=>canonical(c.url)===canonical(candidate.url));if(!old)result.push(candidate);else for(const evidence of candidate.evidence)if(!old.evidence.some(e=>e.sourceUrl===evidence.sourceUrl && e.reason===evidence.reason))old.evidence.push(evidence);}
  return result;
}
