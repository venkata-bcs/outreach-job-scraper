import { fetchWebsite,extractWebsite } from '../adapters/scraper/website.js';
const url=process.env.RESEARCH_TEST_URL;if(!url)throw Error('Set RESEARCH_TEST_URL');
const page=await fetchWebsite(url);const result=await extractWebsite(page);
console.log(JSON.stringify({url:page.finalUrl,title:result.title,findings:result.findings,links:result.links,bytes:page.bodyBytes}));
