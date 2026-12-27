// Moves between screens and remembers who is using this phone.
(() => {
  const $ = id => document.getElementById(id);
  const PEOPLE = window.MOMMA_PEOPLE;
  const otherName = who => PEOPLE[PEOPLE[who].other].name;
  const SCREENS = ['start', 'home', 'photo', 'send', 'sent', 'waiting', 'received', 'memories', 'door', 'notify', 'brush'];

  const params = new URLSearchParams(location.search);
  let user = null;
  try {
    // Opening the app with ?start in the address shows the first screen again (for testing).
    if (params.has('start')) localStorage.removeItem('momma-user');
    user = localStorage.getItem('momma-user');
  } catch {}

  let current = null, previous = 'home', today = 'home';
  // The new page fades in. If both pages have the bar at the top, the top stays put and its lit half slides across.
  function arrive(screen, oldLeft) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const thumb = screen.querySelector('.thumb');
    const keepTop = thumb && oldLeft !== undefined;
    const fading = [...screen.children].filter(e => !(keepTop && e.tagName === 'HEADER'));
    if (keepTop && screen.id === 'memories') fading.push($('direction'));     // only this page has it
    for (const e of fading) e.animate({ opacity: [0, 1] }, { duration: 350, easing: 'ease' });
    if (!keepTop) return;
    for (const a of thumb.getAnimations()) a.cancel();    // left over from a very quick tap back and forth
    const distance = oldLeft - thumb.getBoundingClientRect().left;
    if (distance) thumb.animate({ transform: [`translateX(${distance}px)`, 'none'] }, { duration: 420, easing: 'cubic-bezier(.3, .9, .3, 1)' });
  }
  function show(id) {
    if (id === 'back') id = previous;               // the brush page returns to wherever it was opened
    if (id === 'today') id = today;                 // the camera tab returns to today's step
    if (['home', 'sent', 'waiting', 'received'].includes(id)) today = id;
    if (id !== current) { previous = current; current = id; }
    const from = SCREENS.map($).find(s => !s.hidden), to = $(id);
    const oldThumb = from?.querySelector('.thumb'), oldLeft = oldThumb?.getBoundingClientRect().left;
    for (const s of SCREENS) $(s).hidden = s !== id;
    if (from !== to) arrive(to, oldLeft);
    if (id === 'waiting' && from !== to) refresh();     // theirs may already be there
    if (id === 'memories' && previous !== 'brush') MommaMemories.open(user);
  }

  function enter(who) {
    user = who;
    for (const h of document.querySelectorAll('.greeting')) h.textContent = PEOPLE[who].title;
    $('waiting-for').textContent = `Waiting for ${otherName(who)}’s Photo`;
    $('received-from').textContent = `${otherName(who)} Sent you a photo!`;
    show(MommaCloud.on && MommaCloud.today().mine ? 'waiting' : 'home');
    refresh();
  }

  for (const b of document.querySelectorAll('[data-user]')) {
    b.onclick = () => {
      try { localStorage.setItem('momma-user', b.dataset.user); } catch {}
      enter(b.dataset.user);
      if (MommaCloud.on) askAboutNotifications();
    };
  }
  $('camera').onclick = $('take').onclick = () => show('photo');
  for (const b of document.querySelectorAll('[data-go]')) b.onclick = () => show(b.dataset.go);

  // Today's picture, shown on the send screen.
  let photo = null;
  function usePhoto(file) {
    const img = $('preview');
    if (img.src) URL.revokeObjectURL(img.src);
    photo = file;
    img.hidden = false;
    $('preview-error').hidden = true;
    $('send-button').disabled = false;
    img.src = URL.createObjectURL(file);
    $('today').textContent = MommaCard.formatDate(new Date());
    show('send');
  }
  $('preview').onerror = () => {
    photo = null;
    $('preview').hidden = true;
    $('preview-error').hidden = false;
    $('send-button').disabled = true;
  };

  function choose(button, input) {
    $(button).onclick = () => $(input).click();
    $(input).onchange = e => {
      const file = e.target.files[0];
      e.target.value = '';                          // so the same picture can be picked again
      if (file) usePhoto(file);
    };
  }
  choose('take-photo', 'camera-input');
  choose('upload', 'library-input');

  $('send-button').onclick = async e => {
    if (!photo) return;
    if (MommaCloud.on) {
      const button = e.currentTarget;
      $('send').inert = true;                       // nothing can change while it is on its way
      button.textContent = 'Sending...';
      try {
        await MommaCloud.send($('preview'), $('message').value);
        button.textContent = 'Send';
      } catch (err) {
        console.error(err);
        button.textContent = 'Try Again';           // the photo and message are still here
        return;
      } finally { $('send').inert = false; }
    }
    $('message').value = '';
    show('sent');
  };

  // The other person's photo has arrived.
  // Each person has to post first: the database doesn't hand over their photo until this person's is in.
  const theirCard = MommaCard.create($('flip'));
  const prepareFile = MommaSave($('save'), $('share'));
  function receive({ url, full = url, message, date }) {
    theirCard.show({ url, full, message, date, title: `Photo from ${otherName(user)}`, peek: true });
    prepareFile(full, date);
  }

  // Which step today is at: take a picture, wait for theirs, or see it.
  let received = null;
  async function refresh() {
    if (!MommaCloud.on || !user || $('send').inert) return;
    try {
      await MommaCloud.load();
      const { mine, theirs } = MommaCloud.today();
      let step = !mine ? 'home' : 'waiting';
      if (mine && theirs) {
        if (received !== theirs.path) {
          receive((await MommaCloud.addUrls([theirs]))[0]);
          received = theirs.path;
        }
        step = 'received';
      }
      MommaNotify.badge(!mine);
      if (['home', 'waiting', 'received'].includes(current) || (mine && ['photo', 'send'].includes(current))) {
        if (current !== step) show(step);
      } else if (current !== 'sent') today = step;  // don't pull them out of what they're doing
    } catch (err) { console.error(err); }           // no connection: keep what's on screen, try again later
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  setInterval(() => { if (!document.hidden && current === 'waiting') refresh(); }, 20000);

  async function openOnline() {
    let who = null;
    try {
      who = await MommaCloud.signIn();
      if (who) await MommaCloud.load();
    } catch (err) {
      console.error(err);
      $('door-text').textContent = 'Can’t connect right now';
      $('try-again').hidden = false;
      $('link-box').hidden = true;
      return show('door');
    }
    if (!who) {
      $('door-text').textContent = 'Open your private link to get started';
      $('try-again').hidden = true;
      $('link-box').hidden = false;
      return show('door');
    }
    if (user !== who) {                             // first time: the welcome screen
      const pair = [who, PEOPLE[who].other].sort((a, b) => (PEOPLE[a].name === 'Mom') - (PEOPLE[b].name === 'Mom'));   // Mom goes second
      document.querySelectorAll('[data-user]').forEach((b, i) => {
        b.textContent = PEOPLE[pair[i]].name;
        b.dataset.user = who;                       // the link already knows who this is
      });
      return show('start');
    }
    enter(who);
    askAboutNotifications();
  }

  async function askAboutNotifications() {
    if (await MommaNotify.shouldAsk() && ['home', 'waiting', 'received'].includes(current)) show('notify');
  }
  $('notify-on').onclick = async e => {
    const button = e.currentTarget;
    button.disabled = true;
    try {
      if (await MommaNotify.turnOn()) return show('today');
      $('notify-text').textContent = 'You can turn them on later in your iPhone’s Settings';
      button.hidden = true;
      $('notify-later').textContent = 'Continue';
    } catch (err) {
      console.error(err);
      $('notify-text').textContent = 'That didn’t work. Try again?';
    } finally { button.disabled = false; }
  };
  $('notify-later').onclick = () => { MommaNotify.later(); show('today'); };
  $('try-again').onclick = openOnline;
  $('link').oninput = e => {                        // in case the Home Screen icon opens without the link
    const code = e.target.value.trim().match(/#[a-z]+\.[\w-]{20,}$/);
    if (!code) return;
    e.target.value = '';
    if (location.hash === code[0]) openOnline(); else location.hash = code[0];
  };
  addEventListener('hashchange', openOnline);       // a private link opened while the app is already open

  if (MommaCloud.on) openOnline();
  else if (Object.hasOwn(PEOPLE, user ?? '')) enter(user);
  else show('start');

  // PREVIEW ONLY: ?received=mom shows what Mom sees when Alex's photo arrives (and ?received=alex the reverse).
  if (!MommaCloud.on && Object.hasOwn(PEOPLE, params.get('received') ?? '')) {
    enter(params.get('received'));
    const sample = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 770"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="#5b6fa8"/><stop offset=".55" stop-color="#f2a37c"/><stop offset=".75" stop-color="#ffd9a0"/></linearGradient></defs><rect width="600" height="770" fill="url(#s)"/><circle cx="390" cy="480" r="70" fill="#fff1cf"/><path d="M0 560Q160 470 330 550T600 520V770H0Z" fill="#5d5578"/><path d="M0 650Q200 570 380 640T600 620V770H0Z" fill="#38365a"/></svg>`;
    const art = new Image();
    art.onload = () => {
      const c = Object.assign(document.createElement('canvas'), { width: 1200, height: 1540 });
      c.getContext('2d').drawImage(art, 0, 0, 1200, 1540);
      c.toBlob(jpg => { receive({
        url: URL.createObjectURL(jpg),
        message: 'Pretty sunset on my walk home from class. Miss you!',
        date: new Date(),
      }); show('received'); }, 'image/jpeg', 0.9);
    };
    art.src = 'data:image/svg+xml,' + encodeURIComponent(sample.replace('<svg ', '<svg width="1200" height="1540" '));
  }
})();
