// Flies the dragonfly on the waiting screen.
// The shape is icons/dragonfly-large.svg, kept as ONE outline: each wing turns
// around its joint, and small curves stretch between wings and body so the
// joints always stay rounded.
(() => {
  const BEAT = 1.7;             // seconds for one full flap (higher = slower)
  const UPPER = { swing: 13, center: 3, lag: 0 };       // degrees, and how far behind (0 to 1)
  const LOWER = { swing: 10, center: 0, lag: 0.14 };

  const path = document.getElementById('dragonfly');
  const BODY = 'C177.23 156.077 180.38 156.966 182.7 158.294C183.056 158.498 183.483 158.564 183.852 158.385C184.112 158.258 184.299 158.017 184.413 157.752C185.381 155.502 187.172 153.822 189.304 152.942C189.18 152.219 189.226 151.455 189.476 150.712C190.252 148.402 192.685 147.183 194.911 147.989C196.22 148.463 197.162 149.534 197.561 150.805C198.469 150.445 199.499 150.401 200.489 150.76C202.715 151.566 203.89 154.093 203.113 156.403C202.796 157.347 202.199 158.104 201.456 158.62C202.028 160.428 202.043 162.431 201.37 164.36C199.712 169.107 194.519 171.614 189.772 169.958C189.381 169.822 189.006 169.66 188.647 169.477C188.071 169.184 187.437 168.955 186.806 169.097C186.187 169.236 185.652 169.483 185.218 169.76C184.97 169.917 184.769 170.133 184.586 170.362C183.564 171.647 182.238 172.917 180.65 174.13C176.195 177.532 169.695 180.512 162.169 182.28C153.933 184.215 146.152 184.301 140.48 182.873L140.504 182.918C140.434 182.885 140.351 182.852 140.258 182.817C139.964 182.74 139.676 182.658 139.394 182.572C137.848 182.226 135.005 181.939 130.632 182.157C121.818 184.51 112.405 186.938 102.612 189.357C51.6528 201.943 9.7444 209.73 8.99799 206.754C8.26558 203.774 48.9839 191.155 99.9481 178.568C108.043 176.569 115.91 174.688 123.419 172.955C129.763 170.666 133.533 168.564 135.46 167.17C136.365 166.293 137.406 165.432 138.57 164.601';

  // Turn points around a joint; directions (no joint) just turn.
  const turner = (deg, jx, jy) => {
    const c = Math.cos(deg * Math.PI / 180), s = Math.sin(deg * Math.PI / 180);
    return {
      at: (x, y) => [jx + (x - jx) * c - (y - jy) * s, jy + (x - jx) * s + (y - jy) * c],
      dir: (x, y) => { const l = Math.hypot(x, y); return [(x * c - y * s) / l, (x * s + y * c) / l]; },
    };
  };
  const still = turner(0, 0, 0);

  // A rounded corner from p (heading along u) to q (arriving from along v).
  function corner(p, u, q, v, roundness) {
    const r = Math.hypot(q[0] - p[0], q[1] - p[1]) * roundness;
    return 'C' + [p[0] + u[0] * r, p[1] + u[1] * r, q[0] + v[0] * r, q[1] + v[1] * r, q[0], q[1]].map(n => n.toFixed(2)).join(' ');
  }
  const curve = (...pts) => 'C' + pts.flat().map(n => n.toFixed(2)).join(' ');

  function outline(upperDeg, lowerDeg) {
    const U = turner(upperDeg, 163, 152), L = turner(lowerDeg, 150, 152);
    const upperBack = U.at(140.294, 128.483), upperFront = U.at(170.513, 153.042);
    const lowerTop = L.at(135.124, 133.616), lowerUnder = L.at(137.879, 157.823);
    const shoulder = [173.542, 155.691], tail = [138.57, 164.601];
    return 'M' + upperBack.map(n => n.toFixed(2)).join(' ')
      + curve(U.at(98.5236, 69.9815), U.at(53.0266, -3.87362), U.at(89.8431, 6.60439))
      + curve(U.at(133.41, 19.0053), U.at(161.254, 107.166), upperFront)
      + corner(upperFront, U.dir(9.259, 45.876), shoulder, still.dir(-1.485, -0.155), 0.372)
      + BODY
      + corner(tail, still.dir(2.422, -1.73), lowerUnder, L.dir(2.834, 0.911), 0.437)
      + curve(L.at(84.8917, 140.808), L.at(16.3228, 113.667), L.at(38.8511, 99.8051))
      + curve(L.at(59.0479, 87.3787), L.at(102.571, 110.933), lowerTop)
      + corner(lowerTop, L.dir(3.081, 2.146), upperBack, U.dir(2.182, 3.057), 0.516)
      + 'Z';
  }

  const angle = (w, beats) => w.center + w.swing * Math.cos((beats - w.lag) * 2 * Math.PI);
  const pose = beats => outline(angle(UPPER, beats), angle(LOWER, beats));

  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, visible = false;
  function frame(now) {
    path.setAttribute('d', pose(now / 1000 / BEAT));
    raf = requestAnimationFrame(frame);
  }
  function update() {
    cancelAnimationFrame(raf);
    if (calm.matches) path.setAttribute('d', outline(0, 0));
    else if (visible) raf = requestAnimationFrame(frame);
  }
  path.setAttribute('d', outline(0, 0));
  calm.addEventListener('change', update);
  // Only runs while the waiting screen is showing.
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; update(); }).observe(path.ownerSVGElement);

  window.MommaDragonfly = { pose, outline };
})();
