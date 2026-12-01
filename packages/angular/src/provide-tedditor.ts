import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  TEDDITOR_GLOBAL_CONFIG,
  type TedditorAngularGlobalConfig,
} from './tedditor-angular-editor.component';

/**
 * Provides defaults for every `<tedditor-angular-editor>` in an Angular application or standalone
 * component injector.
 *
 * ```ts
 * bootstrapApplication(AppComponent, {
 *   providers: [provideTedditor({ config: { theme: 'dark', toolbar: 'full' } })],
 * });
 * ```
 */
export function provideTedditor(options: TedditorAngularGlobalConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: TEDDITOR_GLOBAL_CONFIG, useValue: options }]);
}
