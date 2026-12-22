// The brush page: tap a color and the background changes right away.
(() => {
  const $ = id => document.getElementById(id);
  const colors = $('colors');

  function mark(id) {
    for (const b of colors.children) b.setAttribute('aria-pressed', b.dataset.id === id);
    $('theme-name').textContent = THEMES.find(t => t.id === id).name;
  }

  for (const t of THEMES) {
    const b = document.createElement('button');
    const c = t.dot || [2, 1, 3, 4, 5].map(i => t.colors[i]);
    b.dataset.id = t.id;
    b.setAttribute('aria-label', t.name);
    b.style.background = `linear-gradient(135deg, ${c.join(', ')}) border-box`;
    b.onclick = () => mark(window.MommaBackground ? MommaBackground.setTheme(t.id) : t.id);
    colors.append(b);
  }
  mark(window.MommaBackground ? MommaBackground.current : 'rainbow');
})();
