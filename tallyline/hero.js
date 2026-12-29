/* Interactive cash flow chart in the website hero. The figures are examples. */
(function () {
  const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const sets = {
    business: { in: [27700, 28900, 27100, 33200, 32100, 33700], out: [11700, 11450, 11500, 11500, 11400, 11550] },
    personal: { in: [32000, 32000, 34500, 32000, 33200, 41000], out: [27400, 25900, 29800, 26100, 27700, 33500] }
  };
  let set = 'business', pick = 5;
  const $ = id => document.getElementById(id), rand = n => (n < 0 ? '−R ' : 'R ') + Math.abs(n).toLocaleString('en-ZA');
  const bars = $('f-bars');
  bars.innerHTML = months.map((m, i) => `<button type="button" data-i="${i}"><span><i class="in"></i><i class="out"></i></span>${m}</button>`).join('');
  function draw() {
    const d = sets[set], max = Math.max(...d.in, ...d.out);
    [...bars.children].forEach((b, i) => {
      b.querySelector('.in').style.height = d.in[i] / max * 100 + '%';
      b.querySelector('.out').style.height = d.out[i] / max * 100 + '%';
      b.setAttribute('aria-pressed', String(i === pick));
      b.setAttribute('aria-label', `${months[i]}: income ${rand(d.in[i])}, expenses ${rand(d.out[i])}`);
    });
    const net = d.in[pick] - d.out[pick];
    $('f-in').textContent = rand(d.in[pick]); $('f-out').textContent = rand(d.out[pick]); $('f-net').textContent = rand(net);
    $('f-note').textContent = `In ${months[pick]}, ${Math.round(net / d.in[pick] * 100)}% of income was left after expenses.`;
  }
  const choose = e => { const b = e.target.closest('button[data-i]'); if (b) { pick = +b.dataset.i; draw(); } };
  for (const type of ['pointerover', 'click', 'focusin']) bars.addEventListener(type, choose);
  document.querySelectorAll('[data-set]').forEach(b => b.onclick = () => {
    set = b.dataset.set; document.querySelectorAll('[data-set]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); draw();
  });
  draw();

  // Fit the full-size dashboard into its frame without reflowing it.
  const shot = $('preview');
  const fit = () => { const w = shot.parentElement.clientWidth; if (w) shot.style.zoom = Math.min(1, w / 1180); };
  if ('ResizeObserver' in window) new ResizeObserver(fit).observe(shot.parentElement); else window.addEventListener('resize', fit);
  fit();

  // Links to the dashboard glide to it and centre the whole frame on screen.
  document.querySelectorAll('a[href="#dashboard"]').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const frame = shot.parentElement;
    let top = 0;   // offsetTop ignores the rise-in animation, so the landing spot is exact
    for (let el = frame; el; el = el.offsetParent) top += el.offsetTop;
    const gap = Math.max(16, (window.innerHeight - frame.offsetHeight) / 2);
    const calm = window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    window.scrollTo({ top: top - gap, behavior: calm ? 'auto' : 'smooth' });
  }));

  // Sections rise into view, as on the portfolio.
  if (!window.matchMedia('(prefers-reduced-motion:reduce)').matches && 'IntersectionObserver' in window) {
    const seen = new IntersectionObserver(list => list.forEach(x => {
      if (!x.isIntersecting) return;
      x.target.animate([{ opacity: 0, transform: 'translateY(38px)' }, { opacity: 1, transform: 'none' }], { duration: 850, easing: 'cubic-bezier(.2,.7,.2,1)' });
      seen.unobserve(x.target);
    }), { threshold: 0.12 });
    document.querySelectorAll('.rise, .reveal-up').forEach(el => seen.observe(el));
  }
})();
