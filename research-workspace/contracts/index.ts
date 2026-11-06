// Starter contracts; providers and persistence are intentionally not implemented.
export type Id = string;
export type Verification = 'unverified' | 'supported' | 'conflicting' | 'rejected';
export type SearchInput =
  | { kind: 'url'; url: string }
  | { kind: 'name'; name: string; locality?: string }
  | { kind: 'category-locality'; category: string; locality: string };
export interface Source {
  id: Id; url: string; provider: string; title?: string; collectedAt: string;
}
export interface Evidence {
  sourceId: Id; observedAt: string; excerpt?: string;
}
export interface Fact {
  id: Id; entityId: Id; field: string; value: unknown;
  evidence: Evidence[]; verification: Verification; confidence?: number;
}
export interface Company {
  id: Id; name: string; aliases: string[]; website?: string; logoUrl?: string;
  category?: string; description?: string; createdAt: string; updatedAt: string;
}
export interface Person { id: Id; name: string; updatedAt: string }
export interface Location {
  id: Id; companyId: Id; label?: string; address: string;
  locality?: string; latitude?: number; longitude?: number;
}
export interface Contact {
  id: Id; entityId: Id; kind: 'email' | 'phone' | 'whatsapp' | 'contact-page';
  value: string; verification: Verification; evidence: Evidence[];
}
export interface ExternalProfile {
  id: Id; entityId: Id; provider: string; url: string;
  matchState: 'candidate' | 'confirmed' | 'rejected'; evidence: Evidence[];
}
export interface Relationship {
  id: Id; fromId: Id; toId: Id;
  type: 'WORKS_AT' | 'HAS_LOCATION' | 'HAS_PROFILE' | 'OFFERS' | 'PART_OF';
  role?: string; status: 'current' | 'historical' | 'uncertain';
  validFrom?: string; validTo?: string; evidence: Evidence[];
}
export type JobStatus = 'queued' | 'running' | 'needs-action' | 'partial' | 'complete' | 'failed' | 'cancelled';
export interface ResearchJob {
  id: Id; input: SearchInput; mode: 'demo' | 'live'; status: JobStatus;
  stage: string; companiesFound: number; sourcesChecked: number;
  companyIds: Id[]; warnings: string[]; createdAt: string; updatedAt: string;
}
export interface CompanyProfile {
  company: Company; facts: Fact[]; people: Person[]; contacts: Contact[];
  locations: Location[]; profiles: ExternalProfile[]; relationships: Relationship[]; sources: Source[];
}
export interface CompanyRepository {
  create(company: Company): Promise<Company>;
  get(id: Id): Promise<Company | null>;
  list(filter: { query?: string; category?: string; locality?: string; cursor?: string; limit: number }): Promise<{ items: Company[]; nextCursor?: string }>;
  update(id: Id, patch: Partial<Omit<Company, 'id' | 'createdAt'>>): Promise<Company>;
  delete(id: Id): Promise<void>;
  getProfile(id: Id): Promise<CompanyProfile | null>;
  saveProfile(profile: CompanyProfile): Promise<void>;
}
export interface ResearchProvider {
  name: string;
  availability(): Promise<{ configured: boolean; reason?: string }>;
  discover(input: SearchInput, signal?: AbortSignal): Promise<{ candidates: Company[]; sources: Source[] }>;
  enrich(company: Company, signal?: AbortSignal): Promise<{ facts: Fact[]; sources: Source[]; warnings: string[] }>;
}
export interface ChatQuestion { text: string; companyId?: Id }
export interface GroundedAnswer {
  text: string; citations: { sourceId: Id; factIds: Id[] }[];
  status: 'answered' | 'insufficient-evidence' | 'not-configured';
  mode: 'demo' | 'live'; generatedAt: string;
}
export interface AnswerService { answer(question: ChatQuestion): Promise<GroundedAnswer> }
