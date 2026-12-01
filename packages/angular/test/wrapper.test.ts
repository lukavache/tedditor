import 'zone.js';
import { TestBed } from '@angular/core/testing';
import { FormControl } from '@angular/forms';
import {
  BrowserDynamicTestingModule,
  platformBrowserDynamicTesting,
} from '@angular/platform-browser-dynamic/testing';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { provideTedditor, TedditorAngularEditor } from '../src/public-api';

beforeAll(() => {
  TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting(), {
    teardown: { destroyAfterEach: true },
  });
});

afterEach(() => {
  TestBed.resetTestingModule();
  document.body.replaceChildren();
});

function mount() {
  const fixture = TestBed.createComponent(TedditorAngularEditor);
  fixture.detectChanges();

  const host = fixture.nativeElement as HTMLElement;
  const element = host.querySelector('tedditor-editor') as HTMLElement & {
    value: string;
    getEditor(): unknown;
  };

  return { fixture, host, element, component: fixture.componentInstance };
}

describe('@tedditor/angular', () => {
  it('mounts the custom element and exposes the editor', async () => {
    const { element, component } = mount();

    await vi.waitFor(() => expect(element.querySelector('.td-prosemirror')).not.toBeNull());
    expect(component.getEditor()).not.toBeNull();
    expect(component.elementRef).toBe(element);
  });

  it('implements ControlValueAccessor', async () => {
    const { element, component } = mount();
    const onChange = vi.fn();
    const onTouched = vi.fn();
    component.registerOnChange(onChange);
    component.registerOnTouched(onTouched);

    component.writeValue('<p>Form value</p>');
    await vi.waitFor(() => expect(element.textContent).toContain('Form value'));

    element.dispatchEvent(
      new CustomEvent('tedditor:change', {
        detail: { html: '<p>Typed</p>', json: {} },
        bubbles: true,
        composed: true,
      }),
    );

    expect(onChange).toHaveBeenCalledWith('<p>Typed</p>');
    expect(component.value).toBe('<p>Typed</p>');

    element.dispatchEvent(new CustomEvent('tedditor:blur', { bubbles: true, composed: true }));
    expect(onTouched).toHaveBeenCalled();
  });

  it('applies disabled and required state', async () => {
    const { element, component } = mount();

    component.setDisabledState(true);
    expect(element.disabled).toBe(true);

    component.required = true;
    expect(component.validate(new FormControl(''))).toEqual({ required: true });
    expect(component.validate(new FormControl('<p>Text</p>'))).toBeNull();
  });

  it('applies global config from provideTedditor()', async () => {
    TestBed.configureTestingModule({
      imports: [TedditorAngularEditor],
      providers: [provideTedditor({ config: { theme: 'dark', toolbar: 'minimal' } })],
    });

    const { host } = mount();
    const editor = host.querySelector('.td-editor');
    expect(editor?.getAttribute('data-theme')).toBe('dark');
  });
});
