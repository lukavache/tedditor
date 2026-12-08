# @tedditor/vue

Vue 3 wrapper for the `<tedditor-editor>` custom element from
[Tedditor](https://github.com/lukavache/tedditor).

## Install

```sh
npm install @tedditor/vue@beta @tedditor/dom@beta vue
```

## Usage

```vue
<script setup lang="ts">
import { ref } from 'vue';
import { TedditorEditor } from '@tedditor/vue';
import '@tedditor/dom/style.css';

const html = ref('<p>Hello</p>');
</script>

<template>
  <TedditorEditor v-model="html" toolbar="full" aria-label="Article body" />
</template>
```

The component exposes `getEditor()`, `focus()` and `element` through a template ref. It works in
SSR/Nuxt and cleans up on unmount.

## Links

- [Getting started](https://github.com/lukavache/tedditor/blob/main/docs/getting-started.md)

MIT licensed.
