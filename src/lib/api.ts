export type ApiError = { code?: string; message?: string };

async function request<T>(path: string, opts: RequestInit & { familyId?: string; userId?: string } = {}): Promise<T> {
  const headers = new Headers(opts.headers || {});
  if (!headers.has('content-type') && opts.body) headers.set('content-type', 'application/json');
  if (opts.familyId) headers.set('x-family-id', opts.familyId);
  if (opts.userId) headers.set('x-user-id', opts.userId);
  const res = await fetch(path, { ...opts, headers });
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
  listMemberships: (familyId: string, userId?: string) => request<{ data: any[] }>(`/v1/families/${familyId}/memberships`, { userId, familyId }),
  addMembership: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/families/${familyId}/memberships`, { method: 'POST', body: JSON.stringify(body), userId, familyId }),
  updateMembership: (familyId: string, membershipId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/families/${familyId}/memberships/${membershipId}`, { method: 'PATCH', body: JSON.stringify(body), userId, familyId }),
  listPatients: (familyId: string, userId?: string) => request<{ data: any[] }>(`/v1/patients?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  createPatient: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/patients`, { method: 'POST', body: JSON.stringify({ ...body, family_id: familyId }), familyId, userId }),
  updatePatient: (familyId: string, patientId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/patients/${patientId}`, { method: 'PUT', body: JSON.stringify(body), familyId, userId }),
  listAccessGrants: (familyId: string, patientId: string, userId?: string) => request<{ data: any[] }>(`/v1/families/${familyId}/patients/${patientId}/access-grants`, { familyId, userId }),
  upsertAccessGrant: (familyId: string, patientId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/families/${familyId}/patients/${patientId}/access-grants`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  revokeAccessGrant: (familyId: string, patientId: string, grantId: string, userId?: string) => request<{ data: any }>(`/v1/families/${familyId}/patients/${patientId}/access-grants/${grantId}/revoke`, { method: 'POST', body: JSON.stringify({}), familyId, userId }),
  listAllergies: (familyId: string, patientId: string, userId?: string) => request<{ data: any[] }>(`/v1/patients/${patientId}/allergies?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  addAllergy: (familyId: string, patientId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/patients/${patientId}/allergies`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  listConditions: (familyId: string, patientId: string, userId?: string) => request<{ data: any[] }>(`/v1/patients/${patientId}/conditions?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  addCondition: (familyId: string, patientId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/patients/${patientId}/conditions`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),

  // M3 taxonomy
  listSpecialities: (params: { active?: string; q?: string } = {}, familyId?: string, userId?: string) => {
    const qs = new URLSearchParams(); if (params.active) qs.set('active', params.active); if (params.q) qs.set('q', params.q);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: any[] }>(`/v1/taxonomy/specialities${suffix}`, { familyId, userId });
  },
  createSpeciality: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/specialities`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateSpeciality: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/specialities/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  deactivateSpeciality: (id: string, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/specialities/${id}/deactivate`, { method: 'POST', body: JSON.stringify({}), familyId, userId }),
  listDocumentCategories: (familyId?: string, userId?: string) => request<{ data: any[] }>(`/v1/taxonomy/document-categories`, { familyId, userId }),
  createDocumentCategory: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/document-categories`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateDocumentCategory: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/document-categories/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  listTags: (familyId?: string, userId?: string) => request<{ data: any[] }>(`/v1/taxonomy/tags`, { familyId, userId }),
  createTag: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/tags`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateTag: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/taxonomy/tags/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),

  // M3 providers
  listProviders: (params: { q?: string; provider_type?: string; speciality_id?: string } = {}, familyId?: string, userId?: string) => {
    const qs = new URLSearchParams(); if (params.q) qs.set('q', params.q); if (params.provider_type) qs.set('provider_type', params.provider_type); if (params.speciality_id) qs.set('speciality_id', params.speciality_id);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: any[] }>(`/v1/providers${suffix}`, { familyId, userId });
  },
  createProvider: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateProvider: (id: string, body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  listFacilities: (familyId?: string, userId?: string) => request<{ data: any[] }>(`/v1/providers/facilities`, { familyId, userId }),
  createFacility: (body: any, familyId?: string, userId?: string) => request<{ data: any }>(`/v1/providers/facilities`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),

  // M3 cases
  listCases: (familyId: string, params: { patient_id?: string; status?: string; speciality_id?: string } = {}, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (params.patient_id) qs.set('patient_id', params.patient_id); if (params.status) qs.set('status', params.status); if (params.speciality_id) qs.set('speciality_id', params.speciality_id);
    return request<{ data: any[] }>(`/v1/cases?${qs.toString()}`, { familyId, userId });
  },
  getCase: (familyId: string, id: string, userId?: string) => request<{ data: any }>(`/v1/cases/${id}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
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
    const res = await fetch(`/v1/documents/upload?familyId=${encodeURIComponent(familyId)}`, { method: 'POST', headers, body: form });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message || `Upload failed (${res.status})`);
    return json as { data: any; meta?: any };
  },
  addDocumentVersion: async (familyId: string, id: string, form: FormData, userId?: string) => {
    const headers = new Headers(); if (familyId) headers.set('x-family-id', familyId); if (userId) headers.set('x-user-id', userId);
    const res = await fetch(`/v1/documents/${id}/versions?familyId=${encodeURIComponent(familyId)}`, { method: 'POST', headers, body: form });
    const json = await res.json().catch(() => null);
    if (!res.ok) throw new Error(json?.error?.message || `Version upload failed (${res.status})`);
    return json as { data: any };
  },
  addDocumentLink: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/documents/${id}/links?familyId=${encodeURIComponent(familyId)}`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  documentDownloadUrl: (familyId: string, id: string, versionId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (versionId) qs.set('version_id', versionId); return `/v1/documents/${id}/download?${qs.toString()}`;
  },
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

  // M10 appointments
  listAppointments: (familyId: string, patientId: string, caseId?: string, userId?: string) => {
    const qs = new URLSearchParams({ familyId }); if (caseId) qs.set('case_id', caseId);
    return request<{ data: any[] }>(`/v1/appointments/patient/${patientId}?${qs.toString()}`, { familyId, userId });
  },
  createAppointment: (familyId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/appointments`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateAppointment: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/appointments/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  cancelAppointment: (familyId: string, id: string, reason?: string, userId?: string) => request<{ data: any }>(`/v1/appointments/${id}/cancel`, { method: 'POST', body: JSON.stringify({ cancellation_reason: reason || null }), familyId, userId }),

  // M10 medication schedules/reminders/adherence
  listMedicationSchedules: (familyId: string, patientId: string, userId?: string) => request<{ data: any[] }>(`/v1/medication-schedules/patient/${patientId}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  createMedicationSchedule: (familyId: string, body: any, userId?: string) => request<{ data: any; meta?: any }>(`/v1/medication-schedules`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),
  updateMedicationSchedule: (familyId: string, id: string, body: any, userId?: string) => request<{ data: any }>(`/v1/medication-schedules/${id}`, { method: 'PATCH', body: JSON.stringify(body), familyId, userId }),
  listMedicationAdherence: (familyId: string, scheduleId: string, userId?: string) => request<{ data: any[] }>(`/v1/medication-schedules/${scheduleId}/adherence?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),
  addMedicationAdherence: (familyId: string, scheduleId: string, body: any, userId?: string) => request<{ data: any }>(`/v1/medication-schedules/${scheduleId}/adherence`, { method: 'POST', body: JSON.stringify(body), familyId, userId }),

  // M10 lab trends
  getLabTrends: (familyId: string, patientId: string, userId?: string) => request<{ data: any[]; meta?: any }>(`/v1/lab-trends/patient/${patientId}?familyId=${encodeURIComponent(familyId)}`, { familyId, userId }),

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
};
