import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly storageKey = 'kaknnea_lang';
  private langSignal = signal<'en' | 'km'>('km');
  private dictSignal = signal<Record<string, string>>({});
  private fallbackDict: Record<string, string> = {};

  lang = this.langSignal.asReadonly();
  dict = this.dictSignal.asReadonly();

  constructor() {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(this.storageKey) : null;
    void this.load(saved === 'en' ? 'en' : 'km');
  }

  async load(lang: 'en' | 'km') {
    this.langSignal.set(lang);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.storageKey, lang);
    }

    try {
      // always keep English as a fallback
      const fallbackResp = await fetch('/assets/i18n/en.json');
      this.fallbackDict = await fallbackResp.json();
    } catch {
      this.fallbackDict = {};
    }

    try {
      const mainResp = await fetch(`/assets/i18n/${lang}.json`);
      const mainJson = await mainResp.json();
      const navResp = await fetch(`/assets/i18n/nav.${lang}.json`);
      const navJson = await navResp.json();
      this.dictSignal.set({ ...this.fallbackDict, ...mainJson, ...navJson });
      // Force signal update to trigger UI refresh
      this.langSignal.set(lang);
    } catch {
      this.dictSignal.set({ ...this.fallbackDict });
      this.langSignal.set(lang);
    }
  }

  private missingLogged = new Set<string>();

  t(key: string): string {
    const dict = this.dictSignal();
    const value = dict[key] || this.fallbackDict[key];
    if (!value && !this.missingLogged.has(key)) {
      this.missingLogged.add(key);
      // eslint-disable-next-line no-console
      console.warn(`Missing translation key: ${key}`);
    }
    return value || key;
  }
}
