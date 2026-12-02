import { runWrapperConformanceSuite } from '../../../test/wrapper-conformance';
import { defineTedditorElement, type TedditorEditorElement } from '../src';

defineTedditorElement();

runWrapperConformanceSuite({
  name: 'custom element',
  mount({ html, readOnly, config, ariaLabel, onChange }) {
    const root = document.createElement('div');
    document.body.append(root);

    const element = document.createElement('tedditor-editor') as TedditorEditorElement;

    if (ariaLabel) element.setAttribute('aria-label', ariaLabel);
    if (readOnly) element.setAttribute('readonly', '');
    if (config) element.config = config;
    if (html != null) element.value = html;

    if (onChange) {
      element.addEventListener('tedditor:change', (event) => {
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
