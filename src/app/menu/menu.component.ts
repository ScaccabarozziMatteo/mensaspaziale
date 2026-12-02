import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  inject,
  OnInit,
  PLATFORM_ID,
  signal,
  ChangeDetectionStrategy,
} from '@angular/core';
import { Renderer2 } from '@angular/core';
import { AppwriteService } from '../../lib/appwrite';
import { MenuCacheService } from '../../lib/menu-cache';
import { buildCourses, CourseSection } from '../../lib/menu-courses';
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

  dayOffset = signal(0);
  displayDate = signal(new Date());

  readonly menuWeekNumber = signal(0);
  readonly dayOfWeekNumber = signal(0);

  readonly menuSeason = menuCycle.season;

  readonly isMobile = signal(false);
  slideDirection = signal<'left' | 'right' | null>(null);
  showSwipeHint = signal(false);

  readonly coursesCreator = signal<CourseSection[]>([]);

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

    this.destroyRef.onDestroy(() => {
      unlistenResize();
      unlistenKeys();
    });
  }

  ngOnInit(): void {
    if (isPlatformBrowser(this.platformId)) {
      this.cache.pruneExpiredMenus();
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
      this.loadMenu();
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

  async loadMenu() {
    const cacheKey = this.cache.menuKey(this.menuWeekNumber(), this.dayOfWeekNumber());

    try {
      const cached = this.cache.readMenu(cacheKey);
      if (cached) {
        this.showMenu(cached);
        return;
      }

      this.cache.remove(cacheKey);

      const value = await this.appwrite.getMenu(this.menuWeekNumber(), this.dayOfWeekNumber());
      if (!value) {
        throw new Error(
          `No menu found for week ${this.menuWeekNumber()}, day ${this.dayOfWeekNumber()}`,
        );
      }

      this.showMenu(value);
      this.cache.writeMenu(cacheKey, value);
    } catch (err) {
      console.error('Error fetching menu:', err);
      this.menu.set(null);
      this.coursesCreator.set([]);
      this.loading.set(false);
      this.error.set(true);
    }
  }

  private showMenu(menu: DailyMenu): void {
    this.menu.set(menu);
    this.coursesCreator.set(buildCourses(menu));
    this.loading.set(false);
    this.error.set(false);
  }

  handleWeekend() {
    this.weekend.set(this.dayOfWeekNumber() > 4);
  }

  retryLoadMenu(): void {
    this.loading.set(true);
    this.error.set(false);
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
