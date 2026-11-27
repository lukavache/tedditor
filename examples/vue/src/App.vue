<script setup lang="ts">
import type { Edit2Config } from '@edit2/dom';
import type { FileManagerAdapter } from '@edit2/file-manager';
import { readFileAsDataUrl } from '@edit2/file-manager';
import { Edit2Editor } from '@edit2/vue';
import { computed, ref } from 'vue';

const initialHtml = `
  <h1>Launch notes</h1>
  <p>Edit2 keeps the HTML clean while giving editors the controls they expect. Try the toolbar, insert a table, or upload an image.</p>
  <p><span data-e2-highlight="yellow">Custom colors</span> and <span data-e2-color="blue">named palette tokens</span> both round-trip through the document.</p>
  <ul data-e2-task-list="true">
    <li data-e2-checked="true"><p>Vue wrapper</p></li>
    <li data-e2-checked="true"><p>v-model two-way binding</p></li>
    <li data-e2-checked="false"><p>Ship the article</p></li>
  </ul>
`;

// Stand-in for a real upload endpoint. It reports progress and returns a data URL so the example
// runs without a backend.
const fileManager: FileManagerAdapter = {
  async upload(file, { onProgress } = {}) {
    const total = file.size || 1;
    for (const percent of [25, 60, 100]) {
      await new Promise((resolve) => setTimeout(resolve, 150));
      onProgress?.({ loaded: Math.round((total * percent) / 100), total, percent });
    }

    return {
      id: crypto.randomUUID(),
      name: file.name,
      url: await readFileAsDataUrl(file),
      mime: file.type,
      size: file.size,
    };
  },
};

const html = ref(initialHtml);
const title = ref('Launch notes');
const theme = ref<'light' | 'dark'>('light');
const readOnly = ref(false);
const saved = ref<string | null>(null);

const config = computed<Partial<Edit2Config>>(() => ({
  sourcePreview: true,
  theme: theme.value,
}));

function save(): void {
  saved.value = new Date().toLocaleTimeString();
}
</script>

<template>
  <main class="page">
    <header class="hero">
      <p class="eyebrow">Edit2 · Vue</p>
      <h1>Article editor</h1>
      <p class="lede">
        A <code>v-model</code> bound <code>@edit2/vue</code> editor inside a typical CMS form,
        including a custom upload adapter and live HTML output.
      </p>
    </header>

    <section class="card">
      <div class="row">
        <label class="field">
          <span>Title</span>
          <input v-model="title" />
        </label>

        <div class="controls">
          <button type="button" @click="readOnly = !readOnly">
            {{ readOnly ? 'Enable editing' : 'Read only' }}
          </button>
          <button type="button" @click="theme = theme === 'light' ? 'dark' : 'light'">
            {{ theme === 'light' ? 'Dark theme' : 'Light theme' }}
          </button>
          <button type="button" class="primary" @click="save">Save article</button>
        </div>
      </div>

      <Edit2Editor
        v-model="html"
        :config="config"
        :read-only="readOnly"
        :file-manager="fileManager"
        toolbar="full"
        aria-label="Article body"
        placeholder="Write the article…"
      />

      <p v-if="saved" class="status">Saved at {{ saved }}</p>
    </section>

    <section class="card">
      <div class="row">
        <h2>HTML output</h2>
        <span class="badge">{{ html.length.toLocaleString() }} chars</span>
      </div>
      <pre class="output">{{ html }}</pre>
    </section>
  </main>
</template>
