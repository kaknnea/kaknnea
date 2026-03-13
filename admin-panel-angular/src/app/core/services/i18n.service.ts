import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly storageKey = 'kaknnea_lang';
  private langSignal = signal<'en' | 'km'>('km');
  private dictSignal = signal<Record<string, string>>({});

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
      const resp = await fetch(`/assets/i18n/${lang}.json`);
      const json = await resp.json();
      this.dictSignal.set(json);
    } catch {
      this.dictSignal.set({});
    }
  }

  t(key: string): string {
    return this.dictSignal()[key] || key;
  }
}
