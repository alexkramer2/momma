// PREVIEW ONLY: made-up pictures so the collection has something in it.
// Delete this file once real photos are stored online. Add ?empty to the address to see a new, empty collection.
window.previewMemories = () => {
  if (new URLSearchParams(location.search).has('empty')) return [];
  const list = [];
  const now = new Date();
  for (let ago = 0; ago < 48; ago++) {
    ['mom', 'alex'].forEach((from, k) => {
      const n = ago * 2 + k, hue = (n * 47) % 360, sun = 60 + (n * 53) % 180, h = 150 + (n * 31) % 50;
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="384" viewBox="0 0 300 384"><defs><linearGradient id="s" x2="0" y2="1"><stop stop-color="hsl(${hue} 45% 45%)"/><stop offset=".7" stop-color="hsl(${(hue + 50) % 360} 70% 78%)"/></linearGradient></defs><rect width="300" height="384" fill="url(#s)"/><circle cx="${sun}" cy="${h}" r="30" fill="#fff6dc"/><path d="M0 ${h + 90}Q80 ${h + 40} 160 ${h + 85}T300 ${h + 60}V384H0Z" fill="hsl(${(hue + 200) % 360} 25% 38%)"/><path d="M0 ${h + 140}Q110 ${h + 95} 200 ${h + 130}T300 ${h + 125}V384H0Z" fill="hsl(${(hue + 210) % 360} 28% 24%)"/></svg>`;
      list.push({
        date: new Date(now.getFullYear(), now.getMonth(), now.getDate() - ago, 10 + k),
        from,
        url: 'data:image/svg+xml,' + encodeURIComponent(svg),
        message: from === 'mom' ? 'Good morning from home!' : 'On my way to class. Miss you!',
      });
    });
  }
  return list;
};
