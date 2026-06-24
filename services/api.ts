/**
 * Live Numen backend client for the mobile app.
 *
 * Talks to the same endpoints as the web app:
 *   POST /login                      → auth
 *   GET  /mainDashboard              → catalog + infra + prices (DashboardModel)
 *   GET  /renderApplicationSessions  → live instances (status buckets)
 *   GET  /getBudget                  → budget summary
 * Auth is sent both as `Authorization: Bearer <token>` (preferred) and as the
 * legacy `username`/`token` query params that these endpoints still read.
 */
import { getCachedUser, NumenUser, saveSession } from './session';

export const BASE_URL = 'https://numen.clovertex.net';

function authHeaders(token?: string): Record<string, string> {
  const t = token ?? getCachedUser()?.token;
  return t ? { Authorization: `Bearer ${t}` } : {};
}

function qs(params: Record<string, string | undefined>): string {
  const parts = Object.entries(params)
    .filter(([, v]) => v != null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`);
  return parts.length ? `?${parts.join('&')}` : '';
}

async function getJson<T = any>(path: string, params: Record<string, string | undefined> = {}): Promise<T> {
  const user = getCachedUser();
  const url = `${BASE_URL}${path}${qs({ username: user?.email, token: '', ...params })}`;
  const res = await fetch(url, { headers: { ...authHeaders() } });
  if (!res.ok) throw new Error(`${path} failed: ${res.status}`);
  return (await res.json()) as T;
}

// ── Auth ──────────────────────────────────────────────────────────────────────
export async function login(userId: string, password: string): Promise<NumenUser> {
  const res = await fetch(`${BASE_URL}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ userId, password }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Login failed.');
  const user: NumenUser = {
    name: data.displayName,
    email: data.email,
    token: data.token,
    role: data.role,
    userId: data.userId,
  };
  await saveSession(user);
  return user;
}

// ── Dashboard (catalog + infra + prices) ───────────────────────────────────────
export async function getDashboard(): Promise<any> {
  return getJson('/mainDashboard');
}

// ── Instances ──────────────────────────────────────────────────────────────────
export type InstanceBuckets = {
  Provisioning: any[];
  Inprogress: any[];
  Running: any[];
  Stopped: any[];
  Terminated: any[];
  FailedStacks: any[];
};

export async function getDisplayResources(): Promise<any> {
  return getJson('/renderApplicationSessions');
}

/** Normalize the raw response into the six status buckets (matches web). */
export function toBuckets(raw: any): InstanceBuckets {
  const g = raw?.data || raw || {};
  return {
    Provisioning: g.Provisioning || [],
    Inprogress: g.Inprogress || [],
    Running: g.Running || [],
    Stopped: g.Stopped || [],
    Terminated: g.Terminated || [],
    FailedStacks: g.FailedStacks || g.Failed || [],
  };
}

/** Derive a UI status from which bucket an instance lives in (+ idleFrom). */
export type DerivedStatus = 'running' | 'idle' | 'stopped' | 'launching' | 'terminated' | 'failed';

export function flattenInstances(buckets: InstanceBuckets): (any & { derivedStatus: DerivedStatus })[] {
  const tag = (arr: any[], status: DerivedStatus) =>
    (arr || []).map((it) => ({
      ...it,
      derivedStatus: status === 'running' && it.idleFrom ? 'idle' : status,
    }));
  return [
    ...tag(buckets.Inprogress, 'launching'),
    ...tag(buckets.Provisioning, 'launching'),
    ...tag(buckets.Running, 'running'),
    ...tag(buckets.Stopped, 'stopped'),
    ...tag(buckets.FailedStacks, 'failed'),
    ...tag(buckets.Terminated, 'terminated'),
  ];
}

// ── Budget ──────────────────────────────────────────────────────────────────────
export async function getBudget(): Promise<any> {
  try {
    return await getJson('/getBudget');
  } catch {
    return null;
  }
}
