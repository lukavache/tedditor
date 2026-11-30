import type { TadditorConfig } from '@tadditor/dom';
import {
  defineTadditorElement,
  type TadditorEditor as TadditorEditorInstance,
} from '@tadditor/dom';
import type { FileManagerAdapter } from '@tadditor/file-manager';
import { defineComponent, h, onBeforeUnmount, onMounted, type PropType, ref, watch } from 'vue';

defineTadditorElement();

interface TadditorElementLike extends HTMLElement {
  value: string;
  readOnly: boolean;
  config: Partial<TadditorConfig> | null;
  getEditor(): TadditorEditorInstance | null;
  setFileManager?(adapter: FileManagerAdapter | null): void;
}

export interface TadditorEditorExposed {
  /** The underlying `TadditorEditor` instance, or `null` before mount. */
  getEditor(): TadditorEditorInstance | null;
  focus(): void;
  /** The host custom element. */
  element: HTMLElement | null;
}

export const TadditorEditor = defineComponent({
  name: 'TadditorEditor',
  props: {
    /** Controlled HTML value; use with `v-model`. */
    modelValue: { type: String, default: undefined },
    /** Initial HTML for uncontrolled usage. */
    defaultValue: { type: String, default: undefined },
    placeholder: { type: String, default: undefined },
    toolbar: {
      type: [String, Boolean] as PropType<'full' | 'minimal' | false>,
      default: 'full',
    },
    theme: { type: String as PropType<'light' | 'dark' | 'auto'>, default: undefined },
    readOnly: { type: Boolean, default: false },
    sourceMode: { type: Boolean, default: undefined },
    sourcePreview: { type: Boolean, default: undefined },
    ariaLabel: { type: String, default: undefined },
    name: { type: String, default: undefined },
    /** Extra options merged into the element config. */
    config: { type: Object as PropType<Partial<TadditorConfig>>, default: undefined },
    /** Upload/browse adapter. Applied through the element property, not an attribute. */
    fileManager: { type: Object as PropType<FileManagerAdapter>, default: undefined },
  },
  emits: {
    'update:modelValue': (_html: string) => true,
    change: (_html: string) => true,
    ready: (_editor: TadditorEditorInstance) => true,
  },
  setup(props, { emit, expose }) {
    const host = ref<TadditorElementLike | null>(null);
    let cleanup: Array<() => void> = [];

    const syncValue = (): void => {
      const element = host.value;
      if (!element) return;

      const next = props.modelValue ?? props.defaultValue;
      if (next !== undefined && element.value !== next) element.value = next;
    };

    onMounted(() => {
      const element = host.value;
      if (!element) return;

      const onChange = (event: Event): void => {
        const html = (event as CustomEvent<{ html: string }>).detail.html;
        emit('update:modelValue', html);
        emit('change', html);
      };
      const onReady = (event: Event): void => {
        emit('ready', (event as CustomEvent<{ editor: TadditorEditorInstance }>).detail.editor);
      };

      element.addEventListener('tadditor:change', onChange);
      element.addEventListener('tadditor:ready', onReady);
      cleanup = [
        () => element.removeEventListener('tadditor:change', onChange),
        () => element.removeEventListener('tadditor:ready', onReady),
      ];

      syncValue();
      element.setFileManager?.(props.fileManager ?? null);
      if (props.config) element.config = props.config;
    });

    onBeforeUnmount(() => {
      for (const dispose of cleanup) dispose();
      cleanup = [];
    });

    watch(() => props.modelValue, syncValue);
    watch(
      () => props.readOnly,
      (value) => {
        if (host.value) host.value.readOnly = value;
      },
    );
    watch(
      () => props.fileManager,
      (adapter) => host.value?.setFileManager?.(adapter ?? null),
    );
    watch(
      () => props.config,
      (config) => {
        if (host.value) host.value.config = config ?? null;
      },
    );

    expose({
      getEditor: () => host.value?.getEditor() ?? null,
      focus: () => host.value?.focus(),
      get element() {
        return host.value;
      },
    } satisfies TadditorEditorExposed);

    return () =>
      h('tadditor-editor', {
        ref: host,
        name: props.name,
        value: props.modelValue ?? props.defaultValue,
        placeholder: props.placeholder,
        toolbar: props.toolbar === false ? 'none' : props.toolbar,
        theme: props.theme,
        readonly: props.readOnly ? '' : undefined,
        'source-mode': props.sourceMode === false ? 'false' : undefined,
        'source-preview': props.sourcePreview === false ? 'false' : undefined,
        'aria-label': props.ariaLabel,
      });
  },
});

export default TadditorEditor;
