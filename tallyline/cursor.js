/* The portfolio's cursor circle: follows the pointer and grows over anything clickable. */
(function () {
  if (!window.matchMedia('(hover:hover) and (pointer:fine)').matches || window.matchMedia('(prefers-reduced-motion:reduce)').matches) return;
  const ring = document.createElement('div');
  ring.className = 'custom-cursor'; ring.setAttribute('aria-hidden', 'true'); ring.dataset.active = 'false';
  document.body.appendChild(ring); document.body.classList.add('has-ring');
  document.addEventListener('mousemove', e => {
    ring.style.left = e.clientX + 'px'; ring.style.top = e.clientY + 'px';
    // Pop-ups and form fields keep the normal pointer, so hide the circle there.
    ring.hidden = !!e.target.closest('dialog, input:not([type=file]), select, textarea');
  }, { passive: true });
  document.addEventListener('pointerover', e => { ring.dataset.active = String(!!e.target.closest('a, button, summary, label.file')); });
  document.documentElement.addEventListener('mouseleave', () => { ring.hidden = true; });
})();
