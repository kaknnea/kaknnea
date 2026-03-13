import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { ErrorHandlerService } from '../services/error-handler.service';
import { catchError, throwError } from 'rxjs';

/**
 * HTTP Error Interceptor
 * 
 * Catches all HTTP errors and routes them through the centralized
 * ErrorHandlerService for consistent error display and recovery.
 * 
 * Integration point: All HTTP errors are automatically caught and
 * displayed to the user via the notification toasts component.
 */
export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const errorHandler = inject(ErrorHandlerService);

  return next(req).pipe(
    catchError(error => {
      errorHandler.handleHttpError(error);
      return throwError(() => error);
    })
  );
};
