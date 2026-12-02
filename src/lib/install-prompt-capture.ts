import type { BeforeInstallPromptEvent } from './pwa-install';

interface InstallPromptWindow extends Window {
  __mensaInstallPrompt?: BeforeInstallPromptEvent;
}

/**
 * Starts listening for Chromium's install prompt before Angular bootstraps.
 *
 * `beforeinstallprompt` can fire before the root component initializes, so the
 * event is stashed on `window` and picked up by `PwaInstallService.init()`.
 */
export function captureInstallPrompt(target: Window = window): void {
  target.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    (target as InstallPromptWindow).__mensaInstallPrompt = event as BeforeInstallPromptEvent;
  });
}

/** Returns and clears the prompt captured before bootstrap, if any. */
export function takeCapturedInstallPrompt(
  target: Window = window,
): BeforeInstallPromptEvent | null {
  const win = target as InstallPromptWindow;
  const prompt = win.__mensaInstallPrompt ?? null;
  delete win.__mensaInstallPrompt;
  return prompt;
}
