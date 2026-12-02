import { isPlatformBrowser } from '@angular/common';
import { computed, inject, Injectable, OnDestroy, PLATFORM_ID, signal } from '@angular/core';
import { takeCapturedInstallPrompt } from './install-prompt-capture';

/** Chromium-specific event that lets the page trigger the install prompt. */
export interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
  prompt(): Promise<void>;
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable';

const DISMISS_KEY = 'pwa-install-dismissed-until';
const DISMISS_DURATION_MS = 30 * 24 * 60 * 60 * 1000;

export function isStandaloneMode(displayMode: boolean, iosStandalone?: boolean): boolean {
  return displayMode || iosStandalone === true;
}

export function detectIos(userAgent: string, platform: string, maxTouchPoints: number): boolean {
  return /iPad|iPhone|iPod/.test(userAgent) || (platform === 'MacIntel' && maxTouchPoints > 1);
}

/**
 * Tracks whether the app can be installed and exposes a dismissible invite.
 *
 * Chromium fires `beforeinstallprompt`, which we defer so a custom button can
 * trigger it. iOS never fires that event, so we fall back to manual Safari
 * instructions.
 */
@Injectable({
  providedIn: 'root',
})
export class PwaInstallService implements OnDestroy {
  private readonly platformId = inject(PLATFORM_ID);

  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private initialized = false;

  readonly canInstall = signal(false);
  readonly isInstalled = signal(false);
  readonly isIos = signal(false);
  readonly dismissed = signal(false);

  readonly visible = computed(
    () => !this.isInstalled() && !this.dismissed() && (this.canInstall() || this.isIos()),
  );

  private readonly onBeforeInstallPrompt = (event: Event): void => {
    event.preventDefault();
    this.deferredPrompt = event as BeforeInstallPromptEvent;
    this.canInstall.set(true);
  };

  private readonly onAppInstalled = (): void => {
    this.deferredPrompt = null;
    this.canInstall.set(false);
    this.isInstalled.set(true);
  };

  init(): void {
    if (!isPlatformBrowser(this.platformId) || this.initialized) {
      return;
    }
    this.initialized = true;

    this.isInstalled.set(this.isStandalone());
    this.isIos.set(this.detectIos());
    this.dismissed.set(this.isDismissed());

    const captured = takeCapturedInstallPrompt();
    if (captured) {
      this.deferredPrompt = captured;
      this.canInstall.set(true);
    }

    window.addEventListener('beforeinstallprompt', this.onBeforeInstallPrompt);
    window.addEventListener('appinstalled', this.onAppInstalled);
  }

  /** Opens the native install prompt. Returns `unavailable` when there is none. */
  async promptInstall(): Promise<InstallOutcome> {
    const prompt = this.deferredPrompt;
    if (!prompt) {
      return 'unavailable';
    }

    this.deferredPrompt = null;
    this.canInstall.set(false);
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;

    if (outcome === 'accepted') {
      this.isInstalled.set(true);
    }

    return outcome;
  }

  dismiss(): void {
    this.dismissed.set(true);

    try {
      this.storage()?.setItem(DISMISS_KEY, String(Date.now() + DISMISS_DURATION_MS));
    } catch {
      // Hiding the invite for this session is enough when storage is blocked.
    }
  }

  ngOnDestroy(): void {
    if (!this.initialized || !isPlatformBrowser(this.platformId)) {
      return;
    }

    window.removeEventListener('beforeinstallprompt', this.onBeforeInstallPrompt);
    window.removeEventListener('appinstalled', this.onAppInstalled);
  }

  private isDismissed(): boolean {
    try {
      const until = Number(this.storage()?.getItem(DISMISS_KEY));
      return Number.isFinite(until) && until > Date.now();
    } catch {
      return false;
    }
  }

  private isStandalone(): boolean {
    const displayMode = window.matchMedia?.('(display-mode: standalone)').matches ?? false;
    const iosStandalone =
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    return isStandaloneMode(displayMode, iosStandalone);
  }

  private detectIos(): boolean {
    return detectIos(
      window.navigator.userAgent,
      window.navigator.platform,
      window.navigator.maxTouchPoints,
    );
  }

  private storage(): Storage | null {
    if (!isPlatformBrowser(this.platformId)) {
      return null;
    }

    try {
      return window.localStorage;
    } catch {
      return null;
    }
  }
}
