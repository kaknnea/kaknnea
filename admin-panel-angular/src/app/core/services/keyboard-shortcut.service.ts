import { Injectable } from '@angular/core';
import { Router } from '@angular/router';

@Injectable({ providedIn: 'root' })
export class KeyboardShortcutService {
  private shortcuts = new Map<string, () => void>();
  private isEnabled = true;

  constructor(private router: Router) {
    this.registerDefaultShortcuts();
    this.listenToKeyboard();
  }

  register(key: string, callback: () => void) {
    this.shortcuts.set(key.toLowerCase(), callback);
  }

  unregister(key: string) {
    this.shortcuts.delete(key.toLowerCase());
  }

  setEnabled(enabled: boolean) {
    this.isEnabled = enabled;
  }

  private registerDefaultShortcuts() {
    this.register('alt+1', () => this.router.navigate(['/pos']));
    this.register('alt+2', () => this.router.navigate(['/pos/cart']));
    this.register('alt+3', () => this.router.navigate(['/pos/bills']));
    this.register('alt+4', () => this.router.navigate(['/pos/transactions']));
    this.register('alt+5', () => this.router.navigate(['/pos/cashdrawer']));

    // f1-f3 reserved for order modes, rest of F-keys as before
    this.register('f1', () => this.triggerAction('mode-dinein'));
    this.register('f2', () => this.triggerAction('mode-takeaway'));
    this.register('f3', () => this.triggerAction('mode-delivery'));
    this.register('f4', () => this.triggerAction('hold-sale'));
    this.register('f5', () => this.triggerAction('pay-now'));
    this.register('f8', () => this.triggerAction('open-payment'));
    this.register('f9', () => this.triggerAction('open-drawer'));
    this.register('f12', () => this.triggerAction('quick-search'));

    this.register('ctrl+p', () => this.triggerAction('print'));
    this.register('ctrl+s', () => this.triggerAction('save'));
    this.register('ctrl+f', () => this.triggerAction('search'));
    this.register('ctrl+h', () => this.triggerAction('help'));

    this.register('ctrl++', () => this.triggerAction('increment-qty'));
    this.register('ctrl+-', () => this.triggerAction('decrement-qty'));

    this.register('ctrl+u', () => this.triggerAction('add-customer'));
    this.register('ctrl+d', () => this.triggerAction('add-discount'));

    this.register('escape', () => this.triggerAction('cancel'));
  }

  private listenToKeyboard() {
    document.addEventListener('keydown', (event: KeyboardEvent) => {
      if (!this.isEnabled) return;

      const target = event.target as HTMLElement;
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT') {
        if (!event.key.startsWith('F') && event.key !== 'Escape') {
          return;
        }
      }

      const key = this.getKeyString(event);
      const callback = this.shortcuts.get(key);
      if (callback) {
        event.preventDefault();
        callback();
      }
    });
  }

  private getKeyString(event: KeyboardEvent): string {
    const parts: string[] = [];
    if (event.ctrlKey) parts.push('ctrl');
    if (event.altKey) parts.push('alt');
    if (event.shiftKey) parts.push('shift');
    if (event.metaKey) parts.push('meta');
    parts.push(event.key.toLowerCase());
    return parts.join('+');
  }

  private triggerAction(action: string) {
    window.dispatchEvent(new CustomEvent('keyboard-shortcut', {
      detail: { action }
    }));
  }
}
