/**
 * Lightweight REST helper for seeding / cleaning up test data via
 * the Spring Boot backend directly (bypasses the Angular app).
 *
 * Credentials are the same as the UI test user.
 */

const BASE = 'http://localhost:8081';
const CREDS = { email: 'owner@kaknnea.local', password: 'Password123!', terminalId: 'POS-1' };

let _token: string | null = null;

async function getToken(): Promise<string> {
  if (_token) return _token;
  const res = await fetch(`${BASE}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(CREDS),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`Login failed: ${res.status}`);
  const data = await res.json();
  _token = data.token ?? data.accessToken ?? data.access_token;
  if (!_token) throw new Error('No token in auth response');
  return _token;
}

export async function apiGet<T = any>(path: string): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE}${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return res.json();
}

export async function apiPost<T = any>(path: string, body: unknown): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`POST ${path} → ${res.status}: ${txt}`);
  }
  return res.json();
}

export async function apiDelete(path: string): Promise<void> {
  const token = await getToken();
  const res = await fetch(`${BASE}${path}`, {
    method: 'DELETE',
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok && res.status !== 404) throw new Error(`DELETE ${path} → ${res.status}`);
}

/** Returns the first customer, or null if none exist. */
export async function getFirstCustomer(): Promise<{ id: number; name: string } | null> {
  try {
    const data = await apiGet<any>('/api/customers?page=0&size=1');
    const list: any[] = data.content ?? data.data ?? data ?? [];
    if (!list.length) return null;
    const c = list[0];
    return { id: c.id, name: c.name ?? c.fullName ?? c.customerName ?? 'Customer' };
  } catch {
    return null;
  }
}

/** Returns the first product, or null if none exist. */
export async function getFirstProduct(): Promise<{ id: number; name: string } | null> {
  try {
    const data = await apiGet<any>('/api/products?page=0&size=1&active=true');
    const list: any[] = data.content ?? data.data ?? data ?? [];
    if (!list.length) return null;
    const p = list[0];
    return { id: p.id, name: p.nameEn ?? p.name ?? 'Product' };
  } catch {
    return null;
  }
}
