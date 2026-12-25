/* نصب برنامه روی گوشی: هر بنگاه با نام، لوگو و نشانی خودش نصب می‌شود (apps/نام.webmanifest).
   این فایل پیش از بقیه اجرا می‌شود تا کروم از همان اول مشخصات همان بنگاه را ببیند. */
const STANDALONE = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
let INSTALL = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); INSTALL = e; });
addEventListener('appinstalled', () => { INSTALL = null; });
(() => {
  const q = new URLSearchParams(location.search), a = (q.get('a') || '').toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (a && a !== 'main') {
    document.querySelector('link[rel=manifest]').href = `apps/${a}.webmanifest`;
    document.querySelector('link[rel=apple-touch-icon]').href = `apps/${a}-192.png`;
  } else if (STANDALONE && !q.has('demo') && !a && !location.hash.startsWith('#join')) {
    // نسخه‌ای که قبلا اشتباهی با نشانی برنامه اصلی نصب شده: اگر این گوشی فقط به یک بنگاه مشترک وصل است، همان باز شود
    try {
      const get = k => JSON.parse(localStorage.getItem(k) || 'null');
      if (get('amlak-device')?.token) return;
      const mine = Object.keys(localStorage).filter(k => k.startsWith('amlak-device:')).map(k => [k.slice(13), get(k)]).filter(([, d]) => d?.token), to = mine.find(([, d]) => d.uid) || mine[0];
      if (to) location.replace(location.pathname + '?a=' + to[0]);
    } catch { }
  }
})();
const appShort = n => n.length > 12 ? n.replace(/^(املاک|مشاورین املاک|بنگاه)\s+/, '') : n;
const appManifest = (slug, name, bg, icons, base) => ({ id: `${base}?a=${slug}`, name, short_name: appShort(name), lang: 'fa', dir: 'rtl', start_url: `${base}?a=${slug}`, scope: base, display: 'standalone', background_color: bg, theme_color: bg, icons });
const appIcons = (slug, base) => [['192', '192x192', 'any'], ['512', '512x512', 'any'], ['mask', '512x512', 'maskable']].map(([f, sizes, purpose]) => ({ src: `${base}apps/${slug}-${f}.png`, sizes, type: 'image/png', purpose }));
// بنگاهی که هنوز فایل نصب خودش را ندارد: مشخصات نصب همان لحظه از روی نام و لوگویش ساخته می‌شود
function installMeta() {
  let m = document.querySelector('meta[name=apple-mobile-web-app-title]');
  if (!m) { m = document.createElement('meta'); m.name = 'apple-mobile-web-app-title'; document.head.append(m); }
  m.content = appShort(CFG.name || 'املاک');
  if (TENANT === 'main' || !TEN) return;
  const touch = document.querySelector('link[rel=apple-touch-icon]');
  if (TEN.app) { touch.href = `apps/${TENANT}-192.png?v=${TEN.app}`; return; }
  const base = location.origin + location.pathname.replace(/[^/]*$/, ''), logo = TEN.brand?.logo;
  const man = appManifest(TENANT, TEN.name, TEN.brand?.bg || '#0f5c4d', logo ? [{ src: logo, sizes: '192x192 512x512', type: 'image/png' }] : ['192', '512'].map(s => ({ src: `${base}icons/icon-${s}.png`, sizes: `${s}x${s}`, type: 'image/png' })), base);
  document.querySelector('link[rel=manifest]').href = 'data:application/manifest+json;charset=utf-8,' + encodeURIComponent(JSON.stringify(man));
  touch.href = logo || 'icons/icon-192.png';
}
// ساخت فایل‌های نصب یک بنگاه (مدیر اصلی، هنگام ساخت بنگاه یا عوض شدن لوگو و نام): {مسیر: base64}
async function appFiles(slug, x) {
  const bg = x.brand?.bg || '#0f5c4d', src = x.brand?.logo || 'icons/icon-512.png', img = await createImageBitmap(await (await fetch(src, { cache: 'no-store' })).blob());
  const png = (n, k) => { const c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, n, n); const r = n * k / Math.max(img.width, img.height), w = img.width * r, h = img.height * r; g.imageSmoothingQuality = 'high'; g.drawImage(img, (n - w) / 2, (n - h) / 2, w, h); return c.toDataURL('image/png').split(',')[1]; };
  const base = location.pathname.replace(/[^/]*$/, '');
  return { [`apps/${slug}-192.png`]: png(192, 1), [`apps/${slug}-512.png`]: png(512, 1), [`apps/${slug}-mask.png`]: png(512, .8), [`apps/${slug}.webmanifest`]: toB64(JSON.stringify(appManifest(slug, x.name, bg, appIcons(slug, base), base), null, 1)) };
}
/* چسباندن لینک دعوت داخل خود برنامه نصب‌شده (لینک واتس‌اپ همیشه کروم را باز می‌کند) */
const pasteBoxHTML = () => `<form class="card stack" id="plink"><b>لینک دعوت دارید؟ همین‌جا بچسبانید</b>
  <span class="small muted">پیام دعوت را در واتس‌اپ نگه دارید و کپی کنید، بعد اینجا بچسبانید. لازم نیست فقط لینک باشد؛ کل پیام هم قبول است.</span>
  <textarea name="t" rows="3" style="min-height:64px" placeholder="لینک دعوت"></textarea>
  <div class="row"><button type="button" class="btn" id="plpaste">چسباندن</button><button class="btn primary" style="flex:1">ادامه</button></div></form>`;
