(() => {
  'use strict';

  const OPS=[['equals','Equals'],['not_equals','Not equals'],['contains','Contains'],['not_contains','Does not contain'],['starts_with','Starts with'],['ends_with','Ends with'],['greater_than','Greater than'],['greater_than_or_equal','Greater than or equal'],['less_than','Less than'],['less_than_or_equal','Less than or equal'],['between','Between'],['before','Before'],['after','After'],['exists','Exists'],['not_exists','Does not exist'],['regex','Regex']];
  const TYPES=[['auto','Auto'],['text','Text'],['number','Number'],['date','Date'],['boolean','Boolean']];
  let main,nav,nativeSections=[],views={},fields=[],editingId=null,selectedRunId=null;

  const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
  const fmt=v=>{if(!v)return'—';const d=new Date(v);return Number.isNaN(d.getTime())?String(v):d.toLocaleString();};
  const csv=v=>{const t=String(v??'');return /[",\r\n]/u.test(t)?'"'+t.replace(/"/gu,'""')+'"':t;};
  function dl(name,text,type){const b=new Blob([text],{type});const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();URL.revokeObjectURL(u);}

  function navButton(label,fn,id=''){const b=el('button','exact-nav-button');b.type='button';if(id)b.id=id;const icon=label==='Objectives'?'◎':label==='Discover'?'⌕':label==='Results'?'◩':label==='Activity'?'≋':label==='API'?'{}':label==='History'?'◷':'⚙';b.append(el('span','exact-nav-icon',icon),el('span','exact-nav-label',label));b.addEventListener('click',fn);return b;}
  function setActive(label){nav.querySelectorAll('.exact-nav-button').forEach(b=>b.classList.toggle('active',b.querySelector('.exact-nav-label')?.textContent?.trim()===label));}
  function hideNative(hide){nativeSections.forEach(n=>n.classList.toggle('workspace-native-hidden',hide));}

  function pageHead(title,copy,kicker='AGENTIC LOOP WORKSPACE'){const h=el('div','workspace-page-head'),l=el('div'),a=el('a','workspace-home-link','Product Home');a.href='/';l.append(el('span','workspace-kicker',kicker),el('h1','',title),el('p','',copy));h.append(l,a);return h;}

  function show(name){Object.values(views).forEach(v=>v.hidden=true);if(name==='discover'){hideNative(false);setActive('Discover');}else{hideNative(true);if(views[name])views[name].hidden=false;setActive(name==='objectives'?'Objectives':name==='results'?'Results':name==='api'?'API':name==='history'?'History':'Settings');}if(location.hash!=='#'+name)history.replaceState(null,'','#'+name);if(name==='objectives')void loadObjectives();if(name==='results')void loadRuns();}

  function renderFieldChips(){const host=document.getElementById('objectiveFieldChips');if(!host)return;host.innerHTML='';if(!fields.length){host.append(el('span','hint','No required fields added. If left empty, strongest detected fields will be used.'));return;}for(const field of fields){const chip=el('span','objective-field-chip');chip.append(document.createTextNode(field));const x=el('button','','×');x.type='button';x.addEventListener('click',()=>{fields=fields.filter(v=>v!==field);renderFieldChips();});chip.append(x);host.append(chip);}}
  function addField(){const input=document.getElementById('objectiveFieldInput');if(!input)return;for(const value of input.value.split(/[\n,]/u).map(v=>v.trim()).filter(Boolean)){if(!fields.some(v=>v.toLowerCase()===value.toLowerCase()))fields.push(value);}input.value='';renderFieldChips();}

  function makeValue(type,role,value=''){const i=document.createElement('input');i.dataset.role=role;i.className=role==='filter-value-to'?'objective-filter-value-to':'objective-filter-value';i.value=value??'';i.type=type==='number'?'number':type==='date'?'date':'text';if(type==='number')i.step='any';i.placeholder=role==='filter-value-to'?'Second value':'Value';return i;}
  function syncFilter(row){const op=row.querySelector('[data-role="filter-operator"]').value,type=row.querySelector('[data-role="filter-type"]').value;const av=row.querySelector('[data-role="filter-value"]')?.value??'',bv=row.querySelector('[data-role="filter-value-to"]')?.value??'';const a=makeValue(type,'filter-value',av),b=makeValue(type,'filter-value-to',bv);row.querySelector('[data-role="filter-value"]')?.replaceWith(a);row.querySelector('[data-role="filter-value-to"]')?.replaceWith(b);const none=op==='exists'||op==='not_exists';a.hidden=none;b.hidden=none||op!=='between';if(op==='between'){a.placeholder=type==='date'?'From':'Minimum';b.placeholder=type==='date'?'To':'Maximum';}}
  function addFilter(host,initial={}){const r=el('div','objective-filter-row');const f=document.createElement('input');f.placeholder='Field intent';f.dataset.role='filter-field';f.value=initial.fieldIntent||'';const o=document.createElement('select');o.dataset.role='filter-operator';for(const [v,l] of OPS){const x=document.createElement('option');x.value=v;x.textContent=l;x.selected=(initial.operator||'contains')===v;o.append(x);}const t=document.createElement('select');t.dataset.role='filter-type';for(const [v,l] of TYPES){const x=document.createElement('option');x.value=v;x.textContent=l;x.selected=(initial.valueType||'auto')===v;t.append(x);}const a=makeValue(initial.valueType||'auto','filter-value',initial.value??''),b=makeValue(initial.valueType||'auto','filter-value-to',initial.valueTo??'');const x=el('button','objective-filter-remove','×');x.type='button';x.addEventListener('click',()=>r.remove());o.addEventListener('change',()=>syncFilter(r));t.addEventListener('change',()=>syncFilter(r));r.append(f,o,t,a,b,x);host.append(r);syncFilter(r);}

  function buildObjectives(){const v=el('section','workspace-view');v.id='workspaceObjectives';v.append(pageHead('Objectives','Tell Agentic Loop what records you want, which fields matter and which conditions must match.','OBJECTIVE MODE'));const grid=el('div','workspace-grid'),formCard=el('div','workspace-card'),sheet=el('div','workspace-card');formCard.append(el('h2','','Create Objective'),el('p','hint','The Objective Sheet is a reusable contract for the objective runner and API.'));const form=el('form','objective-form');form.id='objectiveForm';const name=wrap('Objective name',input('objectiveName','Example: Jobs listed today'));const source=wrap('Source website',input('objectiveSource','https://example.com',true));const desc=wrap('What data do you want?',textarea('objectiveDescription','Describe the records you want and what should qualify.',true));const fw=el('div','objective-field');fw.append(el('label','','Required fields'));const entry=el('div','objective-field-entry'),fi=input('objectiveFieldInput','Add a field, for example Company name'),fa=el('button','objective-button','+ Add field');fa.type='button';fa.addEventListener('click',addField);fi.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();addField();}});entry.append(fi,fa);const chips=el('div','objective-field-chips');chips.id='objectiveFieldChips';fw.append(entry,chips);const fl=el('div','objective-field');fl.append(el('label','','Filters'));const list=el('div','objective-filter-list');list.id='objectiveFilterList';const add=el('button','objective-button','+ Add filter');add.type='button';add.addEventListener('click',()=>addFilter(list));fl.append(list,add);const ow=el('div','objective-field'),outs=el('div','objective-outputs');ow.append(el('label','','Outputs'));for(const [val,label] of [['table','Table'],['csv','CSV'],['json','JSON'],['api','API']]){const h=el('label','objective-output'),c=document.createElement('input');c.type='checkbox';c.value=val;c.dataset.role='objective-output';c.checked=val==='table'||val==='api';h.append(c,document.createTextNode(label));outs.append(h);}ow.append(outs);const status=el('div','objective-status');status.id='objectiveFormStatus';const actions=el('div','objective-inline-actions'),save=el('button','objective-button primary','Save Objective'),cancel=el('button','objective-button','Cancel Edit'),explore=el('button','objective-button','Explore Website Instead');save.type='submit';save.id='objectiveSaveButton';cancel.type='button';cancel.id='objectiveCancelEdit';cancel.hidden=true;cancel.addEventListener('click',resetForm);explore.type='button';explore.addEventListener('click',()=>show('discover'));actions.append(save,cancel,explore);form.append(name,source,desc,fw,fl,ow,status,actions);form.addEventListener('submit',saveObjective);formCard.append(form);sheet.append(el('h2','','Objective Sheet'),el('p','hint','Save, reuse, run and expose each objective through the API.'));const table=el('div','objective-table-wrap');table.id='objectiveTableHost';sheet.append(table);grid.append(formCard,sheet);v.append(grid);addFilter(list);renderFieldChips();return v;}
  function wrap(label,control){const w=el('div','objective-field');w.append(el('label','',label),control);return w;}function input(id,ph,req=false){const i=document.createElement('input');i.id=id;i.placeholder=ph;i.required=req;return i;}function textarea(id,ph,req=false){const i=document.createElement('textarea');i.id=id;i.placeholder=ph;i.required=req;return i;}

  function filters(){return [...document.querySelectorAll('#objectiveFilterList .objective-filter-row')].map(r=>({fieldIntent:r.querySelector('[data-role="filter-field"]').value.trim(),operator:r.querySelector('[data-role="filter-operator"]').value,valueType:r.querySelector('[data-role="filter-type"]').value,value:r.querySelector('[data-role="filter-value"]').value.trim(),valueTo:r.querySelector('[data-role="filter-value-to"]').value.trim()})).filter(f=>f.fieldIntent);}
  function resetForm(){document.getElementById('objectiveForm')?.reset();editingId=null;fields=[];renderFieldChips();const list=document.getElementById('objectiveFilterList');if(list){list.innerHTML='';addFilter(list);}document.querySelectorAll('[data-role="objective-output"]').forEach(c=>c.checked=c.value==='table'||c.value==='api');document.getElementById('objectiveSaveButton').textContent='Save Objective';document.getElementById('objectiveCancelEdit').hidden=true;const s=document.getElementById('objectiveFormStatus');s.className='objective-status';s.textContent='';}
  async function saveObjective(e){e.preventDefault();addField();const s=document.getElementById('objectiveFormStatus');s.className='objective-status';s.textContent=editingId?'Updating objective...':'Saving objective...';const payload={name:document.getElementById('objectiveName').value.trim(),sourceUrl:document.getElementById('objectiveSource').value.trim(),objective:document.getElementById('objectiveDescription').value.trim(),fields,filters:filters(),outputs:[...document.querySelectorAll('[data-role="objective-output"]:checked')].map(x=>x.value)};try{const r=await fetch(editingId?'/api/objectives/'+encodeURIComponent(editingId):'/api/objectives',{method:editingId?'PATCH':'POST',headers:{'content-type':'application/json'},body:JSON.stringify(payload)}),b=await r.json();if(!r.ok)throw new Error(b.error||'Could not save objective.');resetForm();await loadObjectives();}catch(err){s.className='objective-status error';s.textContent=err instanceof Error?err.message:'Could not save objective.';}}
  async function objective(id){const r=await fetch('/api/objectives/'+encodeURIComponent(id)),b=await r.json();if(!r.ok)throw new Error(b.error||'Could not load objective.');return b;}
  async function edit(id){const o=await objective(id);editingId=id;document.getElementById('objectiveName').value=o.name??'';document.getElementById('objectiveSource').value=o.sourceUrl??'';document.getElementById('objectiveDescription').value=o.objective??'';fields=Array.isArray(o.fields)?[...o.fields]:[];renderFieldChips();const list=document.getElementById('objectiveFilterList');list.innerHTML='';(o.filters?.length?o.filters:[{}]).forEach(f=>addFilter(list,f));document.querySelectorAll('[data-role="objective-output"]').forEach(c=>c.checked=Array.isArray(o.outputs)&&o.outputs.includes(c.value));document.getElementById('objectiveSaveButton').textContent='Update Objective';document.getElementById('objectiveCancelEdit').hidden=false;document.getElementById('objectiveForm').scrollIntoView({behavior:'smooth',block:'start'});}
  async function duplicate(id){const o=await objective(id);const r=await fetch('/api/objectives',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:(o.name||'Objective')+' copy',sourceUrl:o.sourceUrl,objective:o.objective,fields:o.fields,filters:o.filters,outputs:o.outputs})});if(!r.ok){const b=await r.json();throw new Error(b.error||'Could not duplicate objective.');}await loadObjectives();}
  async function remove(id){if(!confirm('Delete this objective?'))return;await fetch('/api/objectives/'+encodeURIComponent(id),{method:'DELETE'});await loadObjectives();}
  async function run(id,b){const old=b.textContent;b.disabled=true;b.textContent='Running...';window.AgenticActivity?.log?.({stage:'REQUEST',level:'running',message:'Objective execution started.'});try{const r=await fetch('/api/objectives/'+encodeURIComponent(id)+'/run',{method:'POST'}),body=await r.json();window.AgenticActivity?.log?.({stage:'RESULT',level:body.status==='FAILED'?'error':body.status==='PARTIAL'?'warning':'success',message:body.status==='FAILED'?'Objective execution failed.':'Objective execution completed.',detail:body.status==='FAILED'?(body.error??''):String(body.recordCount??0)+' matching records'});await loadObjectives();selectedRunId=body.runId??null;show('results');}catch(err){alert(err instanceof Error?err.message:'Objective run failed.');}finally{b.disabled=false;b.textContent=old;}}

  function renderObjectives(items){const host=document.getElementById('objectiveTableHost');if(!host)return;host.innerHTML='';if(!items.length){host.append(el('div','objective-empty','No objectives saved yet.'));return;}const table=el('table','objective-table'),head=document.createElement('tr');for(const h of ['NAME','SOURCE','FIELDS','FILTERS','LAST RUN','STATUS','ACTIONS'])head.append(el('th','',h));const th=document.createElement('thead');th.append(head);table.append(th);const body=document.createElement('tbody');for(const item of items){const tr=document.createElement('tr');let source=item.sourceUrl;try{source=new URL(item.sourceUrl).hostname}catch{}tr.append(el('td','',item.name),el('td','',source),el('td','',item.fields?.length?item.fields.join(', '):'Auto'),el('td','',item.filters?.length?item.filters.map(f=>f.fieldIntent+' '+f.operator.replaceAll('_',' ')+(f.value?' '+f.value:'')+(f.operator==='between'&&f.valueTo?' → '+f.valueTo:'')).join('; '):'None'),el('td','',fmt(item.lastRunAt)));const sc=document.createElement('td');sc.append(el('span','objective-pill '+String(item.status||'READY').toLowerCase(),item.status||'READY'));tr.append(sc);const ac=el('td','objective-actions-cell'),rb=el('button','objective-button run','Run'),eb=el('button','objective-button','Edit'),db=el('button','objective-button','Duplicate'),ab=el('button','objective-button','API'),xb=el('button','objective-button danger','Delete');for(const x of [rb,eb,db,ab,xb])x.type='button';rb.disabled=item.status==='RUNNING';rb.addEventListener('click',()=>void run(item.objectiveId,rb));eb.addEventListener('click',()=>void edit(item.objectiveId));db.addEventListener('click',()=>void duplicate(item.objectiveId));ab.addEventListener('click',()=>{show('api');document.getElementById('objectiveApiFocused').textContent='Selected objective: '+item.objectiveId+' — GET /api/objectives/'+item.objectiveId+'/results';});xb.addEventListener('click',()=>void remove(item.objectiveId));ac.append(rb,eb,db,ab,xb);tr.append(ac);body.append(tr);}table.append(body);host.append(table);}
  async function loadObjectives(){const host=document.getElementById('objectiveTableHost');if(!host)return;try{const r=await fetch('/api/objectives'),b=await r.json();if(!r.ok)throw new Error(b.error||'Could not load objectives.');renderObjectives(Array.isArray(b.objectives)?b.objectives:[]);}catch(err){host.innerHTML='';host.append(el('div','objective-empty',err instanceof Error?err.message:'Could not load objectives.'));}}

  function buildResults(){const v=el('section','workspace-view');v.id='workspaceResults';v.append(pageHead('Results','Review completed Objective runs and their actual filtered record rows.','OBJECTIVE OUTPUT'));const layout=el('div','results-layout'),left=el('div','workspace-card'),right=el('div','workspace-card');left.append(el('h2','','Recent Runs'),el('p','hint','Each run keeps its selected target, mappings, filters and warnings.'));const list=el('div','result-runs');list.id='objectiveRunList';left.append(list);right.id='objectiveRunDetail';right.append(el('div','objective-empty','Run an objective or select a previous run.'));layout.append(left,right);v.append(layout);return v;}
  async function loadRuns(){const host=document.getElementById('objectiveRunList');if(!host)return;try{const r=await fetch('/api/objective-runs'),b=await r.json();if(!r.ok)throw new Error(b.error||'Could not load runs.');renderRuns(Array.isArray(b.runs)?b.runs:[]);}catch(err){host.innerHTML='';host.append(el('div','objective-empty',err instanceof Error?err.message:'Could not load runs.'));}}
  function renderRuns(runs){const host=document.getElementById('objectiveRunList');host.innerHTML='';if(!runs.length){host.append(el('div','objective-empty','No objective runs yet.'));return;}for(const run of runs){const b=el('button','result-run-card');b.type='button';b.dataset.runId=run.runId;b.append(el('strong','',run.objectiveName||run.objectiveId),el('span','result-run-meta',(run.status||'UNKNOWN')+' · '+String(run.recordCount??0)+' records · '+fmt(run.completedAt)));b.addEventListener('click',()=>{selectedRunId=run.runId;host.querySelectorAll('.result-run-card').forEach(x=>x.classList.toggle('active',x===b));void detail(run);});host.append(b);}const selected=runs.find(r=>r.runId===selectedRunId)||runs[0];selectedRunId=selected.runId;void detail(selected);}
  async function detail(summary){const box=document.getElementById('objectiveRunDetail');box.innerHTML='';let run=summary;try{const r=await fetch('/api/objective-runs/'+encodeURIComponent(summary.runId)),b=await r.json();if(r.ok)run=b;}catch{}const head=el('div','result-detail-head'),copy=el('div'),acts=el('div','objective-inline-actions');copy.append(el('h2','',run.objectiveName||'Objective Result'),el('p','',run.selectedTarget?.url||run.sourceUrl||''));const rows=Array.isArray(run.rows)?run.rows:[],fs=Array.isArray(run.fields)?run.fields:[];const c=el('button','objective-button','Export CSV'),j=el('button','objective-button','Export JSON');c.type=j.type='button';c.disabled=!rows.length||!fs.length;j.disabled=!rows.length;c.addEventListener('click',()=>dl('objective-results.csv',[fs.map(csv).join(','),...rows.map(r=>fs.map(f=>csv(r.values?.[f]??'')).join(','))].join('\r\n'),'text/csv;charset=utf-8'));j.addEventListener('click',()=>dl('objective-results.json',JSON.stringify(run,null,2),'application/json;charset=utf-8'));acts.append(c,j);head.append(copy,acts);box.append(head);const strip=el('div','result-summary-strip');for(const x of [String(run.recordCount??0)+' matching records',String(run.recordsBeforeFilter??0)+' before filtering',run.status||'UNKNOWN',run.executionMode||'',run.semanticAiUsed?'Semantic AI used':'Deterministic only'])if(x)strip.append(el('span','result-summary-chip',x));box.append(strip);if(rows.length&&fs.length){const wrap=el('div','result-table-wrap'),table=el('table','result-table'),hr=document.createElement('tr'),thead=document.createElement('thead');for(const f of fs)hr.append(el('th','',f));thead.append(hr);table.append(thead);const tbody=document.createElement('tbody');for(const row of rows){const tr=document.createElement('tr');for(const f of fs)tr.append(el('td','',row.values?.[f]??''));tbody.append(tr);}table.append(tbody);wrap.append(table);box.append(wrap);}else box.append(el('div','objective-empty',run.error||'No matching record rows were produced.'));if(run.warnings?.length){const ul=el('ul','result-warning-list');for(const w of run.warnings)ul.append(el('li','',w));box.append(ul);}}

  function buildApi(){const v=el('section','workspace-view workspace-simple');v.id='workspaceApi';v.append(pageHead('API','Create, run and read Objective Sheets programmatically.','OBJECTIVE API'));const card=el('div','workspace-card');card.append(el('h2','','Objective API'),el('p','hint','The same objective contract used in the UI is available through HTTP.'));for(const [m,u] of [['GET','/api/objectives'],['POST','/api/objectives'],['GET','/api/objectives/:id'],['PATCH','/api/objectives/:id'],['DELETE','/api/objectives/:id'],['POST','/api/objectives/:id/run'],['GET','/api/objectives/:id/status'],['GET','/api/objectives/:id/results'],['GET','/api/objective-runs'],['GET','/api/objective-runs/:runId']]){const r=el('div','api-endpoint');r.append(el('span','api-method',m),el('span','',u));card.append(r);}const note=el('div','workspace-note','Select API from an objective row to see its result endpoint here.');note.id='objectiveApiFocused';card.append(note,el('div','workspace-note','Objective Run V1 is deterministic: it analyzes the supplied source first and only uses bounded relevance discovery when needed. It does not call OpenRouter.'));v.append(card);return v;}
  function simple(id,title,copy){const v=el('section','workspace-view workspace-simple');v.id='workspace'+id;v.append(pageHead(title,copy));const card=el('div','workspace-card');card.append(el('h2','',title),el('p','hint',copy),el('div','workspace-note',id==='History'?'Objective runs are persisted in Results. This area can later add revisions, schedules and longer-term history.':'Settings will hold workspace defaults, output preferences and future agent controls.'));v.append(card);return v;}

  function rebuildNav(){nav=document.querySelector('.exact-nav');if(!nav)return false;nav.innerHTML='';nav.append(navButton('Objectives',()=>show('objectives')),navButton('Discover',()=>show('discover')),navButton('Results',()=>show('results')),navButton('Activity',()=>{setActive('Activity');window.AgenticActivity?.open?window.AgenticActivity.open():alert('Activity monitor is not available yet.');},'agenticActivityNav'),navButton('API',()=>show('api')),navButton('History',()=>show('history')),navButton('Settings',()=>show('settings')));return true;}
  function mount(){const dash=document.getElementById('exactAgenticDashboard');main=document.querySelector('.exact-main');if(!dash||!main||!document.querySelector('.exact-nav')){setTimeout(mount,80);return;}if(document.getElementById('workspaceObjectives'))return;nativeSections=[...main.children];views={objectives:buildObjectives(),results:buildResults(),api:buildApi(),history:simple('History','History','Review previous objective activity and future revision history.'),settings:simple('Settings','Settings','Configure workspace behavior and future agent preferences.')};Object.values(views).forEach(v=>{v.hidden=true;main.append(v);});rebuildNav();const brand=document.querySelector('.exact-brand');if(brand){brand.style.cursor='pointer';brand.title='Product home';brand.addEventListener('click',()=>location.href='/');}const requested=location.hash.replace('#','').toLowerCase();show(['discover','results','api','history','settings'].includes(requested)?requested:'objectives');window.addEventListener('hashchange',()=>{const value=location.hash.replace('#','').toLowerCase();if(['objectives','discover','results','api','history','settings'].includes(value))show(value);});}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mount,{once:true});else mount();
})();

