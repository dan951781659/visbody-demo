(() => {
  const send = key => parent.postMessage({deckKey:key}, '*');
  addEventListener('keydown', e => {
    if (e.key !== 'Escape' && e.target.closest?.('input,textarea,select,[contenteditable]')) return;
    if (['Escape','ArrowLeft','ArrowRight','PageUp','PageDown','o','p','n'].includes(e.key)) {
      e.stopImmediatePropagation();
      e.preventDefault();
      send(e.key);
    }
  },true);
  const ready = setInterval(() => {
    if (document.querySelector('.tab-content, .wh-app, .example, flutter-view canvas, flt-glass-pane') ||
        document.querySelector('flutter-view')?.shadowRoot?.querySelector('canvas')) {
      clearInterval(ready);
      send('ready');
    }
  },200);
  window.addEventListener('flutter-first-frame',()=>{clearInterval(ready);send('ready')});
})();
