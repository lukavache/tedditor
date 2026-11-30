import { defineTadditorElement } from '@tadditor/dom';
import 'tadditor/style.css';
import './demo.css';
import { initTheme } from './theme';

initTheme();
defineTadditorElement();

const form = document.querySelector<HTMLFormElement>('#element-form');
const element = document.querySelector<HTMLElement>('tadditor-editor');
const submitted = document.querySelector<HTMLElement>('#submitted');
const events = document.querySelector<HTMLElement>('#events');

let changeCount = 0;

element?.addEventListener('tadditor:change', (event) => {
  changeCount += 1;
  const { html } = (event as CustomEvent<{ html: string }>).detail;

  if (events) events.textContent = `${changeCount} change(s)\n${html}`;
});

form?.addEventListener('submit', (event) => {
  event.preventDefault();

  const data = new FormData(form);
  if (submitted) submitted.textContent = String(data.get('content') ?? '');
});

form?.addEventListener('reset', () => {
  if (submitted) submitted.textContent = '';
});
