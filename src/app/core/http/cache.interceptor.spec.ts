import { HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { CacheInterceptor } from './cache.interceptor';
import { HttpCacheService } from './http-cache.service';

describe('Staff HTTP cache', () => {
  it.each([
    '/staff',
    '/staff/7',
    '/staff/7?template=true'
  ])('reads the saved employee for %s even when an earlier response is cached', (url) => {
    const cache = { getCacheData: jest.fn().mockReturnValue({ body: { badgeColor: '#0F766E' } }) };
    const fresh = new HttpResponse({ body: { badgeColor: '#E2A30A' } });
    const next = { handle: jest.fn().mockReturnValue(of(fresh)) };
    const interceptor = new CacheInterceptor(cache as unknown as HttpCacheService);
    const received: unknown[] = [];
    interceptor.intercept(new HttpRequest('GET', url), next as HttpHandler).subscribe((event) => received.push(event));
    expect(next.handle).toHaveBeenCalledTimes(1);
    expect(cache.getCacheData).not.toHaveBeenCalled();
    expect(received).toEqual([fresh]);
  });
});
