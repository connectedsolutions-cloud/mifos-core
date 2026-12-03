import { HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';
import { of } from 'rxjs';
import { CacheInterceptor } from './cache.interceptor';
import { HttpCacheService } from './http-cache.service';

describe('Comité session HTTP cache', () => {
  it.each([
    '/v1/comite-otorgamiento',
    '/v1/comite-otorgamiento/15',
    '/v1/comite-otorgamiento/15?_=1'
  ])('reads the current session for %s even when an earlier response is cached', (url) => {
    const cache = { getCacheData: jest.fn().mockReturnValue({ body: { status: 'created' } }) };
    const fresh = new HttpResponse({ body: { status: 'started' } });
    const next = { handle: jest.fn().mockReturnValue(of(fresh)) };
    const interceptor = new CacheInterceptor(cache as unknown as HttpCacheService);
    const received: unknown[] = [];
    interceptor.intercept(new HttpRequest('GET', url), next as HttpHandler).subscribe((event) => received.push(event));
    expect(next.handle).toHaveBeenCalledTimes(1);
    expect(cache.getCacheData).not.toHaveBeenCalled();
    expect(received).toEqual([fresh]);
  });
});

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

describe('Balloon workflow HTTP cache', () => {
  it.each([
    '/loans/42/balloons',
    '/clients/7/balloons',
    '/loanproducts/2/balloon-configuration'
  ])('reads current state for %s even when an earlier response is cached', (url) => {
    const cache = { getCacheData: jest.fn().mockReturnValue({ body: { operations: [] } }) };
    const fresh = new HttpResponse({ body: { operations: [{ id: 1, status: 'SUBMITTED' }] } });
    const next = { handle: jest.fn().mockReturnValue(of(fresh)) };
    const interceptor = new CacheInterceptor(cache as unknown as HttpCacheService);
    const received: unknown[] = [];
    interceptor.intercept(new HttpRequest('GET', url), next as HttpHandler).subscribe((event) => received.push(event));
    expect(next.handle).toHaveBeenCalledTimes(1);
    expect(cache.getCacheData).not.toHaveBeenCalled();
    expect(received).toEqual([fresh]);
  });
});
