import { describe,it,expect } from 'vitest';
import { profileEvidence } from '../adapters/scraper/profile-evidence.js';
import { PageStateClassifier } from '../../src/page-state/page-state-classifier.js';
import { hasGoogleResults,parseGoogleResults,googleResultRedirects } from '../adapters/scraper/discovery.js';
describe('real rendered layout regressions',()=>{
 it('reads H2 identity, nested headline and About only from primary content',()=>{
  const html='<header><h2>0 notifications</h2><p>Signed in account name</p></header><main><div><div><div><h2>Public Professional</h2></div></div><p>Founder and CEO of Example Company</p><div>Published professional location</div></div><section><div><h2>About</h2></div><div>Published professional biography with a role and public business description.</div></section><section><h2>Activity</h2><p>Unrelated person in a shared post.</p></section><aside><h2>Private account sidebar</h2></aside></main><div role="complementary">Private messages</div>';
  const result=profileEvidence(html,'https://www.linkedin.com/in/public-professional')!;
  expect(result.name).toBe('Public Professional');expect(result.headline).toBe('Founder and CEO of Example Company');expect(result.about).toContain('Published professional biography');expect(result.records[0]?.kind).toBe('person');expect(result.records[0]?.temporal).toBe('undated');expect(result.findings.every(f=>f.sourceUrl==='https://www.linkedin.com/in/public-professional')).toBe(true);
  expect(JSON.stringify(result)).not.toMatch(/notifications|Signed in account|Private|Unrelated person/);
 });
 it('rejects incomplete profile shells instead of saving a URL as successful research',()=>{
  expect(profileEvidence('<header><h2>0 notifications</h2></header><main>Loading</main>','https://www.linkedin.com/in/example')).toBeUndefined();
  expect(profileEvidence('<main><h2>Example Name</h2><p>Loading</p></main>','https://www.linkedin.com/in/example')).toBeUndefined();
 });
 it('ignores explicitly hidden sensitive controls but blocks visible ones',async()=>{
  const html='<title>Search results</title><main><h1>Search results</h1><p>'+('Published result information. '.repeat(50))+'</p><a href="https://example.com"><h3>Business</h3></a></main>';
  const classifier=new PageStateClassifier();expect((await classifier.classify(html+'<input type="file" hidden>','https://www.google.com/search?q=business')).state).toBe('NORMAL_CONTENT');expect((await classifier.classify(html+'<input type="file">','https://www.google.com/search?q=business')).state).toBe('OTHER_BLOCKED_STATE');
 });
 it('recognizes opaque Google results and saves only validated redirect destinations',()=>{
  const url='https://www.google.com/search?q=example',link='https://www.google.com/goto?url=opaque';const html='<div><a href="/goto?url=opaque"><h3>Example result</h3></a><p>Published search snippet</p></div>';
  expect(hasGoogleResults(html,url)).toBe(true);expect(googleResultRedirects(html,url)).toEqual([link]);expect(parseGoogleResults(html,url)).toEqual([]);const results=parseGoogleResults(html,url,undefined,{[link]:'https://business.example/'});expect(results[0]?.url).toBe('https://business.example/');expect(results[0]?.match).toBe('unresolved');expect(results[0]?.evidence[0]?.sourceUrl).toBe(url);expect(parseGoogleResults(html,url,undefined,{[link]:'https://127.0.0.1/'})).toEqual([]);
 });
});
