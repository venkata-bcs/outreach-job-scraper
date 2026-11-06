const app=document.querySelector('#app');let poll;
const el=(tag,text,parent=app)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;parent.append(node);return node;};
const link=(text,href,parent=app)=>{const a=el('a',text,parent);a.href=href;a.rel='noreferrer';return a;};
const api=async(path,options)=>{const response=await fetch(path,options);const data=await response.json();if(!response.ok)throw Error(data.error);return data;};
const post=(path,body)=>api(path,{method:'POST',headers:{'content-type':'application/json'},...(body?{body:JSON.stringify(body)}:{})});
const scope=()=>el('p','Discovery has no total page/depth cap. Company pages, official linked profiles/job boards and explicitly reviewed sources are in scope. Unrelated profiles, account pages, calendar traps and unconfirmed query facets are excluded. Dynamic load-more remains unsupported. A finished run never means a complete company profile.').className='muted';
function fail(error){el('p',error.message).className='error';}
function action(label,path,parent=app,body){const button=el('button',label,parent);button.onclick=async()=>{button.disabled=true;try{await post(path,body);await show(location.pathname.split('/').pop(),location.pathname.startsWith('/companies/'));}catch(error){fail(error);button.disabled=false;}};return button;}
async function home(){
 el('h1','Research a company');el('p','Enter a company URL, public professional profile or company name. Every finding keeps its sources; unavailable information stays unknown.');
 el('p','Live website extraction, Google browser discovery and same-session human handoff. Local SQLite storage. Search/social access can require your verification; platform layouts are not universally supported. DoltHub, sales, sending, chat and graph are deferred.').className='muted';
 const form=el('form');const modeLabel=el('label','Input type',form);modeLabel.htmlFor='mode';const mode=el('select',undefined,form);mode.id='mode';for(const [value,text] of [['url','Company or profile URL'],['name','Company name']]){const option=el('option',text,mode);option.value=value;}
 const label=el('label','Company website URL',form);label.htmlFor='query';const input=el('input',undefined,form);input.id='query';input.type='url';input.placeholder='https://company.com';input.required=true;
 const hints=el('div',undefined,form);hints.hidden=true;const dl=el('label','Known domain (optional, helps distinguish names)',hints);dl.htmlFor='domain';const domain=el('input',undefined,hints);domain.id='domain';domain.placeholder='company.com';const ll=el('label','Location hint (optional)',hints);ll.htmlFor='locality';const locality=el('input',undefined,hints);locality.id='locality';
 mode.onchange=()=>{label.textContent=mode.value==='name'?'Company name':'Company website URL';input.type=mode.value==='name'?'text':'url';input.placeholder=mode.value==='name'?'Company name':'https://company.com';hints.hidden=mode.value!=='name';};
 const button=el('button','Start research',form);button.type='submit';const error=el('p','',form);error.className='error';
 form.onsubmit=async event=>{event.preventDefault();button.disabled=true;try{const body=mode.value==='name'?{name:input.value,domain:domain.value||undefined,locality:locality.value||undefined}:{url:input.value};const job=await post('/api/jobs',body);location.href='/jobs/'+job.id;}catch(e){error.textContent=e.message;button.disabled=false;}};
 scope();el('h2','Saved research');let offset=0;const list=el('div');const more=el('button','Load more saved runs');const load=async()=>{const jobs=await api('/api/jobs?offset='+offset);for(const job of jobs){const card=el('article',undefined,list);card.className='card';link(job.label||job.url,'/companies/'+job.id,card);el('p',`${job.status} | ${job.sourceCount} checked sources | ${job.recordCount??0} research records | ${new Date(job.createdAt).toLocaleString()}`,card);}offset+=jobs.length;more.hidden=jobs.length<50;};more.onclick=()=>load().catch(fail);await load();
}
const section=(id,title)=>{const node=el('section');node.id=id;el('h2',title,node);return node;};
// Presentation only: preserve source records and show derived summaries explicitly.
const cleanValues=values=>[...new Set(values.filter(v=>v!==undefined&&v!==null&&String(v).trim()).map(String))];
const valuesFor=(job,field)=>cleanValues(job.findings.filter(f=>f.field===field).map(f=>f.value));
const shortText=value=>{const text=String(value??'').replace(/\s+/g,' ').trim();return text.length>280?text.slice(0,277)+'…':text;};
function displayValue(value,parent){
 const text=String(value??'');
 if(/^https?:\/\//i.test(text)){try{const url=new URL(text);if(['http:','https:'].includes(url.protocol)){link(text,url.href,parent);return;}}catch{}}
 if(/^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/.test(text)){link(text,'mailto:'+text,parent);return;}
 el('span',text,parent);
}
function summaryTable(headers,parent){const wrap=el('div',undefined,parent);wrap.className='summary-table-wrap';const table=el('table',undefined,wrap);table.className='summary-table';const head=el('thead',undefined,table);const tr=el('tr',undefined,head);for(const h of headers){const th=el('th',h,tr);th.scope='col';}return el('tbody',undefined,table);}
function tableRow(body,label,values){const row=el('tr',undefined,body);const th=el('th',label,row);th.scope='row';const td=el('td',undefined,row);for(const value of cleanValues([values].flat())){const p=el('p',undefined,td);displayValue(value,p);}return td;}
function sourceDetails(evidence,parent,label='Sources and full evidence'){
 if(!evidence?.length)return;
 const panel=el('details',undefined,parent);el('summary',`${label} (${evidence.length})`,panel);
 for(const item of evidence){const row=el('div',undefined,panel);row.className='evidence-row';displayValue(item.sourceUrl,row);el('small',`Collected: ${item.observedAt||'unknown'}${item.publishedAt?' · Published: '+item.publishedAt:''}`,row);if(item.value)el('p',item.value,row);if(item.excerpt||item.evidence)el('blockquote',item.excerpt||item.evidence,row);}
}
function factCards(job,fields,parent){
 const available=fields.filter(field=>valuesFor(job,field).length);if(!available.length)return;
 const body=summaryTable(['Detail','Saved information'],parent);
 for(const field of available){const values=valuesFor(job,field);const cell=tableRow(body,field[0].toUpperCase()+field.slice(1),values.map(v=>field==='about'||field==='profile about'?shortText(v):v));sourceDetails(job.findings.filter(f=>f.field===field),cell);}
}
function recordCards(records,parent){
 if(!records.length){el('p','No structured records saved in this section yet. See coverage below for unchecked or blocked sources.',parent).className='empty-note';return;}
 const body=summaryTable(['Item','Published details'],parent);
 for(const record of records){
  const cell=tableRow(body,record.title,[]);const detail=record.details??{};
  for(const key of ['role','headline','description','statement'])if(detail[key])el('p',shortText(detail[key]),cell);
  for(const [key,label] of [['location','Location'],['workplace','Workplace'],['employmentType','Type'],['association','Association']])if(detail[key])el('p',label+': '+detail[key],cell);
  for(const key of ['url','applicationUrl','profileUrl'])if(detail[key]){const row=el('p',undefined,cell);displayValue(detail[key],row);}
  if(record.publishedAt)el('p','Published: '+record.publishedAt,cell);
  if(record.status)el('p','Saved status: '+(record.status==='active'?'Advertised active when collected':record.status),cell);
  if(record.technologyContext)el('p','Context: '+record.technologyContext,cell);
  const raw=el('details',undefined,cell);el('summary','All saved details',raw);for(const [key,value] of Object.entries(detail)){const row=el('p',undefined,raw);el('strong',key.replace(/([A-Z])/g,' $1')+': ',row);displayValue(typeof value==='object'?JSON.stringify(value):value,row);}
  sourceDetails(record.evidence,cell);
 }
}
function peopleSummary(job,parent){
 const people=(job.records??[]).filter(r=>r.kind==='person');const groups=new Map();
 for(const person of people){const key=person.title.normalize('NFKC').toLowerCase().replace(/[’']/g,'').replace(/\s+/g,' ').trim();if(!groups.has(key))groups.set(key,[]);groups.get(key).push(person);}
 if(!people.length){factCards(job,['key person'],parent);return;}
 const body=summaryTable(['Person','Role and professional details'],parent);
 for(const entries of groups.values()){
  const cell=tableRow(body,entries[0].title,[]);
  if(entries.length>1)el('small','Possible same person — name variants grouped for display only: '+cleanValues(entries.map(r=>r.title)).join(' / '),cell);
  for(const role of cleanValues(entries.flatMap(r=>[r.details?.role,r.details?.headline])))el('p',role,cell);
  for(const url of cleanValues(entries.map(r=>r.details?.profileUrl))){const row=el('p',undefined,cell);displayValue(url,row);}
  for(const description of cleanValues(entries.map(r=>r.details?.description))){el('p',shortText(description),cell);const full=el('details',undefined,cell);el('summary','Full professional profile text',full);el('p',description,full);}
  sourceDetails(entries.flatMap(r=>r.evidence??[]),cell);
  // Only explicitly dated list entries in the saved "Previously built" passage.
  const histories=cleanValues(entries.map(r=>r.details?.description));const past=[];
  for(const text of histories){const passage=text.match(/Previously (?:built|founded|worked on):([\s\S]*?)(?:Top skills|Current Ventures:|$)/i)?.[1];if(!passage)continue;for(const match of passage.matchAll(/(?:^|-)\s*([^\n()\-]+?)\s*\((\d{4}\s*[–-]\s*\d{4})\)/g)){const name=match[1].split(/\s+[–—]\s+/)[0].trim();if(!past.some(p=>p[0]===name&&p[1]===match[2]))past.push([name,match[2]]);}}
  if(past.length){el('h3','Past ventures mentioned in this profile',cell);el('p','Taken from the person’s saved profile text; not confirmed as projects of this company.',cell).className='muted';const pastBody=summaryTable(['Venture','Period stated'],cell);for(const [name,period] of past)tableRow(pastBody,name,period);}
 }
}
function companyOverview(job,parent){
 const body=summaryTable(['Detail','Saved information'],parent);
 if(job.url&&!job.url.includes('google.com/search'))tableRow(body,'Research URL',job.url);
 const about=valuesFor(job,'about');if(about.length){const cell=tableRow(body,'Business',shortText(about[0]));sourceDetails(job.findings.filter(f=>f.field==='about'),cell,'Descriptions and sources');}
 for(const field of ['location','email','phone','logo']){let values=valuesFor(job,field);if(field==='email')values=cleanValues(values.flatMap(v=>v.split(/[,;]\s*/)));if(!values.length)continue;const cell=tableRow(body,field==='logo'?'Logo reference':field[0].toUpperCase()+field.slice(1),values);sourceDetails(job.findings.filter(f=>f.field===field),cell);}
 const people=(job.records??[]).filter(r=>r.kind==='person');const names=cleanValues([...people.map(p=>p.title),...valuesFor(job,'key person')]);if(names.length){const cell=tableRow(body,'Key people',names);link('View roles and profiles','#people',cell);}
 const missing=['logo','location','phone','email'].filter(field=>!valuesFor(job,field).length);if(!names.length)missing.push('key people');if(missing.length){const cell=tableRow(body,'Not yet collected',missing.join(', '));el('small','Missing from this saved run; not proof the information does not exist.',cell);}
 el('p','Summary of saved source claims. Open evidence for original wording and collection dates. No independent verification is implied.',parent).className='muted';
}

async function show(id,details){
 clearTimeout(poll);const opened=[...app.querySelectorAll('details')].map((node,index)=>node.open?index:-1).filter(index=>index>=0);const job=await api('/api/jobs/'+id);app.replaceChildren();link('Back to research','/');el('h1',job.findings.find(f=>f.field==='name')?.value||job.findings.find(f=>f.field==='profile title')?.value||job.companyName||job.input?.value||'Company research');
 const records=job.records??[];const unique=new Set(job.findings.map(f=>f.field+'|'+f.value.trim().toLowerCase())).size;const observations=job.findings.length+records.reduce((n,r)=>n+r.evidence.length,0);
 const status=el('div');status.className='status';el('strong',job.status.toUpperCase(),status);el('p',job.stage,status);el('p',`${job.sources.length} checked sources | ${unique} unique facts | ${records.length} unique research records | ${observations} supporting observations`,status);el('p',`${job.queue?.pending??0} queued | ${job.queue?.blocked??0} blocked | ${job.queue?.failed??0} failed | ${(job.candidates??[]).filter(c=>c.match==='unresolved').length} unresolved candidates`,status);el('p','Run state describes processing. Profile completeness remains unknown; all claims require source assessment.',status);
 const busy=['queued','running','discovering','opening-browser'].includes(job.status);if(busy || job.action?.sessionId || job.search?.action?.sessionId){poll=setTimeout(()=>show(id,details).catch(fail),2000);}if(busy){el('progress',undefined,status).setAttribute('aria-label','Research in progress');}if(!details){const a=link('View company details','/companies/'+id);a.className='button';}
 if(['queued','running','discovering','needs-action','paused','partial'].includes(job.status)){if(job.status!=='paused')action('Pause research','/api/jobs/'+id+'/pause');action('Cancel research','/api/jobs/'+id+'/cancel');}
 if(['paused','partial','failed'].includes(job.status) && ((job.queue?.pending??0)+(job.queue?.failed??0)+(job.queue?.blocked??0)>0))action('Resume saved run','/api/jobs/'+id+'/resume');
 scope();
 if(job.search){const card=el('section');card.className='card';el('h2','Search coverage',card);el('p',`${job.search.checked.length} Google queries checked | ${job.search.status}`,card);if(job.search.error)el('p',job.search.error,card);if(job.search.action){el('p','Complete Google verification only in Chromium; then continue in that same session.',card);el('p',job.search.action.sessionId?'This session stays open during verification. Research continues automatically when the requested results are ready.':'Previous search session is unavailable; retry opens a new session.',card);}if(!busy && job.status!=='cancelled' && job.search.status!=='complete')action(job.search.action?'I completed Google verification - continue':'Retry Google discovery','/api/jobs/'+id+'/search-continue',card);}
 if(job.action){const card=el('section');card.className='card';el('h2','Human browser action',card);el('p',job.action.url+' | '+job.action.reason,card);el('p','Enter passwords, OTP and CAPTCHA only in Chromium. Independent sources continue while this source waits. This browser stays open during verification; research continues automatically when ready. Continue returns to the intended company/profile, never a private inbox.',card);if(!busy && job.status!=='cancelled'){action(job.action.sessionId?'Show existing browser session':'Open browser / render page','/api/jobs/'+id+'/browser/open',card);if(job.action.sessionId){action('I have completed it - continue','/api/jobs/'+id+'/browser/continue',card);action('Close browser and pause','/api/jobs/'+id+'/browser/close',card);}}}
 else if(!busy && !['cancelled','needs-review'].includes(job.status) && job.input?.kind!=='name')action('Open browser / render page','/api/jobs/'+id+'/browser/open');
 if(details){
  el('h2','Published company information');const nav=el('nav');nav.setAttribute('aria-label','Company detail sections');for(const [key,label] of [['overview','Overview'],['people','People & Contacts'],['projects','Products & Projects'],['activity','Recent Activity'],['hiring','Hiring'],['social','Social Profiles'],['sources','Sources & Coverage']])link(label,'#'+key,nav);
  companyOverview(job,section('overview','Overview'));
  const people=section('people','People & Contacts');peopleSummary(job,people);factCards(job,['email','phone','contact page'],people);
  const projects=section('projects','Products & Projects');recordCards(records.filter(r=>['project','product','service'].includes(r.kind)),projects);if(records.some(r=>r.kind==='technology')){el('h3','Published technology mentions',projects);recordCards(records.filter(r=>r.kind==='technology'),projects);}
  recordCards(records.filter(r=>r.kind==='activity'),section('activity','Recent Activity'));recordCards(records.filter(r=>r.kind==='hiring'),section('hiring','Hiring'));
  const social=section('social','Social Profiles');factCards(job,['profile title','profile headline','profile about','profile URL','social profile candidate'],social);
  const coverage=section('sources','Sources & Coverage');el('p','Checked sources, access blockers and unresolved search candidates are separate. Missing information means not found in checked sources.',coverage);
  if(records.some(r=>r.details.recordType==='Company hiring statement, not a job listing') && records.some(r=>r.kind==='hiring' && r.status==='active'))el('p','Hiring sources conflict: a company-page status statement and an advertised-open job listing were both found. Check their individual evidence and publication dates; do not assume either represents all current hiring.',coverage).className='status';
  for(const source of job.sources){const row=el('p',undefined,coverage);link(source.title||source.url,source.url,row);el('small',' | Collected '+source.observedAt,row);}
  if(Object.keys(job.errors??{}).length){el('h3','Blocked and failed sources',coverage);for(const [url,error] of Object.entries(job.errors)){const row=el('article',undefined,coverage);row.className='card';link(url,url,row);el('p',error,row);if(job.blocked?.[url] && !busy && job.status!=='cancelled')action('Open this blocked source','/api/jobs/'+id+'/browser/open',row,{url});}}
  if(job.search)for(const query of job.search.checked){const row=el('p',undefined,coverage);link(query.query,query.url,row);el('small',` | ${query.count} leads | ${query.observedAt}`,row);}
  el('h3','Discovered candidates and association evidence',coverage);if(!job.candidates?.length)el('p','No candidates found in checked sources; blocked searches are not completed discovery.',coverage);
  for(const candidate of job.candidates??[]){const row=el('article',undefined,coverage);row.className='card';link(candidate.title||candidate.url,candidate.url,row);el('p',candidate.kind+' | '+candidate.match,row);el('p',candidate.snippet,row);const evidence=el('details',undefined,row);el('summary','Why this source was discovered',evidence);for(const item of candidate.evidence){link(item.sourceUrl,item.sourceUrl,evidence);el('p',item.reason+' | '+item.observedAt,evidence);}if(!busy && job.status!=='cancelled'){if(job.input?.kind==='name' && !['social','hiring'].includes(candidate.kind))action('Select this company website','/api/jobs/'+id+'/select-company',row,{url:candidate.url});else if(candidate.match==='unresolved' || candidate.match==='same-domain')action('I confirm the company association - research this source','/api/jobs/'+id+'/candidates/review',row,{url:candidate.url});}}
 }
 if(job.warnings?.length){const notes=el('details');el('summary','Extraction warnings',notes);for(const warning of job.warnings)el('p',warning,notes);}if(job.events?.length){const history=el('details');el('summary','Research history',history);for(const event of job.events)el('p',event,history);}if(job.discoveryNotes){const notes=el('details');el('summary','Discovery exclusions',notes);for(const [reason,count] of Object.entries(job.discoveryNotes))el('p',`${reason}: ${count}`,notes);}
}
const match=location.pathname.match(/^\/(jobs|companies)\/([\w-]+)$/);(match?show(match[2],match[1]==='companies'):home()).catch(fail);
