import { load } from 'cheerio';
import { createHash } from 'node:crypto';
import { canonical,platform } from './scope.js';
import type { Finding } from './website.js';
import type { ResearchRecord } from './research-records.js';
const clean=(value:string)=>value.replace(/\s+/g,' ').trim();
/** Primary published profile only. Account chrome, sidebars and posts are excluded. */
export function profileEvidence(html:string,url:string,observedAt=new Date().toISOString()){
  if(platform(url)==='website')return undefined;
  const $=load(html),main=$('main,[role="main"]').first();
  const root=main.length?main.clone():$('body').clone();
  root.find('script,style,nav,header,footer,aside,form,[role="navigation"],[role="complementary"],[hidden],[aria-hidden="true"]').remove();
  const heading=root.find(main.length?'h1,h2,[role="heading"]':'h1').first();
  const name=clean(heading.text());
  if(!name || name.length>200 || /^(?:\d+ notifications?|sign in|log in|join now|loading|about|activity|feed)$/i.test(name))return undefined;
  const content=clean(root.text());if(content.length<name.length+20)return undefined;
  let headline='';let container=heading.parent();
  while(container.length && container[0]!==root[0]){
    if(container.find('h1,h2,[role="heading"]').length>1)break;
    const paragraph=container.find('p').filter((_i,el)=>!$(el).attr('role')).first();
    const value=clean(paragraph.text());
    if(value.length>=10 && value.length<=500){headline=value;break;}
    container=container.parent();
  }
  let about='';const aboutHeading=root.find('h1,h2,h3,[role="heading"]').filter((_i,el)=>/^(about|overview|bio|biography)$/i.test(clean($(el).text()))).first();
  if(aboutHeading.length){let region=aboutHeading.parent();while(region.length && region[0]!==root[0]){
    if(region.find('h1,h2,h3,[role="heading"]').length>1)break;
    const copy=region.clone();copy.find('h1,h2,h3,[role="heading"],button,a').remove();const value=clean(copy.text());
    if(value.length>30){about=value.slice(0,4000);break;}region=region.parent();
  }}
  const findings:Finding[]=[];
  for(const [field,value] of [['profile title',name],['profile headline',headline],['profile about',about]])if(value)findings.push({field:field!,value:value!,sourceUrl:url,observedAt,evidence:field==='profile title'?'Published primary profile heading':'Published primary profile '+field!.replace('profile ',''),verification:'unverified'});
  const records:ResearchRecord[]=[];
  if(platform(url).endsWith('linkedin.com') && /^\/in\/[^/]+\/?$/.test(new URL(url).pathname))records.push({id:createHash('sha256').update('person|profile|'+canonical(url)).digest('hex').slice(0,24),kind:'person',title:name,details:{profileUrl:url,...(headline?{headline}:{}),...(about?{description:about}:{}),association:'Published professional profile linked/reviewed for this research; company role and current employment are source claims, not independently verified'},evidence:[{sourceUrl:url,observedAt,excerpt:clean([name,headline,about].filter(Boolean).join(' ? ')).slice(0,1500)}],temporal:'undated'});
  return {name,headline,about,findings,records};
}
