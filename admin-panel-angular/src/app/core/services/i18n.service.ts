import { Injectable, signal } from '@angular/core';
import en from '../../../assets/i18n/en.json';
import navEn from '../../../assets/i18n/nav.en.json';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly storageKey = 'kaknnea_lang';
  private langSignal = signal<'en' | 'km'>('km');
  private dictSignal = signal<Record<string, string>>({});
  private fallbackDict: Record<string, string> = {
    ...(en as Record<string, string>),
    ...(navEn as Record<string, string>)
  };
  private loadingSignal = signal(false);
  private languagePromises: Partial<Record<'en' | 'km', Promise<Record<string, string>>>> = {};

  lang = this.langSignal.asReadonly();
  dict = this.dictSignal.asReadonly();
  loading = this.loadingSignal.asReadonly();

  constructor() {
    this.dictSignal.set(this.fallbackDict);
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(this.storageKey) : null;
    void this.load(saved === 'en' ? 'en' : 'km');
  }

  async load(lang: 'en' | 'km') {
    this.langSignal.set(lang);
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(this.storageKey, lang);
    }

    this.loadingSignal.set(true);
    try {
      // English is kept synchronously as fallback. Khmer is lazy-loaded because it is the heavy payload.
      const mainDict = await this.loadLanguageDict(lang);

      this.dictSignal.set({ ...this.fallbackDict, ...mainDict });
      // Force signal update to trigger UI refresh after async dictionary load.
      this.langSignal.set(lang);
    } finally {
      this.loadingSignal.set(false);
    }
  }

  englishFallback(): Record<string, string> {
    return this.fallbackDict;
  }

  private missingLogged = new Set<string>();

  t(key: string): string {
    const dict = this.dictSignal();
    const value = dict[key] || this.fallbackDict[key];
    if (!value && !this.loadingSignal() && !this.missingLogged.has(key)) {
      this.missingLogged.add(key);
      // eslint-disable-next-line no-console
      console.warn(`Missing translation key: ${key}`);
    }
    return value || key;
  }

  private loadLanguageDict(lang: 'en' | 'km'): Promise<Record<string, string>> {
    const existing = this.languagePromises[lang];
    if (existing) {
      return existing;
    }

    const promise = lang === 'km'
      ? Promise.all([
        import('../../../assets/i18n/km.json'),
        import('../../../assets/i18n/nav.km.json')
      ]).then(([km, navKm]) => ({
        ...(km.default as Record<string, string>),
        ...(navKm.default as Record<string, string>)
      }))
      : Promise.resolve(this.fallbackDict);

    this.languagePromises[lang] = promise;
    return promise;
  }
}
