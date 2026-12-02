import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  inject,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SwUpdate } from '@angular/service-worker';
import { filter } from 'rxjs';
import { MenuComponent } from './menu/menu.component';
import { PwaInstallPromptComponent } from './pwa-install-prompt/pwa-install-prompt.component';

/** How often a running tab asks the service worker for a new version. */
const UPDATE_CHECK_INTERVAL_MS = 30 * 60 * 1000;

@Component({
  selector: 'app-root',
  imports: [MenuComponent, PwaInstallPromptComponent],
  templateUrl: './app.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styleUrl: './app.css',
})
export class App {
  protected readonly title = signal('mensaspaziale');
  readonly updateReady = signal(false);
  readonly unrecoverable = signal(false);

  private readonly platformId = inject(PLATFORM_ID);
  private readonly swUpdate = inject(SwUpdate, { optional: true });
  private readonly destroyRef = inject(DestroyRef);

  constructor() {
    if (!this.swUpdate) {
      return;
    }

    this.swUpdate.versionUpdates
      .pipe(
        filter((event) => event.type === 'VERSION_READY'),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => {
        this.unrecoverable.set(false);
        this.updateReady.set(true);
      });

    this.swUpdate.unrecoverable.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      this.updateReady.set(false);
      this.unrecoverable.set(true);
    });

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    // Check right away so a deployment made while the tab was closed is offered
    // as soon as the app starts, then keep polling in the background.
    void this.checkForUpdate();

    const intervalId = window.setInterval(
      () => void this.checkForUpdate(),
      UPDATE_CHECK_INTERVAL_MS,
    );
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible') {
        void this.checkForUpdate();
      }
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    this.destroyRef.onDestroy(() => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });
  }

  async reload(): Promise<void> {
    if (!this.swUpdate) {
      return;
    }

    try {
      await this.swUpdate.activateUpdate();
    } catch {
      // Reloading is still the right recovery when activation fails.
    } finally {
      this.reloadPage();
    }
  }

  protected reloadPage(): void {
    window.location.reload();
  }

  private async checkForUpdate(): Promise<void> {
    if (!this.swUpdate) {
      return;
    }

    try {
      await this.swUpdate.checkForUpdate();
    } catch {
      // Being offline or the server being unreachable is not an error here;
      // the next interval or focus event retries automatically.
    }
  }
}
