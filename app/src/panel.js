// A panel over the page as a native modal dialog: the page behind goes inert, Tab stays inside, Escape closes,
// focus moves in on open and goes back to whatever opened it on close.
export function modal(className, { label, labelledby } = {}) {
  const el = document.createElement('dialog'); el.className = `panel ${className}`;
  if (label) el.setAttribute('aria-label', label); if (labelledby) el.setAttribute('aria-labelledby', labelledby);
  document.body.appendChild(el);
  let opener = null;
  el.addEventListener('close', () => { const o = opener; opener = null; if (o?.isConnected) o.focus({ preventScroll: true }); });
  return {
    el,
    get isOpen() { return el.open; },
    // focus: the element to focus once open (a close button or a search field).
    open(focus) { if (!el.open) { opener = document.activeElement; el.showModal(); } focus?.focus({ preventScroll: true }); },
    close() { if (el.open) el.close(); },
  };
}
