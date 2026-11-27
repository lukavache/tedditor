import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import {
  EDIT2_GLOBAL_CONFIG,
  type Edit2AngularGlobalConfig,
} from './edit2-angular-editor.component';

/**
 * Provides defaults for every `<edit2-angular-editor>` in an Angular application or standalone
 * component injector.
 *
 * ```ts
 * bootstrapApplication(AppComponent, {
 *   providers: [provideEdit2({ config: { theme: 'dark', toolbar: 'full' } })],
 * });
 * ```
 */
export function provideEdit2(options: Edit2AngularGlobalConfig = {}): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: EDIT2_GLOBAL_CONFIG, useValue: options }]);
}
