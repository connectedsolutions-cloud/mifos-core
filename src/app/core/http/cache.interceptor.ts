/** Angular Imports */
import { Injectable } from '@angular/core';
import { HttpEvent, HttpInterceptor, HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';

/** rxjs Imports */
import { Observable, Subscriber } from 'rxjs';

/** Custom Services */
import { HttpCacheService } from './http-cache.service';
import { environment } from '../../../environments/environment';

/**
 * Caches HTTP requests.
 * Use ExtendedHttpClient fluent API to configure caching for each request.
 */
@Injectable()
export class CacheInterceptor implements HttpInterceptor {
  private forceUpdate = false;

  constructor(private httpCacheService: HttpCacheService) {}

  /**
   * Configures interceptor options
   * @param {{update: boolean}} options If update option is enabled, forces request to be made and updates cache entry.
   * @return {CacheInterceptor} The configured instance.
   */
  configure(options?: { update?: boolean } | null): CacheInterceptor {
    const instance = new CacheInterceptor(this.httpCacheService);
    if (options && options.update) {
      instance.forceUpdate = true;
    }
    return instance;
  }

  intercept(request: HttpRequest<any>, next: HttpHandler): Observable<HttpEvent<any>> {
    // Saved reports change per user and must reflect a star click immediately.
    // The list is loaded again when the saved tab opens, so a cached GET hides new saves.
    // Balloon balances, proposals and product settings change during the workflow.
    // Reusing a cached response can hide submissions or show an obsolete repayment balance.
    const balloonState =
      /\/(?:loans|clients)\/[^/]+\/balloons(?:[/?]|$)/.test(request.url) ||
      /\/loanproducts\/[^/]+\/balloon-configuration(?:[/?]|$)/.test(request.url);
    // Comité session status drives Start, Undo, Apply, and Delete. A cached GET
    // keeps those buttons on the status from before the command.
    const comiteSession = /\/comite-otorgamiento(?:[/?]|$)/.test(request.url);
    // Employee edits, including badge color, must show on the view and the list.
    const staffRecord = /\/staff(?:[/?]|$)/.test(request.url);
    if (
      request.method !== 'GET' ||
      request.url.includes('/reports/saved') ||
      balloonState ||
      comiteSession ||
      staffRecord
    ) {
      return next.handle(request);
    }

    return new Observable((subscriber: Subscriber<HttpEvent<any>>) => {
      const cachedData = this.forceUpdate ? null : this.httpCacheService.getCacheData(request.urlWithParams);
      if (cachedData !== null) {
        // Create new response to avoid side-effects
        subscriber.next(new HttpResponse(cachedData as Object));
        subscriber.complete();
      } else {
        next.handle(request).subscribe(
          (event) => {
            if (environment.httpCacheEnabled && event instanceof HttpResponse) {
              this.httpCacheService.setCacheData(request.urlWithParams, event);
            }
            subscriber.next(event);
          },
          (error) => subscriber.error(error),
          () => subscriber.complete()
        );
      }
    });
  }
}
