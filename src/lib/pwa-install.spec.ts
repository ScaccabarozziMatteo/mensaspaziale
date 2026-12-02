import { describe, expect, it, beforeEach, afterEach, vi } from 'vitest';
import type { MockInstance } from 'vitest';
import { PLATFORM_ID } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
  BeforeInstallPromptEvent,
  detectIos,
  isStandaloneMode,
  PwaInstallService,
} from './pwa-install';

function memoryStorage(entries = new Map<string, string>()): Storage {
  return {
    get length() {
      return entries.size;
    },
    key: (index: number) => Array.from(entries.keys())[index] ?? null,
    getItem: (key: string) => entries.get(key) ?? null,
    setItem: (key: string, value: string) => {
      entries.set(key, value);
    },
    removeItem: (key: string) => {
      entries.delete(key);
    },
    clear: () => entries.clear(),
  } as Storage;
}

function installPromptEvent(
  outcome: 'accepted' | 'dismissed',
  prompt = vi.fn().mockResolvedValue(undefined),
): BeforeInstallPromptEvent & { prompt: ReturnType<typeof vi.fn> } {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.defineProperties(event, {
    prompt: { value: prompt },
    userChoice: { value: Promise.resolve({ outcome, platform: 'web' }) },
    platforms: { value: ['web'] },
  });
  return event as BeforeInstallPromptEvent & { prompt: ReturnType<typeof vi.fn> };
}

describe('isStandaloneMode', () => {
  it('accepts display-mode or iOS standalone', () => {
    expect(isStandaloneMode(true, false)).toBe(true);
    expect(isStandaloneMode(false, true)).toBe(true);
    expect(isStandaloneMode(false, false)).toBe(false);
    expect(isStandaloneMode(false, undefined)).toBe(false);
  });
});

describe('detectIos', () => {
  it('detects iPhone, iPad and desktop-mode iPad', () => {
    expect(detectIos('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0)', 'iPhone', 5)).toBe(true);
    expect(detectIos('Mozilla/5.0 (iPad; CPU OS 17_0)', 'iPad', 5)).toBe(true);
    expect(detectIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 'MacIntel', 5)).toBe(true);
  });

  it('rejects desktops and touchless Macs', () => {
    expect(detectIos('Mozilla/5.0 (X11; Linux x86_64)', 'Linux x86_64', 0)).toBe(false);
    expect(detectIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)', 'MacIntel', 0)).toBe(false);
  });
});

describe('PwaInstallService', () => {
  let service: PwaInstallService;
  let storage: Storage;
  let storageAccess: MockInstance;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 9, 26, 12));

    TestBed.configureTestingModule({
      providers: [PwaInstallService, { provide: PLATFORM_ID, useValue: 'browser' }],
    });
    service = TestBed.inject(PwaInstallService);

    storage = memoryStorage();
    storageAccess = vi
      .spyOn(service as unknown as { storage(): Storage | null }, 'storage')
      .mockReturnValue(storage);
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
    vi.useRealTimers();
    delete (window as unknown as { matchMedia?: unknown }).matchMedia;
    delete (window as unknown as { __mensaInstallPrompt?: unknown }).__mensaInstallPrompt;
  });

  it('stays hidden until an install signal appears', () => {
    service.init();

    expect(service.canInstall()).toBe(false);
    expect(service.isInstalled()).toBe(false);
    expect(service.isIos()).toBe(false);
    expect(service.visible()).toBe(false);
  });

  it('only initializes once', () => {
    service.init();
    service.init();

    window.dispatchEvent(installPromptEvent('accepted'));
    expect(service.canInstall()).toBe(true);
  });

  it('captures beforeinstallprompt and prevents its default UI', () => {
    service.init();
    const event = installPromptEvent('accepted');

    window.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(service.canInstall()).toBe(true);
    expect(service.visible()).toBe(true);
  });

  it('uses a prompt captured before the service initialized', () => {
    const event = installPromptEvent('accepted');
    (
      window as unknown as { __mensaInstallPrompt?: BeforeInstallPromptEvent }
    ).__mensaInstallPrompt = event;

    service.init();

    expect(service.canInstall()).toBe(true);
    expect(service.visible()).toBe(true);
  });

  it('opens the native prompt and records an accepted install', async () => {
    service.init();
    const event = installPromptEvent('accepted');
    window.dispatchEvent(event);

    await expect(service.promptInstall()).resolves.toBe('accepted');

    expect(event.prompt).toHaveBeenCalledOnce();
    expect(service.canInstall()).toBe(false);
    expect(service.isInstalled()).toBe(true);
    expect(service.visible()).toBe(false);
  });

  it('returns dismissed without marking the app installed', async () => {
    service.init();
    window.dispatchEvent(installPromptEvent('dismissed'));

    await expect(service.promptInstall()).resolves.toBe('dismissed');

    expect(service.isInstalled()).toBe(false);
  });

  it('reports unavailable when no prompt was captured', async () => {
    service.init();

    await expect(service.promptInstall()).resolves.toBe('unavailable');
  });

  it('marks the app installed after the appinstalled event', () => {
    service.init();
    window.dispatchEvent(installPromptEvent('accepted'));

    window.dispatchEvent(new Event('appinstalled'));

    expect(service.canInstall()).toBe(false);
    expect(service.isInstalled()).toBe(true);
    expect(service.visible()).toBe(false);
  });

  it('persists a dismissal for 30 days', () => {
    service.init();

    service.dismiss();

    expect(service.dismissed()).toBe(true);
    expect(service.visible()).toBe(false);
    expect(Number(storage.getItem('pwa-install-dismissed-until'))).toBe(
      Date.now() + 30 * 24 * 60 * 60 * 1000,
    );
  });

  it('honors an active dismissal but ignores expired or invalid values', () => {
    storage.setItem('pwa-install-dismissed-until', String(Date.now() + 60_000));
    service.init();
    expect(service.dismissed()).toBe(true);
    expect(service.visible()).toBe(false);

    service.ngOnDestroy();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [PwaInstallService, { provide: PLATFORM_ID, useValue: 'browser' }],
    });
    service = TestBed.inject(PwaInstallService);
    storageAccess = vi
      .spyOn(service as unknown as { storage(): Storage | null }, 'storage')
      .mockReturnValue(memoryStorage(new Map([['pwa-install-dismissed-until', 'soon']])));

    service.init();
    expect(service.dismissed()).toBe(false);
  });

  it('hides the invite when running standalone', () => {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue({ matches: true } as MediaQueryList),
    });

    service.init();

    expect(service.isInstalled()).toBe(true);
    expect(service.visible()).toBe(false);
  });

  it('shows manual instructions on iOS', () => {
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)',
    );

    service.init();

    expect(service.isIos()).toBe(true);
    expect(service.visible()).toBe(true);
  });

  it('treats blocked storage as empty', () => {
    storageAccess.mockReturnValue(null as unknown as Storage);

    service.init();
    expect(service.dismissed()).toBe(false);
    expect(() => service.dismiss()).not.toThrow();
  });

  it('does nothing outside the browser', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [PwaInstallService, { provide: PLATFORM_ID, useValue: 'server' }],
    });
    const serverService = TestBed.inject(PwaInstallService);

    serverService.init();
    serverService.ngOnDestroy();

    expect(serverService.visible()).toBe(false);
  });

  it('removes listeners when destroyed', () => {
    service.init();
    service.ngOnDestroy();

    window.dispatchEvent(installPromptEvent('accepted'));

    expect(service.canInstall()).toBe(false);
  });
});
