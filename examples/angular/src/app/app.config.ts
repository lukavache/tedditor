import { type ApplicationConfig, provideZoneChangeDetection } from '@angular/core';
import { provideTadditor } from '@tadditor/angular';

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideTadditor({ config: { sourcePreview: true } }),
  ],
};
