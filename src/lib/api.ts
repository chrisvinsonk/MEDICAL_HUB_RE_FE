import { DEV_AUTH_USER_ID, isDevAuthDisabled } from '@/lib/devAuth'

export type ApiError = { code?: string; message?: string };

export type AiProvenance = {
  document_version_id: string;
  page: number;
  span_start: number;
  span_end: number;
  confidence: number;
  pipeline_version: string;
};

export type AiExtractedField = {
  field_name: string;
  raw_value: string;
  normalized_value?: string | null;
  unit?: string | null;
  reference_range?: string | null;
  observed_date?: string | null;
  confidence: number;
  provenance: AiProvenance;
};

export type AiExtractionProposal = {
  proposal_id: string;
  document_version_id: string;
  fields: AiExtractedField[];
  needs_review: boolean;
  created_at: string;
};

export type AiReviewQueueItem = {
  proposal_id: string;
  document_version_id: string;
  kind: 'classification' | 'extraction';
  document_type?: string | null;
  confidence: number;
  reason: string;
  created_at: string;
};

export type AiReviewResult = {
  proposal_id: string;
  decision: 'approve' | 'edit' | 'reject';
  recorded: boolean;
  clinical_record_id?: string | null;
  failure_code?: string | null;
};

export type AiCitation = {
  document_version_id: string;
  page: number;
  span_start: number;
  span_end: number;
  quote: string;
};

export type AiEvidenceResult = AiCitation & {
  chunk_id: string;
  score?: number;
  document_id?: string | null;
  case_id?: string | null;
  reranked?: boolean;
};

export type AiJob = {
  job_id: string;
  document_version_id: string;
  job_type: 'ocr' | 'classify' | 'extract' | 'embed' | 'reindex';
  status: 'queued' | 'running' | 'succeeded' | 'failed' | 'dead_letter' | 'cancelled';
  attempts: number;
  created_at: string;
  updated_at: string;
  failure_code?: string | null;
  next_run_at?: string | null;
  cancel_requested?: boolean;
};

export type AiClassificationProposal = {
  proposal_id: string;
  document_version_id: string;
  document_type: string;
  confidence: number;
  rationale: string;
  needs_review: boolean;
  provenance: AiProvenance;
  created_at: string;
};

export type AiAssistantMessage = {
  thread_id: string;
  answer: string;
  citations: AiCitation[];
  abstained: boolean;
  conflicts: string[];
  case_id?: string | null;
  disclaimer: string;
  escalation: boolean;
};

const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
const DOCS_BASE = (import.meta.env.VITE_DOCUMENTS_BASE_URL || API_BASE || '').replace(/\/$/, '');
const AI_BASE = (import.meta.env.VITE_AI_BASE_URL || API_BASE || '').replace(/\/$/, '');

let tokenGetter: null | (() => Promise<string | null>) = null;
export function setTokenGetter(getter: null | (() => Promise<string | null>)) {
  tokenGetter = getter;
}

