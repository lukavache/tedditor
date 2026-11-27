import { runWrapperConformanceSuite } from '../../../test/wrapper-conformance';
import { defineEdit2Element, type Edit2EditorElement } from '../src';

defineEdit2Element();

runWrapperConformanceSuite({
  name: 'custom element',
  mount({ html, readOnly, config, ariaLabel, onChange }) {
    const root = document.createElement('div');
    document.body.append(root);

    const element = document.createElement('edit2-editor') as Edit2EditorElement;

    if (ariaLabel) element.setAttribute('aria-label', ariaLabel);
    if (readOnly) element.setAttribute('readonly', '');
    if (config) element.config = config;
    if (html != null) element.value = html;

    if (onChange) {
      element.addEventListener('edit2:change', (event) => {
        onChange((event as CustomEvent<{ html: string }>).detail.html);
      });
    }

    root.append(element);

    return {
      root,
      element,
      setValue(next) {
        element.value = next;
      },
      setReadOnly(next) {
        element.readOnly = next;
      },
      unmount() {
        element.remove();
      },
    };
  },
});
