import type { TadditorEditor as TadditorEditorInstance } from '@tadditor/dom';
import { createApp, h, nextTick, reactive } from 'vue';
import { runWrapperConformanceSuite } from '../../../test/wrapper-conformance';
import { TadditorEditor } from '../src';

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
      render: () => h(TadditorEditor, props),
    });
    app.mount(root);

    const element = root.querySelector('tadditor-editor') as HTMLElement & {
      value: string;
      getEditor(): TadditorEditorInstance | null;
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