function readInvite(text) {   // فقط نام بنگاه و کد را برمی‌دارد؛ خود نشانی باز نمی‌شود
  const s = String(text || ''), c = s.match(/#join\/([\w\-.~%+=]+)/); if (!c) return null;
  return { slug: (s.slice(0, c.index).match(/[?&]a=([a-z0-9-]+)[^\s]*$/i)?.[1] || 'main').toLowerCase(), code: c[1] };
}
function bindPasteBox() {
  const f = $('#plink'); if (!f) return;
  const open = () => {
    const v = readInvite(f.t.value); if (!v) return toast('لینک دعوت پیدا نشد؛ کل پیام دعوت را کپی کنید و بچسبانید', 4000);
    if (v.slug === TENANT) location.hash = 'join/' + v.code;
    else location.href = location.pathname + (v.slug === 'main' ? '' : '?a=' + v.slug) + '#join/' + v.code;
  };
  f.addEventListener('submit', e => { e.preventDefault(); open(); });
  $('#plpaste').addEventListener('click', async () => { try { f.t.value = await navigator.clipboard.readText(); open(); } catch { f.t.focus(); toast('انگشتتان را روی کادر نگه دارید و «چسباندن» را بزنید', 4000); } });
}
const installHTML = () => STANDALONE ? '' : `<div class="card stack" style="max-width:520px;margin-bottom:12px"><b>📱 نصب ${esc(CFG.name || 'برنامه')} روی گوشی</b>
  <span class="small muted">با نام و لوگوی خود بنگاه نصب می‌شود. اگر قبلا نشان دیگری از این برنامه روی گوشی دارید، اول آن را حذف کنید.</span>
  <button class="btn primary" type="button" id="inst">نصب روی گوشی</button><p class="small" id="instHelp" style="margin:0" hidden></p></div>`;
function bindInstall() {
  $('#inst')?.addEventListener('click', async () => {
    if (INSTALL) { const p = INSTALL; INSTALL = null; p.prompt(); await p.userChoice.catch(() => { }); return; }
    const h = $('#instHelp'); h.hidden = false;
    h.textContent = /iphone|ipad|ipod/i.test(navigator.userAgent) ? 'در سافاری دکمه اشتراک‌گذاری پایین صفحه (مربع با فلش رو به بالا) و بعد «افزودن به صفحه اصلی» را بزنید. در آیفون بار اول باید داخل برنامه، لینک دعوت را یک بار بچسبانید و رمز را بزنید.'
      : 'سه نقطه بالای کروم را بزنید و «نصب برنامه» یا «افزودن به صفحه اصلی» را انتخاب کنید. اگر این گزینه نیست، احتمالا برنامه از قبل نصب است؛ اول نشان قبلی را حذف و این صفحه را تازه کنید.';
  });
}
