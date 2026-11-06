import { publicUrl } from './website.js';

const socialHosts = /(^|\.)(linkedin\.com|instagram\.com|facebook\.com|x\.com|twitter\.com|youtube\.com|tiktok\.com)$/i;
export function platform(url: string) { return socialHosts.test(new URL(url).hostname) ? new URL(url).hostname.replace(/^www\./,'') : 'website'; }
export function profilePath(value:string):string|undefined{
  const url=new URL(value),host=platform(value),path=url.pathname.replace(/\/$/,'');
  if(host==='website')return undefined;
  if(host.endsWith('linkedin.com'))return path.match(/^\/(company|in|school|showcase)\/[^/]+/)?.[0];
  if(host.endsWith('youtube.com'))return path.match(/^\/(?:@[^/]+|(?:channel|c|user)\/[^/]+)/)?.[0];
  if(host.endsWith('tiktok.com'))return path.match(/^\/@[^/]+/)?.[0];
  if(/^\/(accounts?|explore|direct|reels?|p|home|feed|messages|messaging|settings|login|watch|groups|marketplace|i|search)(\/|$)/i.test(path))return undefined;
  return path.match(/^\/[^/]+/)?.[0];
}
export function canonical(value: string) {
  const url=publicUrl(value);
  for(const key of [...url.searchParams.keys()]) if(/^(utm_.+|fbclid|gclid|msclkid|ref_src)$/i.test(key))url.searchParams.delete(key);
  url.searchParams.sort();url.pathname=url.pathname.replace(/\/{2,}/g,'/');
  if(url.pathname!=='/')url.pathname=url.pathname.replace(/\/$/,'');
  return url.href;
}
export function scopeReason(seed: string, candidate: string): string | undefined {
  const root=new URL(canonical(seed));const next=new URL(canonical(candidate));
  if(next.origin!==root.origin)return 'External origin; not confirmed as company scope';
  if(/^\/cdn-cgi\//i.test(next.pathname))return 'Infrastructure/email-protection route, not a company content page';
  if(/\.(pdf|zip|png|jpe?g|gif|svg|webp|mp4|mp3|woff2?|css|js|xml)$/i.test(next.pathname))return 'Non-HTML asset';
  if(/\/(login|signin|sign-in|logout|auth|oauth|account|settings|messages|messaging|inbox|cart|checkout|search)(\/|$)/i.test(next.pathname))return 'Account, search or transactional route';
  if(platform(seed)!=='website') {
    const base=profilePath(seed);
    if(!base || base==='/')return 'A direct supported social profile path is required';
    if(next.pathname!==base && !next.pathname.startsWith(base+'/'))return 'Unrelated social profile';
    if(next.pathname!==base && !/^(about|details|people|contact)\/?$/.test(next.pathname.slice(base.length+1)))return 'Social feed or unrelated content route';
  }
  if(/\/(calendar|events\/\d{4}|\d{4}\/\d{2}\/\d{2})(\/|$)/i.test(next.pathname))return 'Calendar/date traversal excluded';
  for(const key of next.searchParams.keys())if(!/^(page|p|offset|cursor|start|limit|lang|locale)$/i.test(key) && next.searchParams.get(key)!==root.searchParams.get(key))return 'Unconfirmed query facet';
  const segments=next.pathname.split('/').filter(Boolean);
  if(segments.some((s,i)=>segments.slice(0,i).filter(p=>p===s).length>=2))return 'Repeating path trap';
  return undefined;
}
