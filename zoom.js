// Pinch a photo to zoom it. A copy of the photo lifts off the card and follows the fingers,
// over everything else, which stays still. Letting go puts it back.
// Works with two fingers on a phone, or a trackpad pinch on a computer.
window.MommaZoom = (flip, { canZoom, onPinch }) => {
  const MOST = 6;
  const phone = document.getElementById('phone');
  const photo = flip.querySelector('.front img');
  const fingers = new Map();                        // every finger on the screen: id -> { x, y, onCard }
  let zoom = null;                                  // { copy, box, x, y, apart, scale, dx, dy }
  let pinching = false, idle;

  // Where the card rests, even if it is partly turned.
  function restingBox() {
    const parent = flip.offsetParent.getBoundingClientRect();
    return { left: parent.left + flip.offsetLeft, top: parent.top + flip.offsetTop, width: flip.offsetWidth, height: flip.offsetHeight };
  }

  function lift(x, y, apart) {
    if (zoom) putDown();
    const box = restingBox(), screen = phone.getBoundingClientRect();
    const copy = new Image();
    copy.src = photo.src;
    copy.alt = '';
    copy.className = 'zoomed';
    copy.style.cssText = `left:${box.left - screen.left}px;top:${box.top - screen.top}px;width:${box.width}px;height:${box.height}px`;
    phone.append(copy);
    zoom = { copy, box, x, y, apart, scale: 1, dx: 0, dy: 0, corner: parseFloat(getComputedStyle(photo.parentElement).borderRadius) };
    move(x, y, 1);
    flip.style.opacity = 0;                         // the photo has left the card
  }

  // Keep the spot that was first pinched underneath the fingers.
  function move(x, y, scale) {
    const z = zoom;
    z.scale = Math.max(1, Math.min(MOST, scale));
    z.dx = x - z.box.left - z.scale * (z.x - z.box.left);
    z.dy = y - z.box.top - z.scale * (z.y - z.box.top);
    z.copy.style.transform = `translate(${z.dx}px, ${z.dy}px) scale(${z.scale})`;
    z.copy.style.borderRadius = `${z.corner / z.scale}px`;
  }

  function putDown() {
    zoom.copy.remove();
    zoom = null;
    flip.style.opacity = '';
  }

  function release() {
    const z = zoom;
    if (!z || z.returning) return;
    z.returning = true;
    const time = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : 320;
    z.copy.animate({ transform: [z.copy.style.transform, 'none'], borderRadius: [z.copy.style.borderRadius, `${z.corner}px`] },
      { duration: time, easing: 'cubic-bezier(.3, .9, .3, 1)', fill: 'forwards' }).onfinish = () => {
      if (zoom !== z) return;                       // already pinched again
      putDown();
      for (const d of flip.querySelectorAll('.date')) d.animate({ opacity: [0, 1] }, 200);
    };
  }

  const between = () => {
    const [a, b] = [...fingers.values()];
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, apart: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) };
  };

  addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse') return;
    if (e.isPrimary) fingers.clear();               // a fresh touch: forget any finger whose end was missed
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, onCard: flip.contains(e.target) });
    if (fingers.size !== 2 || ![...fingers.values()].some(f => f.onCard)) return;
    onPinch();                                      // two fingers never flip the card
    if (!canZoom()) return;
    const m = between();
    lift(m.x, m.y, m.apart);
    pinching = true;
  }, true);

  addEventListener('pointermove', e => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    f.x = e.clientX;
    f.y = e.clientY;
    if (!pinching) return;
    const m = between();
    move(m.x, m.y, m.apart / zoom.apart);
  }, true);

  function lifted(e) {
    if (!fingers.delete(e.pointerId) || !pinching) return;
    pinching = false;
    release();
  }
  addEventListener('pointerup', lifted, true);
  addEventListener('pointercancel', lifted, true);

  // A trackpad pinch arrives as scrolling with Ctrl held. It has no "let go", so a short pause ends it.
  flip.addEventListener('wheel', e => {
    if (!e.ctrlKey) return;
    e.preventDefault();
    if (!canZoom() || pinching) return;
    onPinch();
    if (!zoom || zoom.returning) lift(e.clientX, e.clientY, 1);
    move(zoom.x, zoom.y, zoom.scale * Math.exp(-e.deltaY * 0.01));
    clearTimeout(idle);
    idle = setTimeout(release, 600);
  }, { passive: false });

  // Stop Safari from zooming the whole page instead.
  for (const type of ['gesturestart', 'gesturechange']) flip.addEventListener(type, e => e.preventDefault());
};
