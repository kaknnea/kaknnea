import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private langSignal = signal<'en' | 'km'>('km');
  private dictSignal = signal<Record<string, string>>({});

  lang = this.langSignal.asReadonly();
  dict = this.dictSignal.asReadonly();

  async load(lang: 'en' | 'km') {
    this.langSignal.set(lang);
    const resp = await fetch(`/assets/i18n/${lang}.json`);
    const json = await resp.json();
    this.dictSignal.set(json);
  }

  t(key: string): string {
    return this.dictSignal()[key] || key;
  }
}
