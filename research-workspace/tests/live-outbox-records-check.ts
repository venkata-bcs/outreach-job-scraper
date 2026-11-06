import assert from 'node:assert/strict';
import { fetchWebsite,extractWebsite } from '../adapters/scraper/website.js';
import { extractResearchRecords,mergeRecords,type ResearchRecord } from '../adapters/scraper/research-records.js';
const urls=['https://outbox.vc/','https://outbox.vc/careers','https://careers.outbox.vc/','https://careers.outbox.vc/account-management-intern-operations-305053'];
let records:ResearchRecord[]=[];
for(const url of urls){const page=await fetchWebsite(url);await extractWebsite(page);records=mergeRecords(records,extractResearchRecords(page,{url:'https://outbox.vc/',name:'Outbox Labs'}));}
assert.equal(records.filter(r=>r.kind==='product').length,4);assert.ok(records.some(r=>r.kind==='person' && r.title==="Alan D'Souza"));
const listing=records.find(r=>r.kind==='hiring' && r.title==='Account Management Intern (Operations)');assert.ok(listing);assert.equal(listing.publishedAt,'2026-10-23');assert.ok(listing.evidence.length>=2);assert.equal(listing.details.location,'India');
console.log(JSON.stringify({sources:urls,products:records.filter(r=>r.kind==='product').map(r=>r.title),people:records.filter(r=>r.kind==='person').map(r=>({name:r.title,role:r.details.role})),hiring:records.filter(r=>r.kind==='hiring').map(r=>({title:r.title,status:r.status,publishedAt:r.publishedAt,location:r.details.location,workplace:r.details.workplace,sources:r.evidence.length})),note:'Main careers page no-open-roles statement and external job listing are preserved as conflicting source claims; no universal current-hiring guarantee'}));
