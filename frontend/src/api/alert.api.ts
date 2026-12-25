// frontend/src/api/alert.api.ts
import type { ApiResponse, CreateGunplaAlertInput, GunplaAlert } from '../types';
import { ApiError, apiGet } from './client';
import { getApiBase } from './serverConfig';

function apiUrl(path: string): string {
  return `${getApiBase()}${path}`;
}

async function adminRequest<T>(
  path: string,
  token: string,
  init: RequestInit = {},
): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set('X-Admin-Token', token.trim());
  if (init.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(apiUrl(path), { ...init, headers });
  const body = (await res.json()) as ApiResponse<T>;
  if (!res.ok) throw new ApiError(res.status, body.message);
  return body.data;
}

export function fetchLatestAlert(): Promise<GunplaAlert | null> {
  return apiGet<GunplaAlert | null>('/api/alerts/latest');
}

export function fetchAlerts(token: string, limit = 20): Promise<GunplaAlert[]> {
  return adminRequest<GunplaAlert[]>(`/api/alerts?limit=${limit}`, token);
}

export function createAlert(
  input: CreateGunplaAlertInput,
  token: string,
): Promise<GunplaAlert> {
  return adminRequest<GunplaAlert>('/api/alerts', token, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function deleteAlert(
  id: number,
  token: string,
): Promise<{ id: number; deleted: boolean }> {
  return adminRequest<{ id: number; deleted: boolean }>(`/api/alerts/${id}`, token, {
    method: 'DELETE',
  });
}
