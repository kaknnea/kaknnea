import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of, timer } from 'rxjs';
import { mergeMap } from 'rxjs/operators';
import { authSignal } from '../auth/auth.store';

type WindowWithIdleCallback = Window & {
  requestIdleCallback?: (callback: () => void, options?: { timeout?: number }) => number;
};

@Injectable({ providedIn: 'root' })
export class IdlePreloadStrategy implements PreloadingStrategy {
  preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    if (!route.data?.['preload'] || !authSignal().token) {
      return of(null);
    }

    if (typeof window === 'undefined') {
      return of(null);
    }

    if (this.shouldSkipPreloadForCurrentClient()) {
      return of(null);
    }

    const delay = Number(route.data?.['preloadDelay'] ?? 1500);
    return timer(Math.max(0, delay)).pipe(
      mergeMap(() => new Observable<unknown>((subscriber) => {
        if (this.shouldSkipPreloadForCurrentClient()) {
          subscriber.complete();
          return;
        }
        const run = () => {
          load().subscribe(subscriber);
        };
        const requestIdle = (window as WindowWithIdleCallback).requestIdleCallback;
        if (typeof requestIdle === 'function') {
          requestIdle(run);
          return;
        }
        const timeoutId = window.setTimeout(run, 250);
        return () => window.clearTimeout(timeoutId);
      }))
    );
  }

  private shouldSkipPreloadForCurrentClient() {
    const userAgent = window.navigator?.userAgent || '';
    const isWindows = /Windows/i.test(userAgent);
    const lang = window.localStorage?.getItem('kaknnea_lang') || '';
    return isWindows && lang !== 'en';
  }
}
