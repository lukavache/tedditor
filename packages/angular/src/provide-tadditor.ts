import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  TADDITOR_GLOBAL_CONFIG,
  type TadditorAngularGlobalConfig,
} from './tadditor-angular-editor.component';

/**
 * Provides defaults for every `<tadditor-angular-editor>` in an Angular application or standalone
 * component injector.
 *
 * ```ts
 * bootstrapApplication(AppComponent, {
 *   providers: [provideTadditor({ config: { theme: 'dark', toolbar: 'full' } })],
 * });
 * ```
 */
export function provideTadditor(options: TadditorAngularGlobalConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: TADDITOR_GLOBAL_CONFIG, useValue: options }]);
}
