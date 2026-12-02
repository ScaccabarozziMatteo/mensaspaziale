import { describe, expect, it, beforeEach, vi } from 'vitest';
import { signal, WritableSignal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PwaInstallService } from '../../lib/pwa-install';
import { PwaInstallPromptComponent } from './pwa-install-prompt.component';

describe('PwaInstallPromptComponent', () => {
  let fixture: ComponentFixture<PwaInstallPromptComponent>;
  let component: PwaInstallPromptComponent;
  let install: {
    visible: WritableSignal<boolean>;
    canInstall: WritableSignal<boolean>;
    init: ReturnType<typeof vi.fn>;
    promptInstall: ReturnType<typeof vi.fn>;
    dismiss: ReturnType<typeof vi.fn>;
  };

  beforeEach(async () => {
    install = {
      visible: signal(false),
      canInstall: signal(false),
      init: vi.fn(),
      promptInstall: vi.fn().mockResolvedValue('accepted'),
      dismiss: vi.fn(),
    };

    await TestBed.configureTestingModule({
      imports: [PwaInstallPromptComponent],
      providers: [{ provide: PwaInstallService, useValue: install }],
    }).compileComponents();

    fixture = TestBed.createComponent(PwaInstallPromptComponent);
    component = fixture.componentInstance;
  });

  it('initializes the install service', () => {
    fixture.detectChanges();

    expect(install.init).toHaveBeenCalledOnce();
  });

  it('renders nothing while the invite is hidden', () => {
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.install-banner')).toBeNull();
  });

  it('shows the install button and opens the native prompt', async () => {
    install.visible.set(true);
    install.canInstall.set(true);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('.install-button') as HTMLButtonElement;
    expect(button.textContent).toContain('Installa');

    button.click();
    await Promise.resolve();

    expect(install.promptInstall).toHaveBeenCalledOnce();
  });

  it('shows iOS instructions when the native prompt is unavailable', () => {
    install.visible.set(true);
    install.canInstall.set(false);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.install-button')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Aggiungi alla Home');
  });

  it('dismisses the invite', () => {
    install.visible.set(true);
    fixture.detectChanges();

    const dismiss = fixture.nativeElement.querySelector('.install-dismiss') as HTMLButtonElement;
    dismiss.click();

    expect(install.dismiss).toHaveBeenCalledOnce();
  });

  it('exposes the injected service to the template', () => {
    expect(component.install).toBe(install as unknown as PwaInstallService);
  });
});
