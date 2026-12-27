// The memory collection: a grid of every photo in the chosen month, newest first.
// Each memory: { date: Date, from: a name from people.js, url, message }
(() => {
  const $ = id => document.getElementById(id);
  const MONTHS = Array.from({ length: 12 }, (_, m) => new Date(2026, m, 1).toLocaleString('en-US', { month: 'long' }));
  const nameOf = who => MOMMA_PEOPLE[who].name;

  let memories = [];
  let year, month;
  let user = 'alex', sent = false;                  // sent = photos this person took; otherwise the ones they received

  function fill(select, choices, value) {
    select.replaceChildren(...choices.map(([v, name]) => new Option(name, v, false, v === value)));
  }

  // Only months that have photos are offered, plus the current one.
  function monthsIn(y) {
    const now = new Date();
    const found = new Set(memories.filter(m => m.date.getFullYear() === y).map(m => m.date.getMonth()));
    if (y === now.getFullYear()) found.add(now.getMonth());
    return [...found].sort((a, b) => a - b);
  }

  function render() {
    const years = [...new Set([new Date().getFullYear(), ...memories.map(m => m.date.getFullYear())])].sort();
    const months = monthsIn(year);
    if (!months.includes(month)) month = months.at(-1);
    fill($('year'), years.map(y => [y, y]), year);
    fill($('month'), months.map(m => [m, MONTHS[m]]), month);
    $('year-name').textContent = year;
    $('month-name').textContent = MONTHS[month];

    const shown = memories
      .filter(m => m.date.getFullYear() === year && m.date.getMonth() === month && (m.from === user) === sent)
      .sort((a, b) => b.date - a.date);
    const waiting = [];                             // stored photos need an address before they can show
    $('grid').replaceChildren(...shown.map(m => {
      const tile = document.createElement('button');
      const img = new Image();
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = `${nameOf(m.from)}’s photo, ${MONTHS[month]} ${m.date.getDate()}`;
      if (m.url) img.src = m.url;
      else waiting.push([m, img]);
      tile.append(img);
      tile.onclick = () => openPhoto(m, tile);
      return tile;
    }));
    if (waiting.length) MommaCloud.addUrls(waiting.map(([m]) => m)).then(() => { for (const [m, img] of waiting) if (m.url) img.src = m.url; }, () => {});
    $('grid').scrollTop = 0;
    $('grid').hidden = !shown.length;
    $('no-memories').hidden = !!shown.length;
    $('no-memories').textContent = sent ? 'No sent photos yet' : 'No received photos yet';
    $('direction').classList.toggle('sent', sent);
    $('direction').setAttribute('aria-label', sent ? 'Showing sent photos. Switch to received' : 'Showing received photos. Switch to sent');
  }

  // Opening a photo: the card starts exactly on top of its square, then grows to full size.
  const card = MommaCard.create($('memory'));
  const prepareFile = MommaSave($('memory-save'), $('memory-share'));
  const buttons = [...$('memory-buttons').children];
  const viewer = $('viewer'), box = $('opened'), dim = $('dim');
  const behind = [...$('memories').children].filter(e => e !== viewer);
  let openTile = null, moving = [];

  // Where the square is, written as a move and shrink of the full-size card.
  function onTile(tile) {
    const from = tile.getBoundingClientRect(), to = box.getBoundingClientRect();
    const scale = from.width / to.width;
    return { transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${scale})`,
      radius: `${parseFloat(getComputedStyle(tile).borderRadius) / scale}px` };   // so corners look the same size
  }
  const faces = () => [...box.querySelectorAll('.face')];
  const dates = () => [...box.querySelectorAll('.date')];

  function animate(steps, ms) {
    const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : ms;
    moving = steps.map(([el, frames]) => el.animate(frames, { duration: time, easing: 'cubic-bezier(.3, .9, .3, 1)', fill: 'both' }));
    return Promise.all(moving.map(a => a.finished));
  }
  function stopMoving() { for (const a of moving) a.cancel(); moving = []; }

  function openPhoto(m, tile) {
    if (openTile || !m.url) return;
    openTile = tile;
    card.show({ ...m, title: m.from === user ? 'Your photo' : `Photo from ${nameOf(m.from)}` });
    prepareFile(m.full ?? m.url, m.date);
    viewer.hidden = false;
    for (const e of behind) e.inert = true;
    const start = onTile(tile);
    tile.style.visibility = 'hidden';               // it has left the grid
    animate([
      [box, { transform: [start.transform, 'none'] }],
      [dim, { opacity: [0, 1] }],
      ...buttons.map(b => [b, { opacity: [0, 0, 1] }]),
      ...faces().map(f => [f, { borderRadius: [start.radius, getComputedStyle(f).borderRadius] }]),
      ...dates().map(d => [d, { opacity: [0, 0, 1] }]),
    ], 420).then(stopMoving, () => {});             // rejected = closed before it finished opening
    viewer.focus({ preventScroll: true });
  }

  let closing = false;
  async function closePhoto() {
    if (!openTile || closing) return;
    closing = true;
    // Start from wherever things are now, in case it is still growing.
    const now = { box: getComputedStyle(box).transform, dim: getComputedStyle(dim).opacity, buttons: getComputedStyle(buttons[0]).opacity,
      faces: faces().map(f => getComputedStyle(f).borderRadius), dates: dates().map(d => getComputedStyle(d).opacity) };
    stopMoving();
    const grid = $('grid'), edge = parseFloat(getComputedStyle(grid).paddingTop);
    const hiddenBy = grid.getBoundingClientRect().top + edge - openTile.getBoundingClientRect().top;
    if (hiddenBy > 0) grid.scrollTop -= hiddenBy;   // its square was partly scrolled away
    const end = onTile(openTile);
    card.toFront();
    try {
      await animate([
        [box, { transform: [now.box, end.transform] }],
        [dim, { opacity: [now.dim, 0] }],
        ...buttons.map(b => [b, { opacity: [now.buttons, 0, 0] }]),
        ...faces().map((f, i) => [f, { borderRadius: [now.faces[i], end.radius] }]),
        ...dates().map((d, i) => [d, { opacity: [now.dates[i], 0, 0] }]),
      ], 420);
    } catch {}                                      // cancelled by reset()
    if (closing) reset();
  }
  function reset() {
    const tile = openTile;
    openTile = null;
    closing = false;
    stopMoving();
    viewer.hidden = true;
    for (const e of behind) e.inert = false;
    if (tile) { tile.style.visibility = ''; tile.focus({ preventScroll: true }); }
  }
  dim.onclick = closePhoto;
  addEventListener('keydown', e => { if (e.key === 'Escape') closePhoto(); });

  $('month').onchange = e => { month = +e.target.value; render(); };
  $('year').onchange = e => { year = +e.target.value; render(); };

  $('direction').onclick = () => {
    sent = !sent;
    render();
    const grid = $('grid');
    grid.classList.remove('swap');
    void grid.offsetWidth;                          // restart the fade
    grid.classList.add('swap');
  };

  window.MommaMemories = {
    // Always opens on the current month, showing received photos.
    open(who) {
      reset();
      user = who;
      sent = false;
      const now = new Date();
      year = now.getFullYear();
      month = now.getMonth();
      memories = MommaCloud.on ? MommaCloud.photos() : window.previewMemories?.() ?? [];
      render();
    },
  };
})();
