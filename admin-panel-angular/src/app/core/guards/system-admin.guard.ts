import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { authSignal, hasAuthPermission, hasAuthRole, loadAuth } from '../auth/auth.store';

export const systemAdminGuard: CanActivateFn = () => {
  loadAuth();
  const router = inject(Router);
  const auth = authSignal();
  if (auth?.token && (hasAuthRole('SYSTEM_ADMIN') || hasAuthPermission('SETTINGS_MANAGE') || hasAuthRole('OWNER'))) {
    return true;
  }
  return router.createUrlTree(['/dashboard']);
};
