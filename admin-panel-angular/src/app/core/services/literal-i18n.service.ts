import { Injectable, effect, inject } from '@angular/core';
import { I18nService } from './i18n.service';

type TranslatableAttribute = 'placeholder' | 'title' | 'aria-label' | 'alt';

@Injectable({ providedIn: 'root' })
export class LiteralI18nService {
  private readonly i18n = inject(I18nService);
  private readonly textSources = new WeakMap<Text, string>();
  private readonly attrSources = new WeakMap<Element, Map<string, string>>();
  private readonly observer?: MutationObserver;
  private readonly textAttributes: TranslatableAttribute[] = [
    'placeholder',
    'title',
    'aria-label',
    'alt'
  ];
  private readonly observerOptions: MutationObserverInit = {
    childList: true,
    subtree: true,
    characterData: true,
    attributes: true,
    attributeFilter: this.textAttributes
  };
  private literalMap = new Map<string, string>();
  private literalMapLang: 'en' | 'km' | null = null;
  private literalMapDict: Record<string, string> | null = null;
  private translateScheduled = false;
  private translating = false;
  private observerReady = false;
  private observerStarted = false;
  private hasTranslatedNodes = false;
  private pendingRoots: Node[] = [];

  constructor() {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return;
    }

    this.observer = new MutationObserver((records) => {
      for (const record of records) {
        if (record.type === 'childList') {
          this.pendingRoots.push(...Array.from(record.addedNodes));
        } else {
          this.pendingRoots.push(record.target);
        }
      }
      if (this.pendingRoots.length > 1000) {
        this.pendingRoots = this.pendingRoots.slice(-1000);
      }
      this.scheduleTranslate();
    });

    effect(() => {
      this.i18n.lang();
      this.i18n.dict();
      if (this.observerReady) {
        this.startObserverIfNeeded();
        this.scheduleTranslate();
      }
    });

    window.setTimeout(() => {
      this.observerReady = true;
      this.startObserverIfNeeded();
    }, 10000);
  }

  private scheduleTranslate() {
    if (!this.observerReady) {
      return;
    }
    if (!this.observerStarted) {
      return;
    }
    if (this.translateScheduled) {
      return;
    }
    this.translateScheduled = true;
    const run = () => {
      this.translateScheduled = false;
      this.translateDocument();
    };

    this.defer(run);
  }

  private defer(callback: () => void) {
    const requestIdle = (window as Window & {
      requestIdleCallback?: (cb: () => void) => number;
    }).requestIdleCallback;
    if (typeof requestIdle === 'function') {
      requestIdle(callback);
      return;
    }

    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => window.setTimeout(callback, 100));
      return;
    }

    window.setTimeout(callback, 100);
  }

  private translateDocument() {
    if (this.translating) {
      return;
    }
    if (this.pendingRoots.length === 0) {
      return;
    }

    this.observer?.disconnect();
    this.translating = true;
    const roots = this.pendingRoots.splice(0);
    let rootIndex = 0;
    let walker: TreeWalker | null = null;
    let current: Node | null = null;

    const nextNode = () => {
      if (current) {
        return current;
      }
      while (rootIndex < roots.length) {
        const root = roots[rootIndex++];
        if (!root) {
          continue;
        }
        if (root.nodeType === Node.TEXT_NODE || root.nodeType === Node.ELEMENT_NODE) {
          current = root;
          walker = root.nodeType === Node.ELEMENT_NODE
            ? document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT, {
              acceptNode: (node) => node === root ? NodeFilter.FILTER_ACCEPT : this.acceptNode(node)
            })
            : null;
          return current;
        }
      }
      return null;
    };

    const processBatch = () => {
      let processed = 0;
      let node = nextNode();
      while (node && processed < 5) {
        if (node.nodeType === Node.TEXT_NODE) {
          this.translateTextNode(node as Text);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          this.translateAttributes(node as Element);
        }
        current = walker?.nextNode() || null;
        node = nextNode();
        processed++;
      }

      if (node) {
        this.defer(processBatch);
        return;
      }

      this.translating = false;
      this.observeBody();
    };

    processBatch();
  }

  private observeBody() {
    if (!document.body) {
      return;
    }
    this.observer?.observe(document.body, this.observerOptions);
  }

  private startObserverIfNeeded() {
    if (this.i18n.lang() === 'en' && !this.hasTranslatedNodes) {
      if (this.observerStarted) {
        this.observer?.disconnect();
        this.observerStarted = false;
      }
      return;
    }

    if (!this.observerStarted) {
      this.observerStarted = true;
      this.observeBody();
    }
  }

  private acceptNode(node: Node) {
    const element = node.nodeType === Node.ELEMENT_NODE
      ? node as Element
      : node.parentElement;

    if (!element || this.shouldSkipElement(element)) {
      return NodeFilter.FILTER_REJECT;
    }

    return NodeFilter.FILTER_ACCEPT;
  }

  private shouldSkipElement(element: Element) {
    const tag = element.tagName.toLowerCase();
    if (['script', 'style', 'svg', 'path', 'use', 'canvas', 'textarea'].includes(tag)) {
      return true;
    }
    if (tag === 'input' && !this.textAttributes.some((attr) => element.hasAttribute(attr))) {
      return true;
    }
    if (element.closest('svg, app-icon, .material-symbols-outlined, .material-icons, [data-no-literal-i18n]')) {
      return true;
    }
    return false;
  }

  private translateTextNode(node: Text) {
    const text = node.textContent || '';
    const trimmed = text.trim();
    if (!trimmed || !/[A-Za-z]/.test(trimmed)) {
      return;
    }

    const source = this.textSources.get(node) || trimmed;
    const translated = this.translateLiteral(source);
    if (!translated || translated === trimmed) {
      return;
    }

    this.textSources.set(node, source);
    this.hasTranslatedNodes = true;
    node.textContent = text.replace(trimmed, translated);
  }

  private translateAttributes(element: Element) {
    for (const attr of this.textAttributes) {
      const value = element.getAttribute(attr);
      if (!value || !/[A-Za-z]/.test(value)) {
        continue;
      }

      let sourceMap = this.attrSources.get(element);
      const source = sourceMap?.get(attr) || value.trim();
      const translated = this.translateLiteral(source);
      if (!translated || translated === value) {
        continue;
      }

      if (!sourceMap) {
        sourceMap = new Map<string, string>();
        this.attrSources.set(element, sourceMap);
      }
      sourceMap.set(attr, source);
      this.hasTranslatedNodes = true;
      element.setAttribute(attr, translated);
    }
  }

  private translateLiteral(source: string) {
    const lang = this.i18n.lang();
    if (lang === 'en') {
      return source;
    }

    const dict = this.i18n.dict();
    if (this.literalMapLang !== lang || this.literalMapDict !== dict) {
      this.literalMap = new Map<string, string>();
      for (const [key, english] of Object.entries(this.i18n.englishFallback())) {
        const translated = dict[key];
        if (translated && translated !== english) {
          this.literalMap.set(english, translated);
        }
      }
      this.literalMapLang = lang;
      this.literalMapDict = dict;
    }

    return this.literalMap.get(source) || source;
  }
}
