import { describe,it,expect } from 'vitest';
import { parseGoogleResults,mergeCandidates,searchQueries,isGoogleSearchUrl,hasGoogleResults } from '../adapters/scraper/discovery.js';
describe('search leads and identity',()=>{
 it('keeps ambiguous names unresolved and preserves exact social profile paths',()=>{
  const html='<div><a href="https://company.example/about"><h3>Example Co</h3></a></div><div><a href="https://other.example"><h3>Example Co in another country</h3></a></div><div><a href="/url?q=https%3A%2F%2Fwww.linkedin.com%2Fcompany%2Fexample-co"><h3>Example Co LinkedIn</h3></a></div>';
  const results=parseGoogleResults(html,'https://www.google.com/search?q=Example','https://company.example');expect(results[0]?.match).toBe('same-domain');expect(results[1]?.match).toBe('unresolved');expect(results[2]?.url).toBe('https://www.linkedin.com/company/example-co');expect(results[2]?.match).toBe('unresolved');expect(mergeCandidates(results,results)).toHaveLength(3);
 });
 it('rejects private/literal result destinations and includes disambiguating search context',()=>{
  expect(parseGoogleResults('<a href="https://127.0.0.1"><h3>Trap</h3></a>','https://www.google.com/search')).toEqual([]);expect(searchQueries('Example','company.example','Hyderabad')[0]).toContain('Example company.example Hyderabad');
 });
 it('recognizes regional Google results while rejecting lookalikes, wrong queries and empty normal shells',()=>{
  expect(isGoogleSearchUrl('https://www.google.co.in/search?q=Acme+services','Acme services')).toBe(true);
  expect(isGoogleSearchUrl('https://www.google.com.au/search?q=Acme','Acme')).toBe(true);
  for(const url of ['https://www.google.com.evil.example/search?q=Acme','https://googleusercontent.com/search?q=Acme','https://www.google.com/sorry?q=Acme','https://www.google.com/search?q=Other'])expect(isGoogleSearchUrl(url,'Acme')).toBe(false);
  expect(hasGoogleResults('<body>Loading</body>','https://www.google.com/search?q=Acme')).toBe(false);
  expect(hasGoogleResults('<body>Your search did not match any documents</body>','https://www.google.com/search?q=Acme')).toBe(true);
 });

});
