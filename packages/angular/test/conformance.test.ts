import 'zone.js';
import { TestBed } from '@angular/core/testing';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import type { Edit2Editor as Edit2EditorInstance } from '@edit2/dom';
import { afterEach, beforeAll } from 'vitest';
import { runWrapperConformanceSuite } from '../../../test/wrapper-conformance';
import { Edit2AngularEditor } from '../src/public-api';

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting(), {
    teardown: { destroyAfterEach: true },
  });
});

afterEach(() => {
  TestBed.resetTestingModule();
});

runWrapperConformanceSuite({
  name: 'angular',
  mount({ html, readOnly, config, ariaLabel, onChange }) {
    const fixture = TestBed.createComponent(Edit2AngularEditor);
    const component = fixture.componentInstance;

    if (html != null) component.value = html;
    if (readOnly != null) component.readOnly = readOnly;
    if (config) component.config = config;
    if (ariaLabel) component.ariaLabel = ariaLabel;
    if (onChange) component.valueChange.subscribe(onChange);

    fixture.detectChanges();

    const element = component.elementRef as
      | (HTMLElement & {
          value: string;
          getEditor(): Edit2EditorInstance | null;
        })
      | null;

    if (!element) throw new Error('Angular wrapper did not mount the custom element.');

    return {
      root: fixture.nativeElement as HTMLElement,
      element,
      setValue(next) {
        component.writeValue(next);
      },
      setReadOnly(next) {
        fixture.componentRef.setInput('readOnly', next);
        fixture.detectChanges();
      },
      unmount() {
        fixture.destroy();
      },
    };
  },
});
