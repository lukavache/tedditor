import { defineEdit2Element } from '@edit2/dom';
import 'edit2/style.css';
import './demo.css';

defineEdit2Element();

const form = document.querySelector<HTMLFormElement>('#element-form');
const element = document.querySelector<HTMLElement>('edit2-editor');
const submitted = document.querySelector<HTMLElement>('#submitted');
const events = document.querySelector<HTMLElement>('#events');

let changeCount = 0;

element?.addEventListener('edit2:change', (event) => {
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
