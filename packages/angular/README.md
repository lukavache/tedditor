# @tedditor/angular

Angular standalone component for `<tedditor-editor>` from
[Tedditor](https://github.com/lukavache/tedditor). Implements `ControlValueAccessor` and
`Validator`, so `ngModel` and reactive forms work without adapters.

## Install

```sh
npm install @tedditor/angular@beta @tedditor/dom@beta @angular/core @angular/forms
```

## Usage

```ts
import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TedditorAngularEditor } from '@tedditor/angular';
import '@tedditor/dom/style.css';

@Component({
  selector: 'app-article-body',
  standalone: true,
  imports: [FormsModule, TedditorAngularEditor],
  template: `
    <tedditor-angular-editor
      name="content"
      [(ngModel)]="html"
      toolbar="full"
      ariaLabel="Article body"
    />
  `,
})
export class ArticleBodyComponent {
  html = '<p>Hello</p>';
}
```

Use `provideTedditor({ config, fileManager })` to supply app-wide defaults. Typing runs outside
Angular's zone, and the component is SSR-safe.

## Links

- [Getting started](https://github.com/lukavache/tedditor/blob/main/docs/getting-started.md)

MIT licensed.
