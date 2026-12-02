import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { captureInstallPrompt } from './lib/install-prompt-capture';

// Capture Chromium's install prompt as early as possible: it can fire before
// the root component (and PwaInstallService) is initialized.
captureInstallPrompt();

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
