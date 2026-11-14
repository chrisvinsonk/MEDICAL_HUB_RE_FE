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
};
