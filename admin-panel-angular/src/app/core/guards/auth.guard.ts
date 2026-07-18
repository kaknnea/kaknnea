import { CanActivateFn, Router } from '@angular/router';
import { inject } from '@angular/core';
import { authSignal, loadAuth } from '../auth/auth.store';

export const authGuard: CanActivateFn = (_route, state) => {
  loadAuth();
  const router = inject(Router);
  const auth = authSignal();
  if (auth?.token) return true;
  return router.createUrlTree(['/login'], {
    queryParams: { returnUrl: state.url }
  });
};
