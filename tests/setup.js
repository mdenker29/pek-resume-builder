import '@testing-library/jest-dom/vitest';
import { afterEach } from 'vitest';
import { cleanup } from '@testing-library/react';
afterEach(() => { cleanup(); globalThis.localStorage?.clear(); });
// jsdom has no ResizeObserver (used by the scaled page preview)
globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} };

// jsdom has <dialog> but not showModal/close
if (typeof HTMLDialogElement !== 'undefined' && !HTMLDialogElement.prototype.showModal) {
  HTMLDialogElement.prototype.showModal = function showModal() { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function close() { this.removeAttribute('open'); };
}