/* AGENTIC_DISCOVER_FLOW_STABLE_V3 */
(() => {
    'use strict';

    const screens =
        new Set([
            'enter',
            'structure',
            'fields',
        ]);

    let mounted =
        false;

    let screen =
        'enter';

    let waitingForDiscovery =
        false;

    let flowRoot =
        null;

    let enterScreen =
        null;

    let structureScreen =
        null;

    let fieldsScreen =
        null;

    let statusMirror =
        null;

    let originalForm =
        null;

    let originalInput =
        null;

    let originalTree =
        null;

    let originalStatus =
        null;

    let leftWorkbench =
        null;

    let dataHost =
        null;


    function currentRoute() {

        return String(
            location.hash
            || '',
        )
            .replace(
                /^#\/?/u,
                '',
            )
            .trim()
            .toLowerCase();
    }


    function isDiscoverRoute() {

        return currentRoute()
            === 'discover';
    }


    function make(
        tag,
        className = '',
        text = '',
    ) {

        const node =
            document.createElement(
                tag,
            );


        if (
            className
        ) {
            node.className =
                className;
        }


        if (
            text
        ) {
            node.textContent =
                text;
        }


        return node;
    }


    function createHeading(
        kicker,
        title,
        copy,
        backLabel = '',
    ) {

        const header =
            make(
                'header',
                'discover-v3-head',
            );


        const copyHost =
            make(
                'div',
                'discover-v3-head-copy',
            );


        copyHost.append(
            make(
                'span',
                'discover-v3-kicker',
                kicker,
            ),

            make(
                'h1',
                '',
                title,
            ),

            make(
                'p',
                '',
                copy,
            ),
        );


        header.append(
            copyHost,
        );


        if (
            backLabel
        ) {

            const back =
                make(
                    'button',
                    'discover-v3-back',
                    '← ' + backLabel,
                );


            back.type =
                'button';

            back.dataset.discoverBack =
                'true';


            header.append(
                back,
            );
        }


        return header;
    }


    function updateStatusMirror() {

        if (
            statusMirror === null
            || originalStatus === null
        ) {
            return;
        }


        const text =
            String(
                originalStatus.textContent
                || '',
            )
                .replace(
                    /\s+/gu,
                    ' ',
                )
                .trim();


        statusMirror.textContent =
            text
            || 'Enter a website URL and click Discover Website.';


        const lower =
            text.toLowerCase();


        statusMirror.dataset.state =
            lower.includes(
                'error',
            )
            || lower.includes(
                'failed',
            )
                ? 'error'
                : lower.includes(
                    'discover',
                )
                || lower.includes(
                    'rendering',
                )
                || lower.includes(
                    'opening',
                )
                    ? 'running'
                    : 'idle';
    }


    function setScreen(
        next,
    ) {

        if (
            !screens.has(
                next,
            )
        ) {
            return;
        }


        screen =
            next;


        document.body.dataset.discoverScreen =
            next;


        if (
            enterScreen !== null
        ) {
            enterScreen.hidden =
                next !== 'enter';
        }


        if (
            structureScreen !== null
        ) {
            structureScreen.hidden =
                next !== 'structure';
        }


        if (
            fieldsScreen !== null
        ) {
            fieldsScreen.hidden =
                next !== 'fields';
        }


        if (
            next === 'enter'
        ) {

            waitingForDiscovery =
                false;


            if (
                originalInput !== null
            ) {

                requestAnimationFrame(
                    () => {
                        originalInput.focus();
                    },
                );
            }
        }


        window.scrollTo({
            top:
                0,

            behavior:
                'instant',
        });
    }


    function syncRoute() {

        const active =
            isDiscoverRoute();


        document.body.classList.toggle(
            'discover-flow-v3-active',
            active,
        );


        if (
            flowRoot !== null
        ) {
            flowRoot.hidden =
                !active;
        }


        if (
            active
        ) {
            setScreen(
                'enter',
            );
        }
    }


    function buildFlow() {

        if (
            mounted
        ) {
            return true;
        }


        const main =
            document.querySelector(
                '.exact-main',
            );


        const topbar =
            document.querySelector(
                '.exact-topbar',
            );


        const workbench =
            document.querySelector(
                '.exact-workbench',
            );


        const bottom =
            document.querySelector(
                '.exact-bottom',
            );


        originalForm =
            document.getElementById(
                'discoverForm',
            );


        originalInput =
            document.getElementById(
                'websiteInput',
            );


        originalTree =
            document.getElementById(
                'structureTree',
            );


        originalStatus =
            document.getElementById(
                'discoveryStatus',
            );


        leftWorkbench =
            document.querySelector(
                '.exact-left-workbench',
            );


        dataHost =
            document.querySelector(
                '.exact-data-host',
            );


        if (
            main === null
            || topbar === null
            || workbench === null
            || bottom === null
            || originalForm === null
            || originalInput === null
            || originalTree === null
            || originalStatus === null
            || leftWorkbench === null
            || dataHost === null
        ) {
            return false;
        }


        flowRoot =
            make(
                'section',
                'discover-v3-root',
            );


        flowRoot.id =
            'discoverFlowV3';


        /* ---------------- STEP 1 ---------------- */

        enterScreen =
            make(
                'section',
                'discover-v3-screen discover-v3-enter',
            );


        enterScreen.dataset.screen =
            'enter';


        enterScreen.append(
            createHeading(
                'DISCOVER · STEP 1',
                'Enter Website',
                'Enter a website URL to discover its structure and available pages.',
            ),
        );


        const urlCard =
            make(
                'div',
                'discover-v3-url-card',
            );


        const urlCopy =
            make(
                'div',
                'discover-v3-url-copy',
            );


        urlCopy.append(
            make(
                'strong',
                '',
                'Website URL',
            ),

            make(
                'span',
                '',
                'Start with the website you want Agentic Loop to inspect.',
            ),
        );


        const formHost =
            make(
                'div',
                'discover-v3-form-host',
            );


        /*
         * Move the REAL existing form instead of creating a
         * second form. All current discovery listeners continue
         * to work because the element itself is preserved.
         */
        formHost.append(
            originalForm,
        );


        statusMirror =
            make(
                'div',
                'discover-v3-status',
                'Enter a website URL and click Discover Website.',
            );


        urlCard.append(
            urlCopy,
            formHost,
            statusMirror,
        );


        enterScreen.append(
            urlCard,
        );


        const discoverButton =
            originalForm.querySelector(
                '#discoverButton',
            );


        if (
            discoverButton !== null
        ) {
            discoverButton.textContent =
                'Discover Website';
        }


        /* ---------------- STEP 2 ---------------- */

        structureScreen =
            make(
                'section',
                'discover-v3-screen discover-v3-structure',
            );


        structureScreen.dataset.screen =
            'structure';


        structureScreen.append(
            createHeading(
                'DISCOVER · STEP 2',
                'Discovered Structure & Preview',
                'Select a discovered page from the tree. Agentic Loop will open its scrapable fields next.',
                'Change Website',
            ),

            /*
             * Move the REAL existing left workbench. This
             * preserves the exact tree and preview components.
             */
            leftWorkbench,
        );


        /* ---------------- STEP 3 ---------------- */

        fieldsScreen =
            make(
                'section',
                'discover-v3-screen discover-v3-fields',
            );


        fieldsScreen.dataset.screen =
            'fields';


        fieldsScreen.append(
            createHeading(
                'DISCOVER · STEP 3',
                'Scrapable Data Fields',
                'Review the selected page, analyze its fields and choose exactly what you want to scrape.',
                'Back to Structure',
            ),

            /*
             * Move the REAL existing field preview + action row.
             */
            dataHost,
        );


        flowRoot.append(
            enterScreen,
            structureScreen,
            fieldsScreen,
        );


        main.insertBefore(
            flowRoot,
            workbench,
        );


        for (
            const back
            of flowRoot.querySelectorAll(
                '[data-discover-back="true"]',
            )
        ) {

            back.addEventListener(
                'click',
                () => {

                    setScreen(
                        screen === 'fields'
                            ? 'structure'
                            : 'enter',
                    );
                },
            );
        }


        originalForm.addEventListener(
            'submit',
            () => {

                waitingForDiscovery =
                    true;


                updateStatusMirror();
            },
            true,
        );


        /*
         * The existing app already reports the authoritative
         * successful discovery message here:
         *
         * "Discovered N structure node(s)."
         *
         * Move to Step 2 only after that real success signal.
         */
        const discoveryObserver =
            new MutationObserver(
                () => {

                    updateStatusMirror();


                    if (
                        !waitingForDiscovery
                    ) {
                        return;
                    }


                    const statusText =
                        String(
                            originalStatus.textContent
                            || '',
                        )
                            .replace(
                                /\s+/gu,
                                ' ',
                            )
                            .trim();


                    const success =
                        /^Discovered\s+\d+\s+structure node\(s\)\./iu
                            .test(
                                statusText,
                            );


                    if (
                        success
                    ) {

                        waitingForDiscovery =
                            false;


                        setScreen(
                            'structure',
                        );
                    }
                },
            );


        discoveryObserver.observe(
            originalStatus,
            {
                childList:
                    true,

                subtree:
                    true,

                characterData:
                    true,
            },
        );


        /*
         * app.js calls stopPropagation() on previewable node
         * content. Capture phase is intentional so we can
         * observe the click without changing that working code.
         */
        document.addEventListener(
            'click',
            event => {

                if (
                    !isDiscoverRoute()
                    || screen !== 'structure'
                ) {
                    return;
                }


                const target =
                    event.target instanceof Element
                        ? event.target
                        : null;


                const content =
                    target?.closest(
                        '#structureTree .node-content[data-previewable="true"]',
                    );


                if (
                    content === null
                    || content === undefined
                ) {
                    return;
                }


                /*
                 * Let the existing page-selection/preview
                 * handler finish first, then show Step 3.
                 */
                setTimeout(
                    () => {

                        setScreen(
                            'fields',
                        );
                    },
                    80,
                );
            },
            true,
        );


        window.addEventListener(
            'hashchange',
            syncRoute,
        );


        document.addEventListener(
            'click',
            event => {

                const target =
                    event.target instanceof Element
                        ? event.target
                        : null;


                const navButton =
                    target?.closest(
                        '.exact-nav-button',
                    );


                if (
                    navButton === null
                    || navButton === undefined
                ) {
                    return;
                }


                const label =
                    String(
                        navButton.textContent
                        || '',
                    )
                        .replace(
                            /\s+/gu,
                            ' ',
                        )
                        .trim()
                        .toLowerCase();


                if (
                    label.includes(
                        'discover',
                    )
                ) {

                    setTimeout(
                        () => {

                            if (
                                isDiscoverRoute()
                            ) {
                                setScreen(
                                    'enter',
                                );
                            }
                        },
                        0,
                    );
                }
            },
            true,
        );


        updateStatusMirror();


        mounted =
            true;


        syncRoute();


        return true;
    }


    function ensureMounted() {

        if (
            buildFlow()
        ) {
            return;
        }


        setTimeout(
            ensureMounted,
            80,
        );
    }


    if (
        document.readyState
        === 'loading'
    ) {

        document.addEventListener(
            'DOMContentLoaded',
            ensureMounted,
            {
                once:
                    true,
            },
        );

    } else {

        ensureMounted();
    }


    window.AgenticDiscoverFlow = {
        enter:
            () => setScreen(
                'enter',
            ),

        structure:
            () => setScreen(
                'structure',
            ),

        fields:
            () => setScreen(
                'fields',
            ),

        getScreen:
            () => screen,
    };
})();
