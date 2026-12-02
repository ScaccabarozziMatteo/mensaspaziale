import { ChangeDetectionStrategy, Component, inject, OnInit } from '@angular/core';
import { PwaInstallService } from '../../lib/pwa-install';

@Component({
  selector: 'app-pwa-install-prompt',
  templateUrl: './pwa-install-prompt.component.html',
  styleUrl: './pwa-install-prompt.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { display: 'block' },
})
export class PwaInstallPromptComponent implements OnInit {
  readonly install = inject(PwaInstallService);

  ngOnInit(): void {
    this.install.init();
  }

  async installApp(): Promise<void> {
    await this.install.promptInstall();
  }

  dismiss(): void {
    this.install.dismiss();
  }
}
