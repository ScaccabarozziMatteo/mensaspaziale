import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { AppwriteService } from '../../lib/appwrite';
import { appwriteConfig } from '../../environment/environment';

function jsonResponse(body: unknown, ok = true, status = 200): Response {
  return {
    ok,
    status,
    json: async () => body,
  } as Response;
}

describe('AppwriteService', () => {
  let service: AppwriteService;
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [AppwriteService] });
    service = TestBed.inject(AppwriteService);

    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('creates the Appwrite menu service', () => {
    expect(service).toBeTruthy();
    expect(typeof service.getAllMenus).toBe('function');
  });

  it('requests the whole table with ordering and maps every row', async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({
        rows: [
          {
            $id: 'row-1',
            week: 2,
            day: 3,
            primi_piatti: ['Pasta'],
            secondi_piatti: ['Tofu'],
            piatto_dello_chef: 'Chef',
            contorni: ['Insalata'],
            alternative_variabili: ['Uova'],
            meat_label: [true],
            fish_label: [false],
            vegan_label: [false],
          },
        ],
      }),
    );

    const result = await service.getAllMenus();

    expect(result).toHaveLength(1);
    expect(result[0]).toEqual(
      expect.objectContaining({
        id: 'row-1',
        week: 2,
        day: 3,
        primi_piatti: ['Pasta'],
        secondi_piatti: ['Tofu'],
        piatto_dello_chef: 'Chef',
        contorni: ['Insalata'],
        alternative_variabili: ['Uova'],
        meat_label: [true],
        fish_label: [false],
        vegan_label: [false],
      }),
    );

    const [url, init] = fetchMock.mock.calls[0] as [URL, RequestInit];
    expect(url.toString()).toContain(`/tablesdb/${appwriteConfig.databaseId}`);
    expect(url.toString()).toContain(`/tables/${appwriteConfig.menuTableId}/rows`);
    expect(JSON.parse(url.searchParams.get('queries[0]') as string)).toEqual({
      method: 'limit',
      values: [100],
    });
    expect(JSON.parse(url.searchParams.get('queries[1]') as string)).toEqual({
      method: 'orderAsc',
      attribute: 'week',
    });
    expect(JSON.parse(url.searchParams.get('queries[2]') as string)).toEqual({
      method: 'orderAsc',
      attribute: 'day',
    });
    expect(init.headers).toMatchObject({
      accept: 'application/json',
      'X-Appwrite-Project': appwriteConfig.projectId,
    });
  });

  it('fills missing fields and stores the local ISO date', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 26, 12));
    fetchMock.mockResolvedValue(jsonResponse({ rows: [{ $id: 'row-2' }] }));

    const result = await service.getAllMenus();

    expect(result).toEqual([
      expect.objectContaining({
        id: 'row-2',
        week: -1,
        day: -1,
        date: '2026-10-26',
        primi_piatti: [],
        secondi_piatti: [],
        piatto_dello_chef: '',
        contorni: [],
        alternative_variabili: [],
        meat_label: [],
        fish_label: [],
        vegan_label: [],
      }),
    ]);
  });

  it('returns an empty list when the response has no rows', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}));

    await expect(service.getAllMenus()).resolves.toEqual([]);
  });

  it('rejects a failed request with its status', async () => {
    fetchMock.mockResolvedValue(jsonResponse({}, false, 503));

    await expect(service.getAllMenus()).rejects.toThrow(/status 503/);
  });

  it('propagates network errors', async () => {
    fetchMock.mockRejectedValue(new Error('network error'));

    await expect(service.getAllMenus()).rejects.toThrow('network error');
  });

  it('aborts a request that takes too long', async () => {
    vi.useFakeTimers();
    fetchMock.mockImplementation(
      (_url: URL, init: RequestInit) =>
        new Promise((_resolve, reject) => {
          init.signal?.addEventListener('abort', () => {
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          });
        }),
    );

    const request = service.getAllMenus();
    vi.advanceTimersByTime(10_000);

    await expect(request).rejects.toThrow(/aborted/i);
  });
});
