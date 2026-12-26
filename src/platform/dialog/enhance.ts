function closeDialog(this: HTMLButtonElement) {
  this.closest('dialog')?.close();
}

/** Call once from the page module after the static links and dialogs have parsed. */
export function enhanceDialogs() {
  if (typeof HTMLDialogElement === 'undefined') return;

  for (const link of document.querySelectorAll<HTMLAnchorElement>(
    'a[href][data-dialog]:not([target], [download])',
  )) {
    const dialog = document.getElementById(link.dataset.dialog ?? '');
    if (!(dialog instanceof HTMLDialogElement) || typeof dialog.showModal !== 'function') continue;
    const close = dialog.querySelector<HTMLButtonElement>('button[data-close]:enabled');
    if (!close || typeof dialog.close !== 'function') continue;

    close.addEventListener('click', closeDialog);
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey
      )
        return;

      // Remember the actual opener even on platforms that don't focus links on click.
      link.focus({ preventScroll: true });
      try {
        dialog.showModal();
      } catch {
        // A failed show must still follow the original link.
        return;
      }
      if (!dialog.open) return;
      event.preventDefault();
      dialog.scrollTop = 0;
    });
  }
}
