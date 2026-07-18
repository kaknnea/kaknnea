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

export async function apiPut<T = any>(path: string, body: unknown): Promise<T> {
  const token = await getToken();
  const res = await fetch(`${BASE}${path}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8_000),
  });
  if (!res.ok) {
    const txt = await res.text().catch(() => '');
    throw new Error(`PUT ${path} → ${res.status}: ${txt}`);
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

export async function ensurePosCatalogSeeded(): Promise<{ id: number; name: string } | null> {
  try {
    const catalog = await apiGet<any[]>('/api/products/pos-catalog');
    if (Array.isArray(catalog) && catalog.length > 0) {
      const first = catalog[0];
      return { id: first.id, name: first.nameEn ?? first.nameKm ?? first.name ?? 'Product' };
    }

    await apiPost('/api/products/seed-samples', {
      businessType: 'MART',
      resetAll: false,
    });

    const seededCatalog = await apiGet<any[]>('/api/products/pos-catalog');
    if (!Array.isArray(seededCatalog) || seededCatalog.length === 0) return null;
    const first = seededCatalog[0];
    return { id: first.id, name: first.nameEn ?? first.nameKm ?? first.name ?? 'Product' };
  } catch {
    return null;
  }
}

export async function getPosCatalogProducts(): Promise<Array<{ id: number; name: string }>> {
  try {
    const catalog = await apiGet<any[]>('/api/products/pos-catalog');
    return (catalog ?? []).map((product) => ({
      id: product.id,
      name: product.nameEn ?? product.nameKm ?? product.name ?? 'Product',
    }));
  } catch {
    return [];
  }
}

export async function createTestCustomer(overrides: Record<string, unknown> = {}): Promise<{ id: number; name: string }> {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const payload = {
    type: 'INDIVIDUAL',
    status: 'ACTIVE',
    nameEn: `E2E Seed Customer ${suffix}`,
    code: `E2E${suffix}`.slice(0, 20),
    phone: `099${String(suffix).slice(-6)}`,
    creditLimit: 0,
    creditHold: false,
    ...overrides,
  };
  const created = await apiPost<any>('/api/customers', payload);
  return { id: created.id, name: created.nameEn ?? created.displayName ?? payload.nameEn };
}

export async function createTestEmployee(overrides: Record<string, unknown> = {}): Promise<{ id: number; name: string }> {
  const suffix = `${Date.now()}${Math.floor(Math.random() * 1000)}`;
  const payload = {
    employeeCode: `E2E-EMP-${String(suffix).slice(-8)}`,
    fullName: `E2E Employee ${suffix}`,
    phone: `088${String(suffix).slice(-6)}`,
    position: 'Cashier',
    department: 'Store',
    hireDate: new Date().toISOString().slice(0, 10),
    baseSalary: 250,
    payType: 'MONTHLY',
    status: 'ACTIVE',
    notes: 'Created by payroll e2e test',
    ...overrides,
  };
  const created = await apiPost<any>('/api/employees', payload);
  return { id: created.id, name: created.fullName ?? payload.fullName };
}

export async function addOpeningBalance(customerId: number, amount: number, note = 'E2E opening balance') {
  return apiPost(`/api/customers/${customerId}/opening-balance`, { amount, note });
}

export async function addCustomerAdjustment(
  customerId: number,
  type: 'CREDIT_NOTE' | 'DEBIT_NOTE',
  amount: number,
  reason = `E2E ${type.toLowerCase()}`
) {
  return apiPost(`/api/customers/${customerId}/adjustments`, {
    type,
    amount,
    reason,
    note: reason,
  });
}
