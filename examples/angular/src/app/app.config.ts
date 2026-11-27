import { type ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideEdit2 } from '@edit2/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideEdit2({ config: { sourcePreview: true } }),
  ],
};
