import { Injectable, signal } from '@angular/core';
import en from '../../../assets/i18n/en.json';
import km from '../../../assets/i18n/km.json';
import navEn from '../../../assets/i18n/nav.en.json';
import navKm from '../../../assets/i18n/nav.km.json';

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

    // Always load English as fallback
    this.fallbackDict = { ...en, ...navEn } as Record<string, string>;

    const mainDict = lang === 'km' ? { ...km, ...navKm } : { ...en, ...navEn };

    this.dictSignal.set({ ...this.fallbackDict, ...mainDict });
    // Force signal update to trigger UI refresh
    this.langSignal.set(lang);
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
