import { describe, expect, it, vi } from 'vitest';
import { captureInstallPrompt, takeCapturedInstallPrompt } from './install-prompt-capture';
import type { BeforeInstallPromptEvent } from './pwa-install';

function installPromptEvent(): BeforeInstallPromptEvent {
  const event = new Event('beforeinstallprompt', { cancelable: true });
  Object.defineProperties(event, {
    prompt: { value: vi.fn().mockResolvedValue(undefined) },
    userChoice: { value: Promise.resolve({ outcome: 'accepted', platform: 'web' }) },
    platforms: { value: ['web'] },
  });
  return event as BeforeInstallPromptEvent;
}

describe('install prompt capture', () => {
  it('stores the event and prevents the default prompt', () => {
    const target = new EventTarget() as unknown as Window;
    captureInstallPrompt(target);
    const event = installPromptEvent();

    target.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(takeCapturedInstallPrompt(target)).toBe(event);
  });

  it('returns null when nothing was captured', () => {
    const target = new EventTarget() as unknown as Window;

    expect(takeCapturedInstallPrompt(target)).toBeNull();
  });

  it('clears the stored event after taking it', () => {
    const target = new EventTarget() as unknown as Window;
    captureInstallPrompt(target);
    target.dispatchEvent(installPromptEvent());

    expect(takeCapturedInstallPrompt(target)).not.toBeNull();
    expect(takeCapturedInstallPrompt(target)).toBeNull();
  });

  it('defaults to the global window', () => {
    captureInstallPrompt();
    const event = installPromptEvent();

    window.dispatchEvent(event);

    expect(takeCapturedInstallPrompt()).toBe(event);
  });
});
