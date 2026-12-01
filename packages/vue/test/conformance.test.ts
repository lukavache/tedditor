import type { TedditorEditor as TedditorEditorInstance } from '@tedditor/dom';
import { createApp, h, nextTick, reactive } from 'vue';
import { runWrapperConformanceSuite } from '../../../test/wrapper-conformance';
import { TedditorEditor } from '../src';

runWrapperConformanceSuite({
  name: 'vue',
  mount({ html, readOnly, config, ariaLabel, onChange }) {
    const root = document.createElement('div');
    document.body.append(root);

    const props = reactive<Record<string, unknown>>({
      modelValue: html ?? '',
      readOnly: readOnly ?? false,
      config,
      ariaLabel,
      onChange,
    });

    const app = createApp({
      render: () => h(TedditorEditor, props),
    });
    app.mount(root);

    const element = root.querySelector('tedditor-editor') as HTMLElement & {
      value: string;
      getEditor(): TedditorEditorInstance | null;
    };

    return {
      root,
      element,
      async setValue(next) {
        props.modelValue = next;
        await nextTick();
      },
      async setReadOnly(next) {
        props.readOnly = next;
        await nextTick();
      },
      unmount() {
        app.unmount();
      },
    };
  },
});
