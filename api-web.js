// جایگزین preload: window.api را با درخواست به سرور محلی می‌سازد
const TOKEN = new URLSearchParams(location.search).get('t') || '';
const H = { 'x-token': TOKEN };
const get = (route, p) => fetch('/api/' + route + (p !== undefined ? '?p=' + encodeURIComponent(p) : ''), { headers: H });
window.api = {
  drives: async () => (await get('drives')).json(),
  list: async d => (await get('list', d)).json(),
  places: async () => (await get('places')).json(),
  env: async () => (await get('env')).json(),
  tree: async p => (await get('tree', p)).json(),
  open: async p => { await get('open', p); },
  op: async (op, data) => (await fetch('/api/op', { method: 'POST', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ op, ...data }) })).json(),
  thumb: p => img('img', p),
  cover: p => img('cover', p),
  icon: p => img('icon', p)
};
async function img(route, p) {
  try {
    const r = await get(route, p);
    if (!r.ok) return null;
    const bm = await createImageBitmap(await r.blob(), { resizeWidth: 256 });
    const c = document.createElement('canvas'); c.width = bm.width; c.height = bm.height;
    c.getContext('2d').drawImage(bm, 0, 0);
    return c.toDataURL('image/jpeg', 0.85);
  } catch { return null; }
}

// heartbeat so the launcher / desktop shell knows a window is still open
const WID = Math.random().toString(36).slice(2);
const ping = () => fetch('/api/ping?id=' + WID, { headers: H }).catch(() => {});
ping(); setInterval(ping, 4000);
addEventListener('pagehide', () => { try { navigator.sendBeacon('/api/bye?t=' + encodeURIComponent(TOKEN) + '&id=' + WID); } catch {} });