function apiUrl(path: string) {
  if (/^https?:\/\//i.test(path)) return path;
  if (path.startsWith('/v1/ai')) return `${AI_BASE}${path}`;
  if (path.startsWith('/v1/documents')) return `${DOCS_BASE}${path}`;
  return `${API_BASE}${path}`;
}

async function request<T>(path: string, opts: RequestInit & { familyId?: string; userId?: string } = {}): Promise<T> {
  const headers = new Headers(opts.headers || {});
  if (!headers.has('content-type') && opts.body) headers.set('content-type', 'application/json');
  if (opts.familyId) headers.set('x-family-id', opts.familyId);
  // Prefer Clerk token for identity; keep x-user-id only if explicitly provided and no token flow override needed.
  // Dev-auth mode has no signed-in user; the AI service still requires a UUID scope header.
  const scopeUserId = path.startsWith('/v1/ai') && !opts.userId && isDevAuthDisabled() ? DEV_AUTH_USER_ID : opts.userId;
  if (scopeUserId) headers.set('x-user-id', scopeUserId);
  if (tokenGetter) {
    try {
      const token = await tokenGetter();
      if (token) headers.set('authorization', `Bearer ${token}`);
    } catch {
      // ignore token fetch errors; request may still work in dev modes
    }
  }
  const res = await fetch(apiUrl(path), { cache: 'no-store', ...opts, headers });
  const text = await res.text();
  const json = text ? JSON.parse(text) : null;
  if (!res.ok) {
    const msg = json?.error?.message || json?.message || `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return json as T;
}

export const api = {
  listFamilies: (userId?: string) => request<{ data: any[] }>('/v1/families', { userId }),
  createFamily: (name: string, userId?: string) => request<{ data: any }>('/v1/families', { method: 'POST', body: JSON.stringify({ name }), userId }),
  updateFamily: (id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/families/${id}`, { method: 'PATCH', body: JSON.stringify(body), userId }),
  deleteFamily: (id: string, userId?: string) => request<{ data: any }>(`/v1/families/${id}`, { method: 'DELETE', userId }),
  listMemberships: (familyId: string, userId?: string) => request<{ data: any[] }>(`/v1/families/${familyId}/memberships`, { userId, familyId }),
  addMembership: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/families/${familyId}/memberships`, { method: 'POST', body: JSON.stringify(body), userId, familyId }),
  updateMembership: (familyId: string, membershipId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/families/${familyId}/memberships/${membershipId}`, { method: 'PATCH', body: JSON.stringify(body), userId, familyId }),
  listPatients: (familyId: string, userId?: string) => request<{ data: any[] }>(`/v1/patients?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  createPatient: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/patients`, { method: 'POST', body: JSON.stringify({ ...body, family_id: familyId }), familyId, userId }),
  updatePatient: (familyId: string, patientId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/patients/${patientId}`, { method: 'PUT', body: JSON.stringify(body), familyId, userId }),
  deletePatient: (familyId: string, patientId: string, userId?: string) => request<{ data: any }>(`/v1/patients/${patientId}?familyId=${encodeURIComponent(familyId)}`, { method: 'DELETE', familyId, userId }),

  // M3 taxonomy
  listSpecialities: (params: { active?: string; q?: string } = {}, familyId?: string, userId?: string) => {
    const qs = new URLSearchParams(); if (params.active) qs.set('active', params.active); if (params.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: any[] }>(`/v1/taxonomy/specialities${suffix}`, { familyId, userId });
  },
  createSpeciality: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/specialities`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateSpeciality: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/specialities/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  deactivateSpeciality: (id: string, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/specialities/${id}/deactivate`, { method: 'POST', body: JSON.stringify({}), familyId, userId }),
  deleteSpeciality: (id: string, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/specialities/${id}`, { method: 'DELETE', familyId, userId }),
  listDocumentCategories: (familyId?: string, userId?: string) => request<{ data: any[] }>(`/v1/taxonomy/document-categories`, { familyId, userId }),
  createDocumentCategory: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/document-categories`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateDocumentCategory: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/document-categories/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  deleteDocumentCategory: (id: string, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/document-categories/${id}`, { method: 'DELETE', familyId, userId }),

  // M3 providers
  listProviders: (params: { q?: string; provider_type?: string; speciality_id?: string } = {}, familyId?: string, userId?: string) => {
    const qs = new URLSearchParams(); if (params.q) qs.set('q', params.q); if (params.provider_type) qs.set('provider_type', params.provider_type); if (params.speciality_id) qs.set('speciality_id', params.speciality_id);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: any[] }>(`/v1/providers${suffix}`, { familyId, userId });
  },
  createProvider: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateProvider: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  deleteProvider: (id: string, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers/${id}`, { method: 'DELETE', familyId, userId }),
  listFacilities: (familyId?: string, userId?: string) => request<{ data: any[] }>(`/v1/providers/facilities`, { familyId, userId }),
  createFacility: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers/facilities`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateFacility: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers/facilities/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  deleteFacility: (id: string, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers/facilities/${id}`, { method: 'DELETE', familyId, userId }),

  // M3 cases
  listCases: (familyId: string, params: { patient_id?: string; status?: string; speciality_id?: string } = {}, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (params.patient_id) qs.set('patient_id', params.patient_id); if (params.status) qs.set('status', params.status); if (params.speciality_id) qs.set('speciality_id', params.speciality_id);
    return request<{ data: any[] }>(`/v1/cases?${qs.toString()}`, { familyId, userId });
  },
  getCase: (familyId: string, id: string, userId?: string) => request<{ data: any }>(`/v1/cases/${id}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  getCaseTimeline: (familyId: string, id: string, userId?: string) => request<{ data: any[]; meta?: any }>(`/v1/cases/${id}/timeline?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  createCase: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/cases`, { method: 'POST', body: JSON.stringify({ ...body, family_id: familyId }), familyId, userId }),
  updateCase: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/cases/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  closeCase: (familyId: string, id: string, userId?: string) => request<{ data: any }>(`/v1/cases/${id}/close`, { method: 'POST', body: JSON.stringify({}), familyId, userId }),
  reopenCase: (familyId: string, id: string, status: string = 'active', userId?: string) => request<{ data: any }>(`/v1/cases/${id}/reopen`, { method: 'POST', body: JSON.stringify({ status }), familyId, userId }),
  linkCaseSpeciality: (familyId: string, caseId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/cases/${caseId}/specialities`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  unlinkCaseSpeciality: (familyId: string, caseId: string, specialityId: string, userId?: string) => request<{ data: any }>(`/v1/cases/${caseId}/specialities/${specialityId}?familyId=${encodeURIComponent(familyId)}`, { method: 'DELETE', familyId, userId }),
  linkCaseProvider: (familyId: string, caseId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/cases/${caseId}/providers`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  unlinkCaseProvider: (familyId: string, caseId: string, linkId: string, userId?: string) => request<{ data: any }>(`/v1/cases/${caseId}/providers/${linkId}?familyId=${encodeURIComponent(familyId)}`, { method: 'DELETE', familyId, userId }),

  // M4 encounters
  listEncounters: (familyId: string, patientId: string, caseId?: string, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (caseId) qs.set('case_id', caseId);
    return request<{ data: any[] }>(`/v1/encounters/patient/${patientId}?${qs.toString()}`, { familyId, userId });
  },
  getEncounter: (familyId: string, id: string, userId?: string) => request<{ data: any }>(`/v1/encounters/${id}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  createEncounter: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/encounters`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateEncounter: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/encounters/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  cancelEncounter: (familyId: string, id: string, userId?: string) => request<{ data: any }>(`/v1/encounters/${id}/cancel`, { method: 'POST', body: JSON.stringify({}), familyId, userId }),

  // M4 clinical records
  listClinicalRecords: (familyId: string, type: string, patientId: string, params: { case_id?: string; encounter_id?: string } = {}, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (params.case_id) qs.set('case_id', params.case_id); if (params.encounter_id) qs.set('encounter_id', params.encounter_id);
    return request<{ data: any[] }>(`/v1/clinical-records/${type}/patient/${patientId}?${qs.toString()}`, { familyId, userId });
  },
  createClinicalRecord: (familyId: string, type: string, body: any, userId?: string) => request<{ data: any }>(`/v1/clinical-records/${type}`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateClinicalRecord: (familyId: string, type: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/clinical-records/${type}/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  verifyClinicalRecord: (familyId: string, type: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/clinical-records/${type}/${id}/verify`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  listClinicalHistory: (familyId: string, patientId: string, params: { resource_type?: string; resource_id?: string } = {}, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (params.resource_type) qs.set('resource_type', params.resource_type); if (params.resource_id) qs.set('resource_id', params.resource_id);
    return request<{ data: any[] }>(`/v1/clinical-records/patient/${patientId}/history?${qs.toString()}`, { familyId, userId });
  },

  // M5 documents (document service)
  listDocuments: (familyId: string, params: { patient_id?: string; unassigned?: boolean } = {}, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (params.patient_id) qs.set('patient_id', params.patient_id); if (params.unassigned) qs.set('unassigned', 'true');
    return request<{ data: any[] }>(`/v1/documents?${qs.toString()}`, { familyId, userId });
  },
  getDocument: (familyId: string, id: string, userId?: string) => request<{ data: any }>(`/v1/documents/${id}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  updateDocument: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/documents/${id}?familyId=${encodeURIComponent(familyId)}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  uploadDocument: async (familyId: string, form: FormData, userId?: string) => {
    const headers = new Headers(); if (familyId) headers.set('x-family-id', familyId); if (userId) headers.set('x-user-id', userId);
    if (tokenGetter) { try { const token = await tokenGetter(); if (token) headers.set('authorization', `Bearer ${token}`) } catch {} }
    const res = await fetch(apiUrl(`/v1/documents/upload?familyId=${encodeURIComponent(familyId)}`), { method: 'POST', headers, body: form, cache: 'no-store' });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message || `Upload failed (${res.status})`);
    return json as { data: any; meta?: any };
  },
  addDocumentVersion: async (familyId: string, id: string, form: FormData, userId?: string) => {
    const headers = new Headers(); if (familyId) headers.set('x-family-id', familyId); if (userId) headers.set('x-user-id', userId);
    if (tokenGetter) { try { const token = await tokenGetter(); if (token) headers.set('authorization', `Bearer ${token}`) } catch {} }
    const res = await fetch(apiUrl(`/v1/documents/${id}/versions?familyId=${encodeURIComponent(familyId)}`), { method: 'POST', headers, body: form, cache: 'no-store' });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message || `Version upload failed (${res.status})`);
    return json as { data: any };
  },
  addDocumentLink: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/documents/${id}/links?familyId=${encodeURIComponent(familyId)}`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  deleteDocument: (familyId: string, id: string, userId?: string) => request<{ data: any }>(`/v1/documents/${id}?familyId=${encodeURIComponent(familyId)}`, { method: 'DELETE', familyId, userId }),
  documentDownloadUrl: (familyId: string, id: string, versionId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (versionId) qs.set('version_id', versionId); return apiUrl(`/v1/documents/${id}/download?${qs.toString()}`);
  },
  documentPreviewUrl: (familyId: string, id: string, versionId?: string) => {
    const qs = new URLSearchParams({ familyId, inline: '1' }); if (versionId) qs.set('version_id', versionId); return apiUrl(`/v1/documents/${id}/download?${qs.toString()}`);
  },
  // M8/M9 AI service (all calls carry the server-side scope header pair)
  getAiReviewQueue: (familyId: string, userId?: string) => request<AiReviewQueueItem[]>('/v1/ai/review-queue', { familyId, userId }),
  getAiOcr: (familyId: string, documentVersionId: string, userId?: string) =>
    request<{ pages: Array<{ page_number: number; text: string }> }>(`/v1/ai/documents/${documentVersionId}/ocr`, { familyId, userId }),
  getAiExtractionProposal: (familyId: string, documentVersionId: string, userId?: string) =>
    request<AiExtractionProposal>(`/v1/ai/documents/${documentVersionId}/extraction-proposals`, { familyId, userId }),
  getAiExtractionReviews: (familyId: string, documentVersionId: string, proposalId: string, userId?: string) =>
    request<Array<{ decision: string; reason?: string | null; created_at: string }>>(
      `/v1/ai/documents/${documentVersionId}/extraction-proposals/${proposalId}/reviews`, { familyId, userId }
    ),
  createAiJob: (familyId: string, body: { job_type: AiJob['job_type']; document_version_id: string; idempotency_key: string; case_id?: string }, userId?: string) =>
    request<{ job_id: string; status: string }>('/v1/ai/jobs', { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  listAiJobs: (familyId: string, documentVersionId: string, userId?: string) =>
    request<AiJob[]>(`/v1/ai/documents/${documentVersionId}/jobs`, { familyId, userId }),
  retryAiJob: (familyId: string, jobId: string, userId?: string) =>
    request<{ job_id: string; status: string }>(`/v1/ai/jobs/${jobId}/retry`, { method: 'POST', familyId, userId }),
  cancelAiJob: (familyId: string, jobId: string, userId?: string) =>
    request<{ job_id: string; status: string }>(`/v1/ai/jobs/${jobId}/cancel`, { method: 'POST', familyId, userId }),
  getAiClassificationProposal: (familyId: string, documentVersionId: string, userId?: string) =>
    request<AiClassificationProposal>(`/v1/ai/documents/${documentVersionId}/classification-proposals`, { familyId, userId }),
  reviewAiProposal: (
    familyId: string,
    documentVersionId: string,
    proposalId: string,
    body: {
      decision: 'approve' | 'edit' | 'reject';
      edited_fields?: Record<string, string>;
      reason?: string | null;
      patient_id?: string;
      case_id?: string;
      document_id?: string;
      target_type?: string;
      selected_fields?: string[];
    },
    userId?: string
  ) => request<AiReviewResult>(
    `/v1/ai/documents/${documentVersionId}/extraction-proposals/${proposalId}/review`,
    { method: 'POST', body: JSON.stringify(body), familyId, userId }
  ),
  searchAiEvidence: (familyId: string, body: { query: string; patient_id: string; case_id?: string; top_k?: number }, userId?: string) =>
    request<{ results: AiEvidenceResult[]; retrieval_version: string; filters: Record<string, string>; reranker_version?: string }>(
      '/v1/ai/retrieval/search', { method: 'POST', body: JSON.stringify(body), familyId, userId }
    ),
  sendAiMessage: (familyId: string, patientId: string, body: { text: string; thread_id?: string; case_id?: string }, userId?: string) =>
    request<AiAssistantMessage>(`/v1/ai/patients/${patientId}/assistant/messages`, {
      method: 'POST', body: JSON.stringify(body), familyId, userId
    }),
  getAiThread: (familyId: string, patientId: string, threadId: string, userId?: string) =>
    request<AiAssistantMessage>(`/v1/ai/patients/${patientId}/assistant/threads/${threadId}`, { familyId, userId }),

  // M6 timeline/search
  getPatientTimeline: (familyId: string, patientId: string, params: { limit?: number; offset?: number; case_id?: string } = {}, userId?: string) => {
    const qs = new URLSearchParams({ familyId });
    if (params.limit) qs.set('limit', String(params.limit));
    if (params.offset) qs.set('offset', String(params.offset));
    if (params.case_id) qs.set('case_id', params.case_id);
    return request<{ data: any[]; meta?: any }>(`/v1/patients/${patientId}/timeline?${qs.toString()}`, { familyId, userId });
  },
  search: (familyId: string, q: string, limit = 20, userId?: string) => {
    const qs = new URLSearchParams({ familyId, q, limit: String(limit) });
    return request<{ data: any[]; meta?: any }>(`/v1/search?${qs.toString()}`, { familyId, userId });
  },

  // M10 medication schedules/reminders/adherence
  listMedicationSchedules: (familyId: string, patientId: string, userId?: string) => request<{ data: any[] }>(`/v1/medication-schedules/patient/${patientId}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  createMedicationSchedule: (familyId: string, body: any, userId?: string) => request<{ data: any; meta?: any }>(`/v1/medication-schedules`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateMedicationSchedule: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/medication-schedules/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  listMedicationAdherence: (familyId: string, scheduleId: string, userId?: string) => request<{ data: any[] }>(`/v1/medication-schedules/${scheduleId}/adherence?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  addMedicationAdherence: (familyId: string, scheduleId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/medication-schedules/${scheduleId}/adherence`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),

  // M10 insurance
  listInsurancePolicies: (familyId: string, patientId: string, userId?: string) => request<{ data: any[]; meta?: any }>(`/v1/insurance/policies/patient/${patientId}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  createInsurancePolicy: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/insurance/policies`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateInsurancePolicy: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/insurance/policies/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  listInsuranceClaims: (familyId: string, patientId: string, caseId?: string, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (caseId) qs.set('case_id', caseId);
    return request<{ data: any[]; meta?: any }>(`/v1/insurance/claims/patient/${patientId}?${qs.toString()}`, { familyId, userId });
  },
  createInsuranceClaim: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/insurance/claims`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateInsuranceClaim: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/insurance/claims/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  linkInsuranceClaimDocument: (familyId: string, claimId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/insurance/claims/${claimId}/documents`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),

  // M10 FHIR evaluation/export
  getFhirEvaluation: (familyId: string, userId?: string) => request<{ data: any }>(`/v1/fhir/evaluation?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  exportFhirPatient: (familyId: string, patientId: string, userId?: string) => request<{ bundle: any; meta: any }>(`/v1/fhir/export/patient/${patientId}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),

  // IAM / RBAC
  getMe: () => request<{ data: any }>('/v1/me'),
};
