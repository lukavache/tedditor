import type { Edit2Editor as Edit2EditorInstance } from '@edit2/dom';
import { createApp, h, nextTick, reactive } from 'vue';
import { runWrapperConformanceSuite } from '../../../test/wrapper-conformance';
import { Edit2Editor } from '../src';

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
      render: () => h(Edit2Editor, props),
    });
    app.mount(root);

    const element = root.querySelector('edit2-editor') as HTMLElement & {
      value: string;
      getEditor(): Edit2EditorInstance | null;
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
