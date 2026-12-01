import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { MenuApiService } from './menu-api';

describe('MenuApiService', () => {
  let service: MenuApiService;
  let fetchMock: ReturnType<typeof vi.fn>;

  const row = {
    id: 'row-1',
    week: 2,
    day: 3,
    primi_piatti: ['Pasta'],
    secondi_piatti: ['Tofu'],
    piatto_dello_chef: 'Chef',
    contorni: ['Insalata'],
    alternative_variabili: ['Uova'],
    meat_label: [false],
    fish_label: [false],
    vegan_label: [true]
  };

  function response(body: unknown, status = 200): Response {
    return {
      ok: status >= 200 && status < 300,
      status,
      json: async () => body
    } as Response;
  }

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [MenuApiService] });
    service = TestBed.inject(MenuApiService);
    fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('creates the menu service', () => {
    expect(service).toBeTruthy();
    expect(typeof service.getMenu).toBe('function');
  });

  it('requests the menu and maps the row to the app model', async () => {
    fetchMock.mockResolvedValue(response(row));

    const result = await service.getMenu(2, 3);

    expect(fetchMock).toHaveBeenCalledWith(
      '/api/menu?week=2&day=3',
      expect.objectContaining({ headers: { accept: 'application/json' } })
    );
    expect(result).toEqual(expect.objectContaining({
      id: 'row-1',
      week: 2,
      day: 3,
      primi_piatti: ['Pasta'],
      secondi_piatti: ['Tofu'],
      piatto_dello_chef: 'Chef',
      contorni: ['Insalata'],
      alternative_variabili: ['Uova'],
      meat_label: [false],
      fish_label: [false],
      vegan_label: [true]
    }));
  });

  it('supplies empty arrays when the API omits optional fields', async () => {
    fetchMock.mockResolvedValue(response({ id: 'row-2', week: 0, day: 0 }));

    const result = await service.getMenu(0, 0);

    expect(result).toEqual(expect.objectContaining({
      id: 'row-2',
      primi_piatti: [],
      secondi_piatti: [],
      piatto_dello_chef: '',
      contorni: [],
      alternative_variabili: [],
      meat_label: [],
      fish_label: [],
      vegan_label: []
    }));
  });

  it('returns null when the menu does not exist', async () => {
    fetchMock.mockResolvedValue(response({ error: 'Menu not found' }, 404));

    await expect(service.getMenu(1, 0)).resolves.toBeNull();
  });

  it('rejects non-success responses', async () => {
    fetchMock.mockResolvedValue(response({ error: 'Failed' }, 500));

    await expect(service.getMenu(1, 0)).rejects.toThrow('status 500');
  });

  it('rejects an empty response body', async () => {
    fetchMock.mockResolvedValue(response(null));

    await expect(service.getMenu(1, 0)).rejects.toThrow('empty');
  });

  it('propagates network errors', async () => {
    fetchMock.mockRejectedValue(new Error('network error'));

    await expect(service.getMenu(1, 0)).rejects.toThrow('network error');
  });
});
