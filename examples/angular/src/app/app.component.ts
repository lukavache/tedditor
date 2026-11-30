import { Component } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TadditorAngularEditor } from '@tadditor/angular';
import type { TadditorConfig } from '@tadditor/dom';
import type { FileManagerAdapter } from '@tadditor/file-manager';
import { readFileAsDataUrl } from '@tadditor/file-manager';

const initialHtml = `
  <h1>Launch notes</h1>
  <p>Tadditor keeps the HTML clean while giving editors the controls they expect. Try the toolbar, insert a table, or upload an image.</p>
  <p><span data-td-highlight="yellow">Custom colors</span> and <span data-td-color="blue">named palette tokens</span> both round-trip through the document.</p>
  <ul data-td-task-list="true">
    <li data-td-checked="true"><p>Angular wrapper</p></li>
    <li data-td-checked="true"><p>ControlValueAccessor + ngModel</p></li>
    <li data-td-checked="false"><p>Ship the article</p></li>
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

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [FormsModule, TadditorAngularEditor],
  templateUrl: './app.component.html',
  styleUrl: './app.component.css',
})
export class AppComponent {
  readonly fileManager = fileManager;
  readonly config: Partial<TadditorConfig> = { sourcePreview: true };

  title = 'Launch notes';
  html = initialHtml;
  theme: 'light' | 'dark' = 'light';
  readOnly = false;
  saved: string | null = null;

  save(): void {
    this.saved = new Date().toLocaleTimeString();
  }
}
