import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  DestroyRef,
  inject,
  OnInit,
  PLATFORM_ID,
  signal,
} from '@angular/core';
import { Renderer2 } from '@angular/core';
import { AppwriteService } from '../../lib/appwrite';
import { MenuCacheService } from '../../lib/menu-cache';
import { buildCourses, CourseSection } from '../../lib/menu-courses';
import { describeMenuDataIssues, validateMenuData } from '../../lib/menu-data-validation';
import { getDayOfWeek, getItalianDayName, getMenuWeekNumber } from '../../lib/menu-date';
import { DailyMenu } from '../models/menu.model';
import { StarsDirective } from '../service/stars.directive';
import { MenuAlternativesComponent } from './menu-elements/menu-alternatives.component';
import { MenuSectionComponent } from './menu-elements/menu-section.component';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { menuCycle } from '../../environment/environment';
import { SwipeNavigationDirective } from './swipe-navigation.directive';

@Component({
  selector: 'app-menu',
  templateUrl: './menu.component.html',
  styleUrls: ['./menu.component.css'],
  host: { display: 'block' },
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    StarsDirective,
    MenuSectionComponent,
    MenuAlternativesComponent,
    MatProgressSpinnerModule,
    SwipeNavigationDirective,
  ],
})
export class MenuComponent implements OnInit {
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);
  private readonly renderer = inject(Renderer2);
  private readonly appwrite = inject(AppwriteService);
  private readonly cache = inject(MenuCacheService);

  menu = signal<DailyMenu | null>(null);
  italianDayName = signal<string>('');
  loading = signal(true);
  error = signal(false);
  weekend = signal(false);
  /** True when the shown menu comes from the offline snapshot. */
  offline = signal(false);
  /** When the shown offline snapshot was downloaded. */
  lastUpdated = signal<number | null>(null);
  /** Visible warning for missing, duplicate, or malformed weekday rows. */
  menuDataWarning = signal('');

  dayOffset = signal(0);
  displayDate = signal(new Date());

  readonly menuWeekNumber = signal(0);
  readonly dayOfWeekNumber = signal(0);

  readonly menuSeason = menuCycle.season;

  readonly isMobile = signal(false);
  slideDirection = signal<'left' | 'right' | null>(null);
  showSwipeHint = signal(false);

  readonly coursesCreator = signal<CourseSection[]>([]);

  readonly lastUpdatedLabel = computed(() => {
    const updatedAt = this.lastUpdated();
    if (!updatedAt) {
      return '';
    }

    return new Intl.DateTimeFormat('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(updatedAt));
  });

  /** Whole four-week menu currently in memory. */
  private readonly menus = signal<DailyMenu[]>([]);
  private expiresAt = 0;
  private refreshFailed = false;
  private refreshTimeoutId: number | null = null;

  // Decorative streaks in the starfield. Negative delays spread across the 20s
  // CSS cycle so they are permanently out of phase with each other.
  readonly shootingStars = [
    { top: '6%', left: '52%', delay: '0s' },
    { top: '18%', left: '14%', delay: '-5s' },
    { top: '4%', left: '78%', delay: '-10s' },
    { top: '26%', left: '36%', delay: '-15s' },
  ] as const;

  constructor() {
    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    this.isMobile.set(window.innerWidth <= 768);

    const unlistenResize = this.renderer.listen('window', 'resize', () => {
      this.isMobile.set(window.innerWidth <= 768);
    });

    const unlistenKeys = this.renderer.listen('window', 'keydown', (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) {
        return;
      }

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (event.key === 'ArrowLeft') {
        this.previousDay();
      } else if (event.key === 'ArrowRight') {
        this.nextDay();
      }
    });

    // Coming back online retries a refresh that failed while offline.
    const unlistenOnline = this.renderer.listen('window', 'online', () => {
      this.refreshFailed = false;
      void this.loadMenu();
    });

    const unlistenOffline = this.renderer.listen('window', 'offline', () => {
      this.offline.set(true);
    });

    // An installed PWA can stay open past midnight; refresh the day's menu as
    // soon as the tab is visible again.
    const onVisibilityChange = (): void => {
      if (document.visibilityState === 'visible' && !this.isFresh()) {
        this.refreshFailed = false;
        void this.loadMenu();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    this.destroyRef.onDestroy(() => {
      unlistenResize();
      unlistenKeys();
      unlistenOnline();
      unlistenOffline();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      if (this.refreshTimeoutId !== null) {
        window.clearTimeout(this.refreshTimeoutId);
      }
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.cache.pruneStaleEntries();
    }

    this.updateDisplayDate();

    if (!isPlatformBrowser(this.platformId)) {
      return;
    }

    if (this.isMobile() && !this.cache.readRaw('swipe-hint-seen')) {
      this.showSwipeHint.set(true);
    }
  }

  private triggerSlide(direction: 'left' | 'right', action: () => void) {
    this.slideDirection.set(direction);
    setTimeout(() => {
      action();
      this.slideDirection.set(null);
    }, 300);
  }

  private updateDisplayDate() {
    const date = new Date();
    date.setDate(date.getDate() + this.dayOffset());

    this.displayDate.set(date);
    this.dayOfWeekNumber.set(getDayOfWeek(date));
    this.italianDayName.set(getItalianDayName(date));
    this.menuWeekNumber.set(getMenuWeekNumber(date));
    this.handleWeekend();

    if (!this.weekend()) {
      void this.loadMenu();
    }
  }

  nextDay() {
    const nextOffset = this.dayOffset() + 1;
    const futureDate = new Date();
    futureDate.setDate(futureDate.getDate() + nextOffset);

    if (getDayOfWeek(futureDate) > 4) {
      return; // no weekend
    }

    this.triggerSlide('left', () => {
      this.dayOffset.set(nextOffset);
      this.loading.set(true);
      this.menu.set(null);
      this.updateDisplayDate();
    });
  }

  previousDay() {
    if (this.dayOfWeekNumber() <= 0) {
      return;
    }

    this.triggerSlide('right', () => {
      this.dayOffset.update((value) => value - 1);
      this.loading.set(true);
      this.menu.set(null);
      this.updateDisplayDate();
    });
  }

  async loadMenu(): Promise<void> {
    if (this.menus().length === 0) {
      const snapshot = this.cache.readSnapshot();
      if (snapshot) {
        this.setMenus(snapshot.menus);
        this.expiresAt = snapshot.expiresAt;
        this.lastUpdated.set(snapshot.updatedAt);
        this.scheduleRefresh();
      }
    }

    const shown = this.showMenuFromMemory();

    if (this.menus().length === 0) {
      if (!this.isOnline()) {
        this.offline.set(true);
        this.failMenu(new Error('Offline without a cached menu'));
        return;
      }

      await this.refreshMenus(false);
      return;
    }

    if (this.isFresh()) {
      this.offline.set(!this.isOnline());
      if (!shown) {
        this.failIfNothingShown(this.missingMenuError());
      }
      return;
    }

    if (!this.isOnline()) {
      this.offline.set(true);
      if (!shown) {
        this.failIfNothingShown(this.missingMenuError());
      }
      return;
    }

    if (!this.refreshFailed) {
      await this.refreshMenus(true);
    }
  }

  private async refreshMenus(background: boolean): Promise<void> {
    try {
      const menus = await this.appwrite.getAllMenus();
      if (menus.length === 0) {
        throw new Error('The menu response was empty');
      }

      this.setMenus(menus);
      this.expiresAt = this.cache.writeMenus(menus);
      this.lastUpdated.set(Date.now());
      this.refreshFailed = false;
      this.offline.set(false);
      this.scheduleRefresh();

      if (!this.showMenuFromMemory()) {
        this.failIfNothingShown(this.missingMenuError());
      }
    } catch (error) {
      this.refreshFailed = true;

      // A failed refresh still leaves the previous snapshot readable.
      const snapshot = this.cache.readSnapshot();
      if (snapshot) {
        this.setMenus(snapshot.menus);
        this.expiresAt = snapshot.expiresAt;
        this.lastUpdated.set(snapshot.updatedAt);
        this.offline.set(true);
        if (this.showMenuFromMemory()) {
          return;
        }
      }

      if (!background || this.menu() === null) {
        this.failMenu(error);
      }
    }
  }

  private showMenuFromMemory(): boolean {
    const week = this.menuWeekNumber();
    const day = this.dayOfWeekNumber();
    const menu = this.menus().find((candidate) => candidate.week === week && candidate.day === day);

    if (!menu) {
      return false;
    }

    this.showMenu(menu);
    return true;
  }

  private setMenus(menus: DailyMenu[]): void {
    this.menus.set(menus);
    this.menuDataWarning.set(describeMenuDataIssues(validateMenuData(menus)));
  }

  private showMenu(menu: DailyMenu): void {
    this.menu.set(menu);
    this.coursesCreator.set(buildCourses(menu));
    this.loading.set(false);
    this.error.set(false);
  }

  private failMenu(error: unknown): void {
    console.error('Error fetching menu:', error);
    this.menu.set(null);
    this.coursesCreator.set([]);
    this.loading.set(false);
    this.error.set(true);
  }

  /** Keeps an already visible menu instead of blanking it on a failed refresh. */
  private failIfNothingShown(error: unknown): void {
    if (this.menu() === null) {
      this.failMenu(error);
    }
  }

  private missingMenuError(): Error {
    return new Error(
      `No menu found for week ${this.menuWeekNumber()}, day ${this.dayOfWeekNumber()}`,
    );
  }

  private isFresh(): boolean {
    return this.expiresAt > Date.now();
  }

  /** Refresh automatically at local midnight while the app remains open. */
  private scheduleRefresh(): void {
    if (this.refreshTimeoutId !== null) {
      window.clearTimeout(this.refreshTimeoutId);
    }

    if (this.expiresAt <= 0) {
      return;
    }

    this.refreshTimeoutId = window.setTimeout(
      () => {
        this.refreshFailed = false;
        void this.loadMenu();
      },
      Math.max(0, this.expiresAt - Date.now() + 1000),
    );
  }

  private isOnline(): boolean {
    return typeof navigator === 'undefined' || navigator.onLine !== false;
  }

  handleWeekend() {
    this.weekend.set(this.dayOfWeekNumber() > 4);
  }

  retryLoadMenu(): void {
    this.loading.set(true);
    this.error.set(false);
    this.refreshFailed = false;
    void this.loadMenu();
  }

  dismissSwipeHint() {
    if (!this.showSwipeHint()) {
      return;
    }

    this.cache.writeRaw('swipe-hint-seen', 'true');
    this.showSwipeHint.set(false);
  }
}
