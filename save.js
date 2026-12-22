// The Save and Share buttons. Only the photo goes out, never the message on the back.
// Used by the received screen and by opened memories.
window.MommaSave = (saveButton, shareButton) => {
  let file = null, latest = 0;

  function say(button, words) {                     // show a short note on the button, then put its name back
    const name = button.dataset.name ??= button.textContent;
    button.textContent = words;
    clearTimeout(button.timer);
    button.timer = setTimeout(() => { button.textContent = name; }, 1800);
  }
  const canShare = () => !!navigator.canShare?.({ files: [file] });
  async function openShareSheet(button) {
    try { await navigator.share({ files: [file] }); }
    catch (e) { if (e.name !== 'AbortError') say(button, 'Try again'); }     // AbortError = closed the menu
  }

  shareButton.onclick = () => canShare() ? openShareSheet(shareButton) : say(shareButton, 'Phone only');
  saveButton.onclick = () => {
    // Websites can't write to the iPhone's Photos directly; its share menu has "Save Image".
    if (canShare() && matchMedia('(pointer: coarse)').matches) return openShareSheet(saveButton);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    say(saveButton, 'Saved!');
  };

  // Photos apps want a normal picture file, so anything else is turned into a JPEG.
  async function toPicture(blob) {
    if (blob.type === 'image/jpeg' || blob.type === 'image/png') return blob;
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    try {
      await img.decode();
      const c = Object.assign(document.createElement('canvas'), { width: img.naturalWidth, height: img.naturalHeight });
      c.getContext('2d').drawImage(img, 0, 0);
      return await new Promise((done, fail) => c.toBlob(b => b ? done(b) : fail(new Error('no picture')), 'image/jpeg', 0.92));
    } finally { URL.revokeObjectURL(img.src); }
  }

  // Get the photo ready ahead of time: iPhones only allow sharing right after a tap.
  return async function prepare(url, date) {
    const mine = ++latest;
    file = null;
    saveButton.disabled = shareButton.disabled = true;
    try {
      const picture = await toPicture(await (await fetch(url)).blob());
      if (mine !== latest) return;                  // a newer photo replaced this one
      const day = [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
      file = new File([picture], `Momma ${day}.${picture.type === 'image/png' ? 'png' : 'jpg'}`, { type: picture.type });
      saveButton.disabled = shareButton.disabled = false;
    } catch {}                                      // buttons stay off if the photo can't be loaded
  };
};
