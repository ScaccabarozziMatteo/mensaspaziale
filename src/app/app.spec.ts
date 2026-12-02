import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PLATFORM_ID, Provider } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { SwUpdate } from '@angular/service-worker';
import type { UnrecoverableStateEvent, VersionEvent } from '@angular/service-worker';
import { Subject } from 'rxjs';
import { App } from './app';

interface SwUpdateMock {
  versionUpdates: Subject<VersionEvent>;
  unrecoverable: Subject<UnrecoverableStateEvent>;
  activateUpdate: ReturnType<typeof vi.fn>;
  checkForUpdate: ReturnType<typeof vi.fn>;
}

function createSwUpdateMock(): SwUpdateMock {
  return {
    versionUpdates: new Subject<VersionEvent>(),
    unrecoverable: new Subject<UnrecoverableStateEvent>(),
    activateUpdate: vi.fn().mockResolvedValue(true),
    checkForUpdate: vi.fn().mockResolvedValue(false),
  };
}

describe('App', () => {
  let fixture: ComponentFixture<App> | null = null;

  async function createApp(options: { platformId?: string; swUpdate?: SwUpdateMock } = {}) {
    TestBed.resetTestingModule();

    const providers: Provider[] = [];
    if (options.platformId) {
      providers.push({ provide: PLATFORM_ID, useValue: options.platformId });
    }
    if (options.swUpdate) {
      providers.push({ provide: SwUpdate, useValue: options.swUpdate });
    }

    await TestBed.configureTestingModule({ imports: [App], providers }).compileComponents();
    fixture = TestBed.createComponent(App);
    return fixture;
  }

  beforeEach(() => {
    vi.useRealTimers();
  });

  afterEach(() => {
    fixture?.destroy();
    fixture = null;
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should create', async () => {
    const app = (await createApp()).componentInstance;

    expect(app).toBeTruthy();
    expect((app as unknown as { title(): string }).title()).toBe('mensaspaziale');
  });

  it('shows an update prompt when a new version is ready', async () => {
    const swUpdate = createSwUpdateMock();
    const created = await createApp({ swUpdate });
    const app = created.componentInstance;

    const reloadPage = vi
      .spyOn(app as unknown as { reloadPage(): void }, 'reloadPage')
      .mockImplementation(() => {});

    swUpdate.versionUpdates.next({ type: 'VERSION_DETECTED', version: { hash: 'new' } });
    expect(app.updateReady()).toBe(false);

    swUpdate.versionUpdates.next({
      type: 'VERSION_READY',
      currentVersion: { hash: 'old' },
      latestVersion: { hash: 'new' },
    });
    created.detectChanges();

    expect(app.updateReady()).toBe(true);
    expect(created.nativeElement.querySelector('.update-banner')).not.toBeNull();
    expect(created.nativeElement.textContent).toContain('Nuova versione disponibile');

    await app.reload();

    expect(swUpdate.activateUpdate).toHaveBeenCalled();
    expect(reloadPage).toHaveBeenCalled();
  });

  it('still reloads when activating the update fails', async () => {
    const swUpdate = createSwUpdateMock();
    swUpdate.activateUpdate.mockRejectedValue(new Error('activation failed'));
    const created = await createApp({ swUpdate });
    const app = created.componentInstance;
    const reloadPage = vi
      .spyOn(app as unknown as { reloadPage(): void }, 'reloadPage')
      .mockImplementation(() => {});

    await app.reload();

    expect(reloadPage).toHaveBeenCalled();
  });

  it('asks for a reload when the service worker state is unrecoverable', async () => {
    const swUpdate = createSwUpdateMock();
    const created = await createApp({ swUpdate });
    const app = created.componentInstance;
    const reloadPage = vi
      .spyOn(app as unknown as { reloadPage(): void }, 'reloadPage')
      .mockImplementation(() => {});

    app.updateReady.set(true);
    swUpdate.unrecoverable.next({ type: 'UNRECOVERABLE_STATE', reason: 'missing chunk' });
    created.detectChanges();

    expect(app.updateReady()).toBe(false);
    expect(app.unrecoverable()).toBe(true);
    expect(created.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    expect(created.nativeElement.textContent).toContain('Aggiorna la pagina per continuare');

    const button = created.nativeElement.querySelector(
      '.update-banner button',
    ) as HTMLButtonElement;
    button.click();
    expect(reloadPage).toHaveBeenCalled();
  });

  it('checks for updates on startup, every 30 minutes and when the tab becomes visible', async () => {
    vi.useFakeTimers();
    const swUpdate = createSwUpdateMock();
    await createApp({ swUpdate });

    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(30 * 60 * 1000);
    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(2);

    document.dispatchEvent(new Event('visibilitychange'));
    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(3);
  });

  it('ignores visibility changes while the tab is hidden', async () => {
    const swUpdate = createSwUpdateMock();
    await createApp({ swUpdate });
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => 'hidden',
    });

    document.dispatchEvent(new Event('visibilitychange'));

    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(1);
    delete (document as unknown as { visibilityState?: unknown }).visibilityState;
  });

  it('swallows update-check failures so the next attempt can retry', async () => {
    vi.useFakeTimers();
    const swUpdate = createSwUpdateMock();
    swUpdate.checkForUpdate.mockRejectedValue(new Error('offline'));
    await createApp({ swUpdate });

    expect(() => vi.advanceTimersByTime(30 * 60 * 1000)).not.toThrow();
    await Promise.resolve();

    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(2);
  });

  it('stops checking for updates after the app is destroyed', async () => {
    vi.useFakeTimers();
    const swUpdate = createSwUpdateMock();
    const created = await createApp({ swUpdate });

    created.destroy();
    fixture = null;
    vi.advanceTimersByTime(60 * 60 * 1000);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(swUpdate.checkForUpdate).toHaveBeenCalledTimes(1);
  });

  it('does not poll on the server', async () => {
    vi.useFakeTimers();
    const swUpdate = createSwUpdateMock();
    await createApp({ platformId: 'server', swUpdate });

    vi.advanceTimersByTime(60 * 60 * 1000);
    document.dispatchEvent(new Event('visibilitychange'));

    expect(swUpdate.checkForUpdate).not.toHaveBeenCalled();
  });

  it('does nothing when the service worker is unavailable', async () => {
    const app = (await createApp()).componentInstance;

    expect(app.updateReady()).toBe(false);
    expect(app.unrecoverable()).toBe(false);
    await expect(app.reload()).resolves.toBeUndefined();
  });
});
