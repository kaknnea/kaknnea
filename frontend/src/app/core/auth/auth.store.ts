import { signal } from '@angular/core';

export interface AuthState {
  token: string | null;
  user: { id: number; email: string; fullName: string; roles: string[]; permissions?: string[] } | null;
}

const initial: AuthState = { token: null, user: null };
const authSignal = signal<AuthState>(initial);

export function setAuth(state: AuthState) {
  authSignal.set(state);
  localStorage.setItem('kaknnea_auth', JSON.stringify(state));
}

export function clearAuth() {
  authSignal.set(initial);
  localStorage.removeItem('kaknnea_auth');
}

export function loadAuth() {
  const raw = localStorage.getItem('kaknnea_auth');
  if (raw) {
    authSignal.set(JSON.parse(raw));
  }
}

export { authSignal };
