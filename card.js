// A photo card with the message on the back. Swipe left or right (or tap) to turn it over.
// Used by the received screen and by opened memories.
window.MommaCard = (() => {
  // "Dec 21st, 2026"
  function formatDate(d) {
    const n = d.getDate();
    const end = n > 10 && n < 14 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th';
    return `${d.toLocaleString('en-US', { month: 'short' })} ${n}${end}, ${d.getFullYear()}`;
  }

  function create(flip) {
    let words = '', name = 'Photo';
    let turn = 0;                                   // degrees; every 180 shows the other side
    const setTurn = deg => flip.style.setProperty('--turn', `${deg}deg`);
    const onBack = () => turn % 360 !== 0;
    function label() {
      flip.setAttribute('aria-label', !words ? name
        : onBack() ? `Message: ${words}. Swipe or tap to see the photo` : `${name}. Swipe or tap to read the message`);
    }
    function flipBy(direction) {                    // 1 = to the right, -1 = to the left
      setTurn(turn += 180 * direction);
      label();
    }

    // Swiping turns the card with the finger, then finishes the flip that way.
    let drag = null, swiped = false;
    flip.onpointerdown = e => {
      if (!words || !e.isPrimary || e.button) return;             // no message: nothing on the back
      flip.classList.remove('peek');
      swiped = false;
      drag = { id: e.pointerId, x: e.clientX, dx: 0, lastX: e.clientX, lastT: e.timeStamp, speed: 0 };
      flip.setPointerCapture(e.pointerId);
    };
    flip.onpointermove = e => {
      if (!drag || e.pointerId !== drag.id) return;
      drag.dx = e.clientX - drag.x;
      const dt = e.timeStamp - drag.lastT;
      if (dt > 0) drag.speed = (e.clientX - drag.lastX) / dt;    // pixels per millisecond
      drag.lastX = e.clientX;
      drag.lastT = e.timeStamp;
      if (!swiped && Math.abs(drag.dx) < 8) return;              // still just a tap
      swiped = true;
      flip.classList.add('dragging');
      const part = Math.max(-1, Math.min(1, drag.dx / flip.offsetWidth));
      setTurn(turn + part * 180);
    };
    flip.onpointerup = flip.onpointercancel = e => {
      if (!drag || e.pointerId !== drag.id) return;
      const { dx, speed, lastT } = drag;
      drag = null;
      flip.classList.remove('dragging');
      if (!swiped) return;
      const flick = e.timeStamp - lastT < 80 && Math.abs(speed) > 0.35 && Math.sign(speed) === Math.sign(dx);
      const far = Math.abs(dx) > flip.offsetWidth * 0.3;
      if (e.type === 'pointerup' && (far || flick)) flipBy(Math.sign(dx));
      else setTurn(turn);                                         // not far enough: settle back
    };
    flip.onclick = () => {
      if (!words) return;
      if (swiped) { swiped = false; return; }                     // the swipe already flipped it
      flip.classList.remove('peek');
      flipBy(1);
    };

    MommaZoom(flip, {
      canZoom: () => !onBack() && !flip.closest('#opened')?.getAnimations().length,    // photo side only, and not while a memory is still growing
      onPinch() {                                   // stop any swipe that the first finger began
        drag = null;
        swiped = true;                              // and don't count letting go as a tap
        flip.classList.remove('dragging', 'peek');
        setTurn(turn);
      },
    });

    return {
      // title: what the photo is called for VoiceOver. peek: a small turn that hints there is a back.
      show({ url, full = url, message, date, title, peek = false }) {
        words = (message ?? '').trim();
        name = title;
        const img = flip.querySelector('.front img');
        img.parentElement.style.background = full === url ? '' : `url("${url}") center / cover`;   // the small one shows while the sharp one loads
        img.src = full;
        flip.querySelector('.words').textContent = words;
        for (const d of flip.querySelectorAll('.date')) d.textContent = formatDate(date);
        flip.classList.toggle('plain', !words);
        setTurn(turn = 0);
        flip.classList.toggle('peek', peek && !!words);
        label();
      },
      toFront() { if (onBack()) flipBy(1); },
    };
  }

  return { create, formatDate };
})();
