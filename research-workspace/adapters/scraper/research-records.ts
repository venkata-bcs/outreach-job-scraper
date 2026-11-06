import { createHash } from 'node:crypto';
import { load } from 'cheerio';
import type { FetchEnvelope } from '../../../src/core/contracts/fetch-envelope.js';
import { getDomain } from 'tldts';

export type RecordKind='hiring'|'project'|'product'|'service'|'activity'|'person'|'technology';
export type RecordEvidence={sourceUrl:string;observedAt:string;excerpt:string;publishedAt?:string};
export type ResearchRecord={id:string;kind:RecordKind;title:string;details:Record<string,string>;evidence:RecordEvidence[];publishedAt?:string;temporal:'current'|'historical'|'undated'|'uncertain';status?:'active'|'closed'|'unknown';technologyContext?:'hiring requirement'|'published project'|'general mention'};
export type CompanyContext={url:string;name?:string;relation?:'official'|'linked'|'reviewed'};
const clean=(value:unknown)=>typeof value==='string'?value.replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim():'';
const text=(value:unknown):string=>typeof value==='string'?clean(value):Array.isArray(value)?value.map(text).filter(Boolean).join(', '):value && typeof value==='object'?text((value as any).name)||Object.values(value).map(text).filter(Boolean).join(', '):'';
export function publishedDate(value:unknown):string|undefined{
  if(typeof value!=='string')return;
  let input=value;
  if(!/^\d{4}-\d{2}-\d{2}(?:T.*)?$/.test(input.trim())){
    const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
    const normalized=input.trim().replace(/(\d)(st|nd|rd|th)\b/gi,'$1').replace(/,/g,'');
    const parts=normalized.match(/^(?:([A-Za-z]+)\s+(\d{1,2})|(\d{1,2})\s+([A-Za-z]+))\s+(\d{4})$/);if(!parts)return;
    const month=months.indexOf((parts[1]||parts[4]!).toLowerCase());if(month<0)return;
    input=`${parts[5]}-${String(month+1).padStart(2,'0')}-${(parts[2]||parts[3]!).padStart(2,'0')}`;
  }
  const date=new Date(input);if(Number.isNaN(date.getTime()))return;
  if(date.toISOString().slice(0,10)!==input.slice(0,10))return;
  return input.trim();
}
const host=(value:string)=>new URL(value).hostname.replace(/^www\./,'').toLowerCase();
function orgMatches(org:any,company:CompanyContext){
  if(!org)return true;
  const identity=org.url || org.sameAs;
  if(typeof identity==='string')try{return host(identity)===host(company.url);}catch{}
  const name=text(org.name).toLowerCase();
  return !name || !company.name || name===company.name.toLowerCase();
}
export function extractResearchRecords(envelope:FetchEnvelope,company:CompanyContext,now=new Date()):ResearchRecord[]{
  const $=load(String(envelope.rawBody));const records:ResearchRecord[]=[];
  const observedAt=now.toISOString();
  const make=(kind:RecordKind,title:string,details:Record<string,string>,excerpt:string,date?:unknown,status?:ResearchRecord['status'])=>{
    title=clean(title).slice(0,300);if(!title)return;
    if(kind==='hiring' && company.name && title.toLowerCase().endsWith(' at '+company.name.toLowerCase()))title=title.slice(0,-(' at '+company.name).length);
    const publishedAt=publishedDate(date);
    let entityKey=(details.description??'').slice(0,300).toLowerCase();
    if((kind==='product' || kind==='hiring') && (details.url || details.applicationUrl))try{const target=new URL(details.url || details.applicationUrl!);target.hash='';entityKey=target.origin+target.pathname.replace(/\/$/,'');}catch{}
    const identity=[kind,kind==='product'&&details.url?'':title.toLowerCase(),host(company.url),kind==='hiring'&&details.applicationUrl?'':(details.location??'').toLowerCase(),entityKey,kind==='activity'?publishedAt??'':'',kind==='technology'?details.context+'|'+details.relatedTitle:''].join('|');
    const id=createHash('sha256').update(identity).digest('hex').slice(0,24);
    const temporal=publishedAt?(new Date(publishedAt).getTime()>now.getTime()?'uncertain':now.getTime()-new Date(publishedAt).getTime()>180*86400000?'historical':'current'):'undated';
    const record:ResearchRecord={id,kind,title,details:Object.fromEntries(Object.entries(details).filter(([,v])=>v)),evidence:[{sourceUrl:envelope.finalUrl,observedAt,excerpt:clean(excerpt).slice(0,1500),...(publishedAt?{publishedAt}:{})}],...(publishedAt?{publishedAt}:{}),temporal,...(status?{status}:{})};
    records.push(record);return record;
  };
  $('script[type="application/ld+json"]').each((_i,el)=>{
    try{
      const visit=(node:any)=>{
        if(!node || typeof node!=='object')return;
        const types=[node['@type']].flat();
        if(types.includes('JobPosting') && orgMatches(node.hiringOrganization,company)){
          const expiry=publishedDate(node.validThrough);const description=text(node.description);
          const closed=(expiry && (expiry.length===10?expiry<observedAt.slice(0,10):new Date(expiry).getTime()<now.getTime())) || /^(closed|expired|filled|inactive)$/i.test(text(node.status || node.employmentStatus));
          const loc=text(node.jobLocation?.address ?? node.jobLocation ?? node.applicantLocationRequirements);
          const record=make('hiring',text(node.title),{company:text(node.hiringOrganization?.name)||company.name||host(company.url),description:description.slice(0,5000),location:loc,workplace:node.jobLocationType==='TELECOMMUTE'?'remote':text(node.jobLocationType),experience:text(node.experienceRequirements),skills:text(node.skills || node.qualifications),posted:publishedDate(node.datePosted)??'',validThrough:expiry??'',applicationUrl:text(node.url)||envelope.finalUrl,employmentType:text(node.employmentType),identifier:text(node.identifier)},description,node.datePosted,closed?'closed':'unknown');
          if(record)record.technologyContext='hiring requirement';
        }
        for(const [schema,kind] of [['Product','product'],['SoftwareApplication','product'],['Service','service'],['CreativeWork','project'],['Project','project'],['Article','activity'],['NewsArticle','activity'],['BlogPosting','activity']] as const){
          if(types.includes(schema))make(kind,text(node.headline || node.name),{description:text(node.description).slice(0,5000),url:text(node.url)||envelope.finalUrl,author:text(node.author),technologies:text(node.programmingLanguage)},text(node.description)||text(node.headline || node.name),node.datePublished);
        }
        if(types.includes('Person') && node.worksFor && orgMatches(node.worksFor,company))make('person',text(node.name),{role:text(node.jobTitle),company:text(node.worksFor),businessContact:text(node.email || node.telephone)},`${text(node.name)} ${text(node.jobTitle)} ${text(node.worksFor)}`);
        for(const child of Object.values(node))if(typeof child==='object')Array.isArray(child)?child.forEach(visit):visit(child);
      };visit(JSON.parse($(el).text()));
    }catch{/* malformed structured data is already exposed by the website extractor */}
  });
  const date=$('meta[property="article:published_time"]').attr('content') || $('main time[datetime],article time[datetime]').first().attr('datetime');
  const path=new URL(envelope.finalUrl).pathname;
  const title=$('h1').first().text().trim() || $('title').text().trim();
  const main=$('main').length?$('main').clone():$('body').clone();main.find('header,footer,nav,script,style').remove();
  const body=main.text().replace(/\s+/g,' ').trim();
  const corporateCareers=/^(careers|jobs)\./i.test(new URL(envelope.finalUrl).hostname) && getDomain(host(envelope.finalUrl))===getDomain(host(company.url));
  // Store visible published descriptions with excerpts; route names are a category hint, not a claim of current work.
  const category:RecordKind|undefined=/case-stud|projects?\//i.test(path)?'project':/products?\//i.test(path)?'product':/news\/|blog\/|announcements?\//i.test(path)?'activity':undefined;
  if(category && title && body.length>120)make(category,title,{description:body.slice(0,5000)},body,date);
  main.find('h2,h3').each((_i,el)=>{
    const heading=$(el).text().trim();const description=$(el).next('p').text().trim();
    if(description.length<60)return;
    if(/case-stud|project/i.test(path))make('project',heading,{description},`${heading}: ${description}`,date);
    else if(/services/i.test(path))make('service',heading,{description},`${heading}: ${description}`);
  });
  main.find('a[href]').each((_i,el)=>{
    try{
      const url=new URL($(el).attr('href')!,envelope.finalUrl);if(url.protocol!=='https:')return;
      const label=$(el).text().replace(/\s+/g,' ').trim();if(label.length<5 || /^(read more|learn more|apply now|view all|careers|jobs|projects|products|case studies)$/i.test(label))return;
      const card=$(el).closest('article,li,[class*="card"]').first();const excerpt=(card.length?card:$(el).parent()).text().replace(/\s+/g,' ').trim().slice(0,2000);
      const productSection=$(el).closest('section');const isProduct=productSection.find('h1,h2,h3').toArray().some(h=>/^(our\s+)?products$/i.test($(h).text().trim()));const productTitle=$(el).find('h2,h3').first().text().trim();
      if(isProduct && productTitle)make('product',productTitle,{url:url.href,description:$(el).find('p').first().text().trim(),association:'Listed in the company website product section; ownership not independently verified'},$(el).text().replace(/\s+/g,' ').trim());
      else if((/\/(jobs?|positions?|careers?)\/[^/]+|jobs\.lever\.co|boards\.greenhouse\.io|jobs\.ashbyhq\.com/i.test(url.href) || (corporateCareers && url.origin===new URL(envelope.finalUrl).origin && url.pathname!=='/')) && !/general application|apply now|view all jobs|download/i.test(label)){
        const jobTitle=$(el).find('h2,h3').first().text().trim()||label;
        const posted=excerpt.match(/Posted\s+(\d{1,2}(?:st|nd|rd|th)?\s+[A-Za-z]+,?\s+\d{4}|[A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})/i)?.[1];
        make('hiring',jobTitle,{applicationUrl:url.href,company:company.name??host(company.url),description:excerpt,workplace:excerpt.match(/\b(remote|hybrid|on-site|onsite)\b/i)?.[0]??'',experience:excerpt.match(/\b\d+(?:\s*[-–]\s*\d+)?\+?\s+years?(?:\s+of\s+experience)?/i)?.[0]??'',statusEvidence:corporateCareers && /\b\d+\s+(?:open jobs?|job openings?)\b/i.test(body)?'Explicit open-job listing on the company careers board; not independently verified':''},excerpt,card.find('time[datetime]').first().attr('datetime')||posted,corporateCareers && /\b\d+\s+(?:open jobs?|job openings?)\b/i.test(body)?'active':'unknown');
      }
      else if(/\/(projects?|case-stud(?:y|ies))\/[^/]+/i.test(url.pathname))make('project',label,{url:url.href,description:excerpt},excerpt);
      else if(/\/products?\/[^/]+/i.test(url.pathname))make('product',label,{url:url.href,description:excerpt},excerpt);
    }catch{}
  });
  if(corporateCareers && path!=='/' && title && /\bDate Posted\b/i.test(body)){
    const posted=body.match(/Date Posted\s+([A-Za-z]+\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4})/i)?.[1];
    const location=body.match(/\bLocation\s+(.{1,120}?)\s+(?:Salary|Job Type|Date Posted|Report)/i)?.[1]??'';
    make('hiring',title,{applicationUrl:envelope.finalUrl,company:company.name??host(company.url),description:body.slice(0,8000),location,employmentType:body.match(/Job Type\s+(.{1,80}?)\s+Date Posted/i)?.[1]??'',workplace:body.match(/\b(remote|hybrid|on-site|onsite)\b/i)?.[0]??''},body,posted,'unknown');
  }
  if(/careers?|jobs?/i.test(path)){
    const statement=body.match(/(?:Nothing open today|No (?:open (?:roles|positions)|current (?:openings|vacancies)))[^.]*\./i)?.[0];
    if(statement)make('hiring','Careers page status statement',{recordType:'Company hiring statement, not a job listing',statement,statusNote:'Undated website statement; not proof that no roles exist elsewhere'},statement,undefined,'unknown');
  }
  if(getDomain(host(envelope.finalUrl))===getDomain(host(company.url)))main.find('p,h2,h3,h4,strong').each((_i,el)=>{
    const name=$(el).text().replace(/\s+/g,' ').trim(),role=$(el).next().text().replace(/\s+/g,' ').trim();
    if(name.length<4 || name.length>80 || !/^[\p{L}][\p{L}'’.-]+(?:\s+[\p{L}][\p{L}'’.-]+){1,4}$/u.test(name))return;
    if(role.length>160 || !/^(founder|co-founder|chief executive officer|CEO|CTO|CFO|COO|managing director|director|head of)\b/i.test(role))return;
    make('person',name,{role,association:'Published adjacent name/role; current employment unverified'},`${name} — ${role}`);
  });
  const techPattern=/\b(?:Python|JavaScript|TypeScript|React(?:\.js)?|Next\.js|Node\.js|Java|Kotlin|Swift|PostgreSQL|MySQL|MongoDB|Docker|Kubernetes|AWS|Azure|Google Cloud|Terraform|Snowflake|Databricks|Salesforce|SAP)\b/gi;
  for(const record of [...records]){
    const mentions=[...new Set(((record.details.description??'')+' '+(record.details.skills??'')+' '+(record.details.technologies??'')).match(techPattern)??[])];
    for(const technology of mentions){const tech=make('technology',technology,{context:record.kind==='hiring'?'Job requirement; not evidence of a delivered project':record.kind==='project'?'Published project-page mention; delivery/use not independently verified':'Published mention; deployment unknown',relatedTitle:record.title},record.evidence[0]!.excerpt,record.publishedAt);if(tech)tech.technologyContext=record.kind==='hiring'?'hiring requirement':record.kind==='project'?'published project':'general mention';}
  }
  return mergeRecords([],records);
}
export function mergeRecords(existing:ResearchRecord[],incoming:ResearchRecord[]){
  const result=existing.map(r=>({...r,details:{...r.details},evidence:[...r.evidence]}));
  for(const record of incoming){
    const old=result.find(r=>r.id===record.id);
    if(!old){result.push(record);continue;}
    for(const evidence of record.evidence)if(!old.evidence.some(e=>e.sourceUrl===evidence.sourceUrl && e.excerpt===evidence.excerpt))old.evidence.push(evidence);
    if(old.status==='unknown' && record.status)old.status=record.status;
    else if(record.status && record.status!=='unknown' && old.status!==record.status)old.status='unknown';
    for(const [key,value] of Object.entries(record.details))if(!old.details[key] || key==='description' && value.length>old.details[key]!.length)old.details[key]=value;
    if(!old.publishedAt && record.publishedAt){old.publishedAt=record.publishedAt;old.temporal=record.temporal;}
    else if(old.publishedAt && record.publishedAt && old.publishedAt!==record.publishedAt){old.temporal='uncertain';}
  }
  return result;
}
