import { DatabaseSync } from 'node:sqlite';
import type { Finding } from '../adapters/scraper/website.js';
import type { ResearchRecord } from '../adapters/scraper/research-records.js';
import type { Candidate,SearchProgress } from '../adapters/scraper/discovery.js';
import type { ApprovedSource } from '../adapters/scraper/source-scope.js';
export type Job = {
  id:string;url:string;status:string;stage:string;createdAt:string;
  sources:{url:string;observedAt:string;title:string}[];findings:Finding[];warnings:string[];
  attempts:Record<string,number>; errors:Record<string,string>; events:string[];
  records?:ResearchRecord[];
  input?:{kind:'url'|'name';value:string;domain?:string;locality?:string};candidates?:Candidate[];search?:SearchProgress;companyName?:string;
  approvedSources?:ApprovedSource[];blocked?:Record<string,string>;
  action?:{url:string;reason:string;sessionId?:string;expiresAt?:number};
  control?:'pause'|'cancel';queue?:Record<string,number>;discoveryNotes?:Record<string,number>;
  frontier?:string[];visited?:string[];failedUrls?:string[];limitReached?:boolean;maxPages?:number;
};
export class ResearchStore {
  readonly db:DatabaseSync;
  constructor(path:string) {
    this.db=new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;
      CREATE TABLE IF NOT EXISTS jobs(id TEXT PRIMARY KEY, data TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS queue(id INTEGER PRIMARY KEY,job TEXT NOT NULL,url TEXT NOT NULL,state TEXT NOT NULL DEFAULT 'pending',UNIQUE(job,url));
      CREATE INDEX IF NOT EXISTS queue_work ON queue(job,state,id);
      CREATE TABLE IF NOT EXISTS content(job TEXT NOT NULL,hash TEXT NOT NULL,UNIQUE(job,hash));`);
  }
  save(job:Job){this.db.prepare('INSERT INTO jobs VALUES(?,?) ON CONFLICT(id) DO UPDATE SET data=excluded.data').run(job.id,JSON.stringify(job));}
  jobs():Job[]{return this.db.prepare('SELECT data FROM jobs ORDER BY rowid').all().map(row=>JSON.parse(String(row.data)));}
  enqueue(job:string,urls:string[]){const statement=this.db.prepare('INSERT OR IGNORE INTO queue(job,url) VALUES(?,?)');this.db.exec('BEGIN');try{for(const url of urls)statement.run(job,url);this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}}
  next(job:string){return this.db.prepare("SELECT url FROM queue WHERE job=? AND state='pending' ORDER BY id LIMIT 1").get(job)?.url as string|undefined;}
  state(job:string,url:string,state:string){this.db.prepare('UPDATE queue SET state=? WHERE job=? AND url=?').run(state,job,url);}
  counts(job:string){return Object.fromEntries(this.db.prepare('SELECT state,COUNT(*) AS n FROM queue WHERE job=? GROUP BY state').all(job).map(row=>[String(row.state),Number(row.n)]));}
  resume(job:string){this.db.prepare("UPDATE queue SET state='pending' WHERE job=? AND state IN ('failed','blocked')").run(job);}
  duplicate(job:string,hash:string){return !!this.db.prepare('SELECT 1 FROM content WHERE job=? AND hash=?').get(job,hash);}
  finish(job:Job,url:string,state:string,hash?:string){
    this.db.exec('BEGIN');try{
      this.state(job.id,url,state);
      if(hash)this.db.prepare('INSERT OR IGNORE INTO content VALUES(?,?)').run(job.id,hash);
      job.queue=this.counts(job.id);this.save(job);this.db.exec('COMMIT');
    }catch(error){this.db.exec('ROLLBACK');throw error;}
  }
  close(){this.db.close();}
}
