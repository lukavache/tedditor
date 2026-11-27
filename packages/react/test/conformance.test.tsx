import type { Edit2Editor as Edit2EditorInstance } from '@edit2/dom';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { runWrapperConformanceSuite } from '../../../test/wrapper-conformance';
import { Edit2Editor } from '../src';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

runWrapperConformanceSuite({
  name: 'react',
  mount({ html, readOnly, config, ariaLabel, onChange }) {
    const container = document.createElement('div');
    document.body.append(container);

    const root: Root = createRoot(container);
    let value = html ?? '';
    let isReadOnly = readOnly ?? false;

    const render = (): void => {
      act(() => {
        root.render(
          <Edit2Editor
            value={value}
            readOnly={isReadOnly}
            config={config}
            ariaLabel={ariaLabel}
            onChange={onChange}
          />,
        );
      });
    };

    render();

    const element = container.querySelector('edit2-editor') as HTMLElement & {
      value: string;
      getEditor(): Edit2EditorInstance | null;
    };

    return {
      root: container,
      element,
      setValue(next) {
        value = next;
        render();
      },
      setReadOnly(next) {
        isReadOnly = next;
        render();
      },
      unmount() {
        act(() => root.unmount());
      },
    };
  },
});
