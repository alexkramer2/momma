// Online storage: signing in with a private link, sending a photo, and loading everyone's photos.
// The rules about who can see what live in setup/database.sql, not here.
window.MommaCloud = (() => {
  const { url, key } = window.MOMMA_CONFIG;
  const on = !!(url && key);
  const db = on && supabase.createClient(url, key, { auth: { detectSessionInUrl: false, storageKey: 'momma-session' } });
  const HOURS = 3600 * 1000;

  let user = null, rows = [];
  const signed = new Map();                         // path -> { url, until }

  // A private link ends in #name.code, like #alex.code. The code is that person's password.
  // Resolves to that name (see people.js), or null if there is no working link. Throws if there is no connection.
  async function signIn() {
    const link = location.hash.match(/^#([a-z]+)\.([\w-]{20,})$/);
    const { data: { session } } = await db.auth.getSession();
    const known = session?.user.email.split('@')[0];
    if (known && (!link || link[1] === known)) return user = known;
    if (!link || !Object.hasOwn(MOMMA_PEOPLE, link[1])) return null;
    const { error } = await db.auth.signInWithPassword({ email: `${link[1]}@example.com`, password: link[2] });
    if (!error) return user = link[1];
    if (error.status === 400) return null;          // wrong code
    throw error;
  }

  const dayOf = d => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
  const small = path => path.replace(/\.jpg$/, '-small.jpg');

  async function load() {
    const all = [];
    for (let page = 0; ; page++) {                  // the database answers with at most 1000 at a time
      const { data, error } = await db.from('photos').select('who,day,path,message')
        .order('day', { ascending: false }).order('who').range(page * 1000, page * 1000 + 999);
      if (error) throw error;
      all.push(...data);
      if (data.length < 1000) break;
    }
    rows = all.map(r => ({ from: r.who, day: r.day, date: new Date(`${r.day}T12:00`), path: r.path, message: r.message }));
  }

  // Today's two photos, as far as this person is allowed to know.
  function today() {
    const now = rows.filter(r => r.day === dayOf(new Date()));
    return { mine: now.find(r => r.from === user), theirs: now.find(r => r.from !== user) };
  }

  // Files are private, so each needs a temporary address. Adds url (grid size) and full to each photo.
  async function addUrls(photos) {
    const need = photos.flatMap(p => [p.path, small(p.path)]).filter(p => !(signed.get(p)?.until > Date.now()));
    if (need.length) {
      const { data, error } = await db.storage.from('photos').createSignedUrls(need, 24 * 3600);
      if (error) throw error;
      for (const f of data) if (f.signedUrl) signed.set(f.path, { url: f.signedUrl, until: Date.now() + 20 * HOURS });
    }
    for (const p of photos) {
      p.full = signed.get(p.path)?.url;
      p.url = signed.get(small(p.path))?.url ?? p.full;
    }
    return photos;
  }

  // Phone photos are huge; a smaller JPEG still looks sharp on a phone. At about 0.45 MB each, the free 1 GB
  // holds roughly a year and a half of photos from four people. On a bigger plan this could go back to 1800, 0.84.
  function shrink(img, longest, quality) {
    const scale = Math.min(1, longest / Math.max(img.naturalWidth, img.naturalHeight));
    const c = Object.assign(document.createElement('canvas'), { width: Math.round(img.naturalWidth * scale), height: Math.round(img.naturalHeight * scale) });
    c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    return new Promise((done, fail) => c.toBlob(b => b ? done(b) : fail(new Error('Could not read the picture')), 'image/jpeg', quality));
  }

  async function send(img, message) {
    await img.decode();
    const path = `${user}/${crypto.randomUUID()}.jpg`;
    const files = [[path, await shrink(img, 1500, 0.8)], [small(path), await shrink(img, 480, 0.8)]];
    for (const [name, blob] of files) {
      const { error } = await db.storage.from('photos').upload(name, blob, { contentType: 'image/jpeg', cacheControl: '31536000' });
      if (error) throw error;
    }
    const { error } = await db.from('photos').insert({ who: user, day: dayOf(new Date()), path, message: message.trim() });
    if (error && error.code !== '23505') throw error;      // 23505 = today's photo already went through
    await load().catch(() => {});                   // it was sent; the list can catch up later
    if (!today().mine) rows.unshift({ from: user, day: dayOf(new Date()), date: new Date(), path, message: message.trim() });
  }

  async function call(name, values) {
    const { data, error } = await db.rpc(name, values);
    if (error) throw error;
    return data;
  }
  const pushKey = () => call('push_key');
  const saveDevice = ({ endpoint, keys }) => call('save_device', { endpoint, p256dh: keys.p256dh, auth: keys.auth, zone: Intl.DateTimeFormat().resolvedOptions().timeZone });

  return { on, pushKey, saveDevice, signIn, load, today, send, addUrls, photos: () => rows };
})();
