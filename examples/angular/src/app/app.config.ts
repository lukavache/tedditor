import { type ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideTedditor } from '@tedditor/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideTedditor({ config: { sourcePreview: true } }),
  ],
};
