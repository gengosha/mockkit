import { render, type TemplateResult } from 'lit-html'

export function renderElement<T extends Element>(template: TemplateResult): T | null {
  const container = document.createElement('div')
  render(template, container)
  return container.firstElementChild instanceof Element ? (container.firstElementChild as T) : null
}

export function isCheckableInput(note: HTMLElement): note is HTMLInputElement {
  if (!(note instanceof HTMLInputElement)) {
    return false
  }
  return note.type === 'checkbox' || note.type === 'radio'
}
