'use strict';
/* پنل «بنگاه‌ها»: فقط برای مدیر اصلی سامانه (حساب مالک بنگاه main).
   ساخت بنگاه جدید (دو مخزن جدا برای هر بنگاه)، اشتراک ۳۰ روزه، سطح‌ها (نقره‌ای/طلایی/پلاتینی)، توکن و لینک دعوت هر بنگاه. */

const TIER_KEYS = ['silver', 'gold', 'platinum'];
const HUES = [210, 145, 30, 280, 350, 180, 55, 320, 100, 250];   // رنگ کادر هر بنگاه

/* بخش «شهر و محله ثابت» و «لوگو و رنگ» برای یک بنگاه (slug === 'main' یعنی بنگاه خود شما) */
function brandAreaHTML(slug, x) {
  const b = x.brand || {};
  return `<details class="small" data-ba><summary style="cursor:pointer"><b>🏙️ شهر، محله، لوگو و رنگ</b> <span class="muted">${esc([x.city, x.district].filter(Boolean).join('، ') || 'شهر و محله تعیین نشده')}${b.logo || b.accent ? ' · برند اختصاصی دارد' : ''}</span></summary>
    <div class="stack" style="margin-top:8px">
      <b>شهر و محله ثابت</b>
      <p class="muted" style="margin:0">همه آگهی‌هایی که از دیوار برای این بنگاه می‌آید (خودکار یا دستی) همین شهر و محله را می‌گیرد. محل دقیق خود دیوار در «آدرس دقیق» نوشته می‌شود.</p>
      <div class="grid2"><input data-city placeholder="شهر (مثلا کرج)" value="${esc(x.city || '')}"><input data-dist placeholder="محله (مثلا فردیس)" value="${esc(x.district || '')}"></div>
      <label class="check"><input type="checkbox" data-drafts checked> پیش‌نویس‌های فعلی (منتشرنشده) هم همین شهر و محله را بگیرند</label>
      <button class="btn sm" data-areasave style="align-self:flex-start">ذخیره شهر و محله</button>
      <hr style="border:none;border-top:1px solid var(--line);width:100%;margin:4px 0">
      <b>لوگو و رنگ اختصاصی</b>
      <p class="muted" style="margin:0">روی سایت این بنگاه (برای مشتری‌ها، مشاوران و مدیرش) نمایش داده می‌شود.</p>
      <div class="row" style="gap:10px;align-items:center">
        <div data-prev style="width:64px;height:64px;border-radius:50%;overflow:hidden;background:var(--sunk);display:grid;place-items:center;flex:none">${b.logo ? `<img src="${esc(b.logo)}" style="width:100%;height:100%;object-fit:cover">` : '<span class="muted">لوگو</span>'}</div>
        <label class="btn sm">انتخاب عکس لوگو<input type="file" accept="image/*" data-logo hidden></label>
        <button class="btn sm" data-pick type="button">رنگ‌ها را از لوگو بردار</button></div>
      <div class="row" style="gap:12px;flex-wrap:wrap">
        <label class="row" style="gap:6px">پس‌زمینه <input type="color" data-bg value="${esc(b.bg || '#f6f4ef')}" style="width:48px;height:32px;padding:0"></label>
        <label class="row" style="gap:6px">رنگ اصلی <input type="color" data-acc value="${esc(b.accent || '#0f5c4d')}" style="width:48px;height:32px;padding:0"></label>
        <div data-swatch style="flex:1;min-width:140px;border-radius:10px;padding:8px 10px;font-weight:700"></div></div>
      <div class="row" style="gap:12px;flex-wrap:wrap">
        <label class="row" style="gap:6px">روشنی کادرها <input type="range" data-card min="4" max="30" step="1" value="${Math.round((+b.card || .06) * 100)}" style="width:120px"></label>
        <label class="check"><input type="checkbox" data-bright${b.bright ? ' checked' : ''}> نوشته‌ها روشن‌تر</label>
        <label class="row" style="gap:6px">رنگ پنل مدیر و مشاورها <select data-pmode style="width:auto;min-height:32px;padding:3px 8px">${opts([['', 'مثل سایت'], ['dark', 'مشکی با کادر سربی'], ['light', 'کرم روشن']], !b.panel ? '' : lumc(b.panel.bg) < .45 ? 'dark' : 'light')}</select></label>
        <label class="row" style="gap:6px">اندازه لوگو <select data-lsize style="width:auto;min-height:32px;padding:3px 8px">${opts([[40, 'معمولی'], [52, 'بزرگ'], [64, 'خیلی بزرگ'], [76, 'بسیار بزرگ']], +b.logoSize || 40)}</select></label></div>
      <div class="row"><button class="btn sm primary" data-brandsave>ذخیره لوگو و رنگ</button>${b.logo || b.accent ? '<button class="btn sm ghost" data-brandclear style="color:var(--bad)">برگرداندن به ظاهر پیش‌فرض</button>' : ''}</div>
    </div></details>`;
}
// عکس → مربع ۵۱۲ پیکسلی PNG (base64) + پیشنهاد دو رنگ (رایج‌ترین رنگ = پس‌زمینه، پررنگ‌ترین رنگ متفاوت = رنگ اصلی)
async function readLogo(file) {
  const bm = await createImageBitmap(file), S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const x = c.getContext('2d'), k = Math.min(S / bm.width, S / bm.height), w = bm.width * k, h = bm.height * k; x.drawImage(bm, (S - w) / 2, (S - h) / 2, w, h);
  // دسته‌بندی رنگ‌ها در خانه‌های درشت و میانگین واقعی هر خانه
  const px = x.getImageData(0, 0, S, S).data, hist = new Map();
  for (let i = 0; i < px.length; i += 16) {
    if (px[i + 3] < 200) continue; const r = px[i], g = px[i + 1], bl = px[i + 2], k2 = (r >> 5) + ',' + (g >> 5) + ',' + (bl >> 5);
    const o = hist.get(k2) || { n: 0, s: [0, 0, 0] }; o.n++; o.s[0] += r; o.s[1] += g; o.s[2] += bl; hist.set(k2, o);
  }
  const cols = [...hist.values()].map(o => ({ c: o.s.map(v => v / o.n), n: o.n })).sort((a, b) => b.n - a.n);
  const sat = c => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
  const lum = c => (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]) / 255;
  // پس‌زمینه: رایج‌ترین رنگ غیرسفید (سفید معمولا حاشیه عکس است)
  const bgC = (cols.find(o => !(o.c[0] > 225 && o.c[1] > 225 && o.c[2] > 225)) || cols[0])?.c || [246, 244, 239];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // رنگ اصلی: پررنگ، نه خیلی روشن و نه خیلی تیره، و متفاوت با پس‌زمینه
  const cand = cols.filter(o => dist(o.c, bgC) > 80 && sat(o.c) > .3 && lum(o.c) > .25 && lum(o.c) < .78);
  const accC = (cand.sort((a, b) => b.n * sat(b.c) - a.n * sat(a.c))[0] || cols.find(o => dist(o.c, bgC) > 80) || { c: [15, 92, 77] }).c;
  const b64 = c.toDataURL('image/png').split(',')[1];
  const hx = a => '#' + a.map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
  return { b64, url: c.toDataURL('image/png'), bg: hx(bgC), accent: hx(accC) };
}
function bindBrandArea(root, slug, x, act) {
  const box = $('[data-ba]', root); if (!box) return; let logo = null;
  const extra = () => ({ card: +$('[data-card]', box).value / 100, bright: $('[data-bright]', box).checked, logoSize: +$('[data-lsize]', box).value, panelMode: $('[data-pmode]', box).value });
  const sw = () => { const t = themeFrom($('[data-bg]', box).value, $('[data-acc]', box).value, extra()); const s = $('[data-swatch]', box); if (t) { s.style.background = t.vars.bg; s.style.color = t.vars.ink; s.style.border = '2px solid ' + t.vars.accent; s.innerHTML = `پیش‌نمایش <span style="background:${t.vars.surface};padding:2px 8px;border-radius:8px">کادر</span> <span style="background:${t.vars.accent};color:${t.vars['accent-ink']};padding:2px 8px;border-radius:8px">دکمه</span>`; } };
  for (const q of ['[data-bg]', '[data-acc]', '[data-card]', '[data-bright]']) $(q, box).addEventListener('input', sw); sw();
  $('[data-logo]', box).addEventListener('change', async e => {
    const f = e.target.files[0]; if (!f) return;
    try { logo = await readLogo(f); $('[data-prev]', box).innerHTML = `<img src="${logo.url}" style="width:100%;height:100%;object-fit:cover">`; $('[data-bg]', box).value = logo.bg; $('[data-acc]', box).value = logo.accent; sw(); toast('لوگو خوانده شد و رنگ‌ها از آن برداشته شد؛ اگر خواستید رنگ‌ها را عوض کنید'); }
    catch { toast('این عکس خوانده نشد'); }
  });
  $('[data-pick]', box).addEventListener('click', () => { if (!logo) return toast('اول عکس لوگو را انتخاب کنید'); $('[data-bg]', box).value = logo.bg; $('[data-acc]', box).value = logo.accent; sw(); });
  $('[data-areasave]', box).addEventListener('click', e => act(e.target, async () => { const n = await DB.owner.setArea(slug, { city: $('[data-city]', box).value, district: $('[data-dist]', box).value }, $('[data-drafts]', box).checked); if (n) toast(`${fa(n)} پیش‌نویس به‌روز شد`, 3000); }, 'شهر و محله ذخیره شد'));
  $('[data-brandsave]', box).addEventListener('click', e => act(e.target, () => DB.owner.setBrand(slug, { logoB64: logo?.b64, keepLogo: x.brand?.logo || '', bg: $('[data-bg]', box).value, accent: $('[data-acc]', box).value, ...extra() }), 'لوگو و رنگ ذخیره شد'));
  $('[data-brandclear]', box)?.addEventListener('click', e => { if (confirm('لوگو و رنگ اختصاصی برداشته شود؟')) act(e.target, () => DB.owner.setBrand(slug, { clear: true }), 'به ظاهر پیش‌فرض برگشت'); });
}
const siteOf = slug => location.origin + location.pathname + '?a=' + slug;
// «۱۲»، «۱۲٫۵»، «12.5» → عدد (میلیون تومان)
const millions = s => parseFloat(String(s ?? '').replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[٫/]/g, '.').replace(/[^\d.]/g, '')) || 0;

async function panelAgencies(pt) {
  const O = DB.owner;
  pt.innerHTML = '<div class="spin"></div>';
  try { if (!(await O.load())) return agenciesConnect(pt); }
  catch (e) { pt.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const reg = await O.registry(); REG = reg;
  const tiers = Object.fromEntries(TIER_KEYS.map(k => [k, tierFull(k)]));
  const planOpts = (withTrial) => opts([...(withTrial ? [['trial', PLANS.trial.name]] : []), ...SELL.map(p => [p, PLANS[p].name]), ...(withTrial ? [['', 'فعلا فعال نشود (بعدا تمدید می‌کنم)']] : [])], withTrial ? 'trial' : 'm1');
  // «اسم | لینک» در هر خط → [{name,url}]
  const parseSearches = txt => String(txt || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/(https:\/\/divar\.ir\/\S+)/); return m ? { name: l.replace(m[1], '').replace(/[|،,:-]+\s*$/, '').trim() || 'محدوده', url: m[1] } : null; }).filter(Boolean);
  const list = Object.entries(reg.tenants || {}).sort((a, b) => (b[1].created || '').localeCompare(a[1].created || ''));
  const now = Date.now(), daysLeft = x => x.expires ? Math.ceil((new Date(x.expires) - now) / 864e5) : 0;
  const state = x => x.active === false ? ['متوقف', 'bad'] : daysLeft(x) > 5 ? ['فعال', 'ok'] : daysLeft(x) > 0 ? ['رو به پایان', 'warn'] : ['تمام شده', 'bad'];
  const nActive = list.filter(([, x]) => x.active !== false && daysLeft(x) > 0).length;
  const sel = 'style="width:auto;min-height:32px;padding:3px 8px;font-size:13px"';
  pt.innerHTML = `
    <div class="stats" style="margin-bottom:12px">
      <div class="stat"><small>کل بنگاه‌ها</small><b>${fa(list.length)}</b></div>
      <div class="stat"><small>اشتراک فعال</small><b style="color:var(--ok)">${fa(nActive)}</b></div>
      <div class="stat"><small>نیاز به تمدید</small><b style="color:${list.length - nActive ? 'var(--bad)' : ''}">${fa(list.length - nActive)}</b></div>
    </div>
    <div class="card stack" id="ag-main" style="margin-bottom:12px"><b>🏠 بنگاه خود شما (${esc(CFG.name || 'بنگاه اصلی')})</b>${brandAreaHTML('main', reg.main || {})}</div>
    <details class="card stack" id="ag-ai" style="margin-bottom:12px"><summary style="cursor:pointer"><b>🤖 هوش مصنوعی</b> <span class="small muted">${DB.aiConf?.()?.key ? '· روشن' : '· خاموش'} — فهمیدن خواسته مشتری، تبدیل صدا به متن، نوشتن متن آگهی و کپشن</span></summary>
      <div class="stack" style="margin-top:8px">
        <p class="small muted" style="margin:0">کلید سرویس گراک (Groq) را این‌جا بچسبانید. کلید فقط در اطلاعات محرمانه بنگاه خودتان و بنگاه‌های زیرمجموعه ذخیره می‌شود، نه در کد سایت. بدون کلید هم همه چیز کار می‌کند، فقط با قاعده‌های ساده‌تر و تشخیص صدای خود مرورگر.</p>
        <input id="aik" type="password" dir="ltr" autocomplete="off" placeholder="${DB.aiConf?.()?.key ? 'کلید ثبت شده است؛ برای عوض کردن، کلید تازه را بچسبانید' : 'gsk_…'}">
        <div class="row"><button class="btn sm primary" id="aisave">ذخیره و آزمایش برای همه بنگاه‌ها</button>${DB.aiConf?.()?.key ? '<button class="btn sm ghost" id="aioff" style="color:var(--bad)">خاموش کردن</button>' : ''}</div></div></details>
    <div id="ag-new-out"></div>
    <details class="card" style="margin-bottom:12px" ${list.length ? '' : 'open'}><summary style="cursor:pointer"><b>${I.plus.replace('<svg', '<svg style="width:16px;height:16px;vertical-align:-3px"')} بنگاه جدید</b></summary>
      <form class="stack" id="ag-new" style="margin-top:10px">
        <div class="grid2"><label class="f"><span>نام بنگاه</span><input name="name" required placeholder="مثلا املاک وطن"></label>
          <label class="f"><span>نام انگلیسی (در آدرس سایت)</span><input name="slug" required dir="ltr" placeholder="vatan" pattern="[a-z][a-z0-9-]{2,24}"></label>
          <label class="f"><span>تلفن دفتر</span><input name="phone" inputmode="tel"></label>
          <label class="f"><span>شهر ثابت آگهی‌ها</span><input name="city" placeholder="مثلا کرج"></label>
          <label class="f"><span>محله ثابت آگهی‌ها</span><input name="district" placeholder="مثلا فردیس"></label>
          <label class="f"><span>سطح اشتراک</span><select name="tier">${opts(TIER_KEYS.map(k => [k, tiers[k].name]), 'silver')}</select></label></div>
        <b class="small">مدیر بنگاه</b>
        <div class="grid3"><input name="bname" required placeholder="نام و نام خانوادگی"><input name="bphone" inputmode="tel" placeholder="موبایل"><input name="bpw" required minlength="6" dir="ltr" placeholder="رمز برای او" autocomplete="off"></div>
        <label class="f"><span>مدت اشتراک</span><select name="plan">${planOpts(true)}</select></label>
        <label class="f"><span>محدوده دیوار این بنگاه — هر خط: نام محدوده و لینک جستجو در دیوار (دیده‌بان بنگاه فقط از همین‌ها آگهی می‌آورد)</span>
          <textarea name="searches" rows="2" dir="auto" placeholder="آپارتمان فروشی سعادت‌آباد https://divar.ir/s/tehran/buy-apartment/saadat-abad"></textarea></label>
        <button class="btn primary">ساخت بنگاه</button>
        <p class="small muted" style="margin:0">اپ دو مخزن جداگانه برای این بنگاه می‌سازد (اطلاعات محرمانه و آگهی‌ها). بنگاه‌ها به اطلاعات هم دسترسی ندارند.</p>
      </form></details>
    <div class="tbl" id="ag-list">${list.map(([slug, x], i) => { const [st, cls] = state(x), d = daysLeft(x), t = tiers[x.tier] || tiers.silver, hue = HUES[i % HUES.length]; return `
      <div class="card stack" data-slug="${esc(slug)}" style="border:2px solid hsl(${hue} 60% 45%);background:hsla(${hue},70%,50%,.07);margin-bottom:12px">
        <div style="height:6px;border-radius:6px;background:hsl(${hue} 60% 45%);margin:-4px 0 2px"></div>
        <div class="row"><b style="flex:1;font-size:16px">${esc(x.name)}</b>${x.trial && d > 0 ? '<span class="tag warn">آزمایشی</span>' : ''}<span class="tag ${cls}">${st}</span><span class="tag">${esc(t.name)}${PLANS[x.plan] && !x.trial ? ' · ' + PLANS[x.plan].short : ''}</span></div>
        <div class="small muted" dir="ltr" style="text-align:right">${esc(slug)} · ${esc(x.phone || '')}</div>
        <div class="small">${x.expires ? `پایان اشتراک: <b>${new Date(x.expires).toLocaleDateString('fa-IR')}</b> · ${d > 0 ? `${fa(d)} روز مانده` : `${fa(-d)} روز گذشته`}` : 'هنوز فعال نشده'}</div>
        <div class="small" data-boss></div>
        <div class="small muted" data-stats>در حال خواندن آمار…</div>
        <details class="small" data-staffbox><summary style="cursor:pointer"><b>👥 مدیرها و مشاوران این بنگاه</b> <span class="muted" data-staffn></span></summary><div class="tbl" data-staff style="margin-top:6px"></div></details>
        <div class="row">
          <select data-plan ${sel}>${planOpts(false)}</select><button class="btn sm primary" data-renew>✅ تمدید اشتراک</button>
          ${x.active === false ? '<button class="btn sm" data-on>فعال کردن دوباره</button>' : '<button class="btn sm danger" data-off>قطع اشتراک</button>'}
          <select data-tier ${sel}>${opts(TIER_KEYS.map(k => [k, tiers[k].name]), x.tier)}</select></div>
        <div class="row">
          <a class="btn sm" href="${esc(siteOf(slug))}" target="_blank" rel="noopener">سایت بنگاه</a>
          <button class="btn sm" data-copysite>کپی لینک سایت برای مشتری‌ها</button>
          ${O.hasToken(slug) ? '<button class="btn sm" data-invite>لینک دعوت مدیر اصلی بنگاه</button>' : ''}
          <a class="btn sm" href="#panel/admins">👔 افزودن یا حذف مدیر</a></div>
        ${O.hasToken(slug) ? '' : agencyTokenBox(slug, x)}
        ${brandAreaHTML(slug, x)}
        <details class="small"><summary style="cursor:pointer"><b>📍 محدوده دیوار</b> <span class="muted">(${fa((x.searches || []).length)} جستجو)</span></summary>
          <div class="stack" style="margin-top:6px"><div class="chips">${(x.searches || []).map(s => `<a class="chip" target="_blank" rel="noopener" href="${esc(s.url)}">${esc(s.name)}</a>`).join('') || '<span class="muted">هنوز محدوده‌ای تعیین نشده؛ دیده‌بان این بنگاه کار نمی‌کند</span>'}</div>
          <textarea data-srch rows="3" dir="auto" placeholder="هر خط: نام محدوده و لینک جستجو در دیوار">${esc((x.searches || []).map(s => s.name + ' ' + s.url).join('\n'))}</textarea>
          <button class="btn sm" data-srchsave style="align-self:flex-start">ذخیره محدوده</button></div></details>
        <div data-out></div>
        ${(x.history || []).length ? `<details class="small"><summary style="cursor:pointer" class="muted">سابقه اشتراک (${fa(x.history.length)})</summary>${x.history.map(h => `<div class="muted">${new Date(h.at).toLocaleDateString('fa-IR')} — ${PLANS[h.plan]?.name || fa(h.days) + ' روز'}${h.tier ? ' · ' + esc((tiers[h.tier] || tiers.silver).name) : ''}</div>`).join('')}</details>` : ''}
      </div>`; }).join('') || '<div class="empty">هنوز بنگاهی نساخته‌اید.</div>'}</div>
    <details class="card" style="margin-top:12px"><summary style="cursor:pointer"><b>⚙️ سطح‌ها</b> <span class="small muted">· سهمیه آگهی دیوار و سرعت دیده‌بان هر سطح</span></summary>
      <form class="stack" id="ag-tiers" style="margin-top:10px">
        ${TIER_KEYS.map(k => `<div class="stack" style="padding:10px;border-radius:12px;background:var(--sunk)"><div class="grid3"><label class="f"><span>نام</span><input name="${k}-name" value="${esc(tiers[k].name)}"></label>
          <label class="f"><span>آگهی دیوار در روز (۰ = نامحدود)</span><input name="${k}-daily" inputmode="numeric" value="${fa(tiers[k].daily || 0)}"></label>
          <label class="f"><span>سقف ۷ روز (۰ = نامحدود)</span><input name="${k}-weekly" inputmode="numeric" value="${fa(tiers[k].weekly || 0)}"></label>
          <label class="f"><span>سرعت دیده‌بان (ثانیه)</span><select name="${k}-every">${opts([5, 10, 20, 30, 60].map(x => [x, fa(x) + ' ثانیه']), tiers[k].every)}</select></label></div></div>`).join('')}
        <button class="btn">ذخیره سطح‌ها</button></form></details>
    <details class="card" style="margin-top:12px"><summary style="cursor:pointer"><b>☎️ پشتیبانی</b> <span class="small muted">· به بنگاه‌هایی که اشتراکشان تمام شده نمایش داده می‌شود</span></summary>
      <form class="grid3" id="ag-sup" style="margin-top:10px"><input name="name" placeholder="نام (مثلا پشتیبانی سامانه)" value="${esc(reg.support?.name || '')}"><input name="phone" inputmode="tel" placeholder="شماره تماس" value="${esc(reg.support?.phone || '')}"><button class="btn">ذخیره</button></form></details>`;

  const reload = () => { S.panel = null; panelAgencies(pt); };
  const act = async (btn, fn, ok) => { btn.disabled = true; try { await fn(); toast(ok); reload(); } catch (e) { toast(e.message, 5000); btn.disabled = false; } };
  // آمار هر بنگاه (از مخزن خودش، با توکن مدیر کل)
  for (const [slug] of list) {
    const box = $(`[data-slug="${slug}"] [data-stats]`, pt);
    O.stats(slug).then(s => {
      const card = box.closest('[data-slug]'), tt = tiers[REG.tenants[slug].tier] || tiers.silver, dl = tt.daily, wl = tt.weekly;
      const adms = s.staff.filter(p => p.role === 'admin').sort((a, b) => b.boss - a.boss);
      $('[data-boss]', card).innerHTML = adms.length ? `${adms.length > 1 ? 'مدیرهای' : 'مدیر'} بنگاه: ${adms.map(a => `<b>${esc(a.full_name)}</b>${a.boss && adms.length > 1 ? ' (اصلی)' : ''}${a.phone ? ` · <a href="tel:${esc(a.phone)}" dir="ltr">${esc(faStr(a.phone))}</a>` : ''}${a.active ? '' : ' <span class="tag bad">غیرفعال</span>'}`).join('، ')}` : '';
      const ag = s.staff.filter(p => p.role !== 'admin');
      $('[data-staffn]', card).textContent = `(${fa(adms.length)} مدیر · ${fa(ag.length)} مشاور)`;
      const rank = p => p.boss ? 2 : p.role === 'admin' ? 1 : 0;
      $('[data-staff]', card).innerHTML = s.staff.sort((a, b) => rank(b) - rank(a)).map(p => `<div class="tr" style="padding:6px 0"><div class="mid"><b>${esc(p.full_name)}</b> <span class="tag${p.role === 'admin' ? ' sale' : ''}">${p.boss ? 'مدیر اصلی بنگاه' : p.role === 'admin' ? 'مدیر' : 'مشاور'}</span>${p.active ? '' : ' <span class="tag bad">غیرفعال</span>'}
        <div class="muted">${esc(faStr(p.phone || ''))}${p.phone ? ' · ' : ''}عضو از ${p.created_at ? new Date(p.created_at).toLocaleDateString('fa-IR') : '—'} · ${fa(p.listings)} آگهی${p.last_login ? ' · آخرین ورود ' + ago(p.last_login) : ''}</div></div>
        ${p.boss ? '' : `<button class="btn sm danger" data-delst="${esc(p.id)}" data-name="${esc(p.full_name)}">حذف</button>`}</div>`).join('') || '<div class="muted">هنوز کسی عضو نشده</div>';
      $$('[data-delst]', card).forEach(b => b.addEventListener('click', () => {
        if (confirm(`«${b.dataset.name}» از «${REG.tenants[slug].name}» برای همیشه حذف شود؟\nآگهی‌هایش به نام مدیر همان بنگاه می‌ماند.`)) act(b, () => O.removeStaff(slug, b.dataset.delst), 'حذف شد');
      }));
      box.innerHTML = `${fa(s.admins)} مدیر · ${fa(s.agents)} مشاور · ${fa(s.listings)} آگهی (${fa(s.active)} فعال) · دیوار امروز: ${fa(s.divarToday)} از ${dl > 0 ? fa(dl) : 'نامحدود'} · این هفته: ${fa(s.divarWeek || 0)} از ${wl > 0 ? fa(wl) : 'نامحدود'}${s.lastLogin ? ` · آخرین ورود: ${esc(s.lastWho || '')} ${ago(s.lastLogin)}` : ''}`; })
      .catch(e => { box.textContent = 'آمار خوانده نشد: ' + e.message; });
  }
  $$('[data-slug]', pt).forEach(card => {
    const slug = card.dataset.slug, out = $('[data-out]', card);
    $('[data-renew]', card)?.addEventListener('click', e => {
      const x = REG.tenants[slug], p = $('[data-plan]', card).value;
      if (confirm(`اشتراک «${x.name}»\nمدت: ${PLANS[p].name} — سطح ${(tiers[x.tier] || tiers.silver).name}\nتمدید ثبت شود؟`)) act(e.target, () => O.renew(slug, p), 'تمدید شد ✓');
    });
    $('[data-srchsave]', card).addEventListener('click', e => {
      const raw = $('[data-srch]', card).value, list = parseSearches(raw);
      if (raw.trim() && !list.length) return toast('لینک جستجو باید با https://divar.ir/ شروع شود');
      act(e.target, () => O.setSearches(slug, list), 'محدوده ذخیره شد');
    });
    $('[data-off]', card)?.addEventListener('click', e => { if (confirm('اشتراک این بنگاه همین حالا قطع شود؟ اطلاعاتشان پاک نمی‌شود.')) act(e.target, () => O.setActive(slug, false), 'قطع شد'); });
    $('[data-on]', card)?.addEventListener('click', e => act(e.target, () => O.setActive(slug, true), 'فعال شد'));
    $('[data-tier]', card).addEventListener('change', e => act(e.target, () => O.setTier(slug, e.target.value), 'سطح اشتراک عوض شد'));
    $('[data-copysite]', card).addEventListener('click', () => copyText(siteOf(slug)));
    $('[data-invite]', card)?.addEventListener('click', async e => {
      const pw = prompt('یک رمز برای مدیر این بنگاه بنویسید (حداقل ۶ حرف). رمز قبلی او عوض می‌شود:'); if (pw == null) return;
      if (pw.length < 6) return toast('رمز باید حداقل ۶ حرف باشد');
      e.target.disabled = true;
      try { showInviteBox(out, REG.tenants[slug], await O.bossInvite(slug, pw)); } catch (err) { toast(err.message, 5000); } finally { e.target.disabled = false; }
    });
    bindTokenBox(card, slug, null, reload);
    bindBrandArea(card, slug, REG.tenants[slug], act);
  });
  bindBrandArea($('#ag-main'), 'main', reg.main || {}, act);
  $('#aisave').addEventListener('click', async e => {
    const key = $('#aik').value.trim(); if (!/^gsk_[A-Za-z0-9]{20,}$/.test(key)) return toast('کلید گراک با gsk_ شروع می‌شود؛ کامل بچسبانید');
    const b = e.target; b.disabled = true; b.textContent = 'در حال آزمایش کلید…';
    try {
      const r = await fetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: 'Bearer ' + key } }).catch(() => null);
      if (!r) throw new Error('سرویس گراک از این اینترنت در دسترس نیست (شاید فیلترشکن لازم باشد)');
      if (r.status === 401) throw new Error('کلید نامعتبر است');
      if (!r.ok) throw new Error('گراک پاسخ نداد (' + r.status + ')');
      b.textContent = 'در حال ذخیره برای همه بنگاه‌ها…';
      const { n, bad } = await DB.owner.setAiAll({ provider: 'groq', key, model: 'openai/gpt-oss-120b' });
      toast(`هوش مصنوعی برای ${fa(n)} بنگاه روشن شد${bad.length ? ' — ذخیره نشد: ' + bad.join('، ') : ''}`, 5000); S.panel = null; panelAgencies(pt);
    } catch (err) { toast(err.message, 6000); b.disabled = false; b.textContent = 'ذخیره و آزمایش برای همه بنگاه‌ها'; }
  });
  $('#aioff')?.addEventListener('click', e => { if (confirm('هوش مصنوعی برای همه بنگاه‌ها خاموش شود؟')) act(e.target, () => DB.owner.setAiAll(null), 'خاموش شد'); });
  $('#ag-new').addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target, b = $('button', f);
    b.disabled = true; b.textContent = 'در حال ساخت مخزن‌ها و فایل‌ها…';
    try {
      const r = await O.createTenant({ name: f.name.value.trim(), slug: f.slug.value.trim(), phone: f.phone.value.trim(), tier: f.tier.value, plan: f.plan.value, city: f.city.value, district: f.district.value, searches: parseSearches(f.searches.value), boss: { name: f.bname.value.trim(), phone: f.bphone.value.trim(), pw: f.bpw.value } });
      REG = await O.registry();
      const box = $('#ag-new-out');
      box.innerHTML = `<div class="card stack" style="margin-bottom:12px;border-color:var(--accent)"><h3>✅ «${esc(f.name.value)}» ساخته شد — یک قدم مانده</h3>${agencyTokenBox(r.slug, REG.tenants[r.slug], true)}<div data-out></div></div>`;
      bindTokenBox(box, r.slug, f.bpw.value, null);
      f.reset(); box.scrollIntoView({ behavior: 'smooth' });
      b.disabled = false; b.textContent = 'ساخت بنگاه';
    } catch (err) { toast(err.message, 6000); b.disabled = false; b.textContent = 'ساخت بنگاه'; }
  });
  $('#ag-tiers').addEventListener('submit', e => {
    e.preventDefault(); const f = e.target;
    const t = Object.fromEntries(TIER_KEYS.map(k => [k, { name: f[k + '-name'].value.trim() || DEF_TIERS[k].name, daily: Math.max(0, toNum(f[k + '-daily'].value) || 0), weekly: Math.max(0, toNum(f[k + '-weekly'].value) || 0), every: +f[k + '-every'].value }]));
    act($('button', f), () => O.saveTiers(t), 'سطح‌ها ذخیره شد');
  });
  $('#ag-sup').addEventListener('submit', e => { e.preventDefault(); act($('button', e.target), () => O.saveSupport({ name: e.target.name.value.trim(), phone: e.target.phone.value.trim() }), 'ذخیره شد'); });
}

/* تب «مدیران» (فقط مدیر اصلی): مدیرهای هر بنگاه — مدیر اصلی بنگاه + مدیرهای اضافه که شما تعیین می‌کنید.
   افزودن مدیر، لینک دعوت/رمز تازه، قطع دسترسی و حذف. */
async function tenantAdminsBox(box) {
  const O = DB.owner; if (!O) { box.innerHTML = ''; return; }
  try { if (!(await O.load())) { box.innerHTML = '<div class="card small row"><span style="flex:1">برای دیدن و افزودن مدیرهای بنگاه‌ها، یک بار «اتصال مدیریت کل» را در تب «بنگاه‌ها» انجام دهید.</span><a class="btn sm" href="#panel/agencies">رفتن به بنگاه‌ها</a></div>'; return; } }
  catch (e) { box.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  REG = await O.registry();
  const list = Object.entries(REG.tenants || {}).sort((a, b) => (b[1].created || '').localeCompare(a[1].created || ''));
  if (!list.length) { box.innerHTML = '<div class="muted small" style="padding:8px">هنوز بنگاهی نساخته‌اید (تب «بنگاه‌ها»).</div>'; return; }
  const again = () => tenantAdminsBox(box);
  box.innerHTML = list.map(([slug, x], i) => { const hue = HUES[i % HUES.length]; return `
    <div class="card stack" data-ts="${esc(slug)}" style="border:2px solid hsl(${hue} 60% 45%);background:hsla(${hue},70%,50%,.07);margin-bottom:12px">
      <div class="row"><b style="flex:1;font-size:16px">🏢 ${esc(x.name)}</b><span class="small muted" data-n></span></div>
      <div class="tbl" data-adl><div class="small muted">در حال خواندن…</div></div>
      ${O.hasToken(slug) ? `<details class="small"><summary style="cursor:pointer"><b>${I.plus.replace('<svg', '<svg style="width:14px;height:14px;vertical-align:-2px"')} افزودن مدیر برای ${esc(x.name)}</b></summary>
        <form class="stack" data-addadm style="margin-top:8px">
          <div class="grid3"><input name="name" required placeholder="نام و نام خانوادگی"><input name="phone" inputmode="tel" placeholder="موبایل"><input name="pw" required minlength="6" dir="ltr" placeholder="رمز برای او (حداقل ۶ حرف)" autocomplete="off"></div>
          <p class="muted" style="margin:0">این مدیر همان اختیارات مدیر بنگاه را دارد: آگهی‌ها، مشتری‌ها، فایل‌های دیوار، و افزودن یا حذف مشاور. فقط شما می‌توانید مدیر اضافه یا حذف کنید.</p>
          <button class="btn sm primary" style="align-self:flex-start">افزودن مدیر و ساخت لینک دعوت</button></form></details>`
      : '<div class="small muted">برای افزودن مدیر، اول توکن این بنگاه را در تب «بنگاه‌ها» ثبت کنید.</div>'}
      <div data-out></div></div>`; }).join('');
  for (const [slug, x] of list) {
    const card = $(`[data-ts="${slug}"]`, box), out = $('[data-out]', card);
    const act = async (btn, fn, ok) => { btn.disabled = true; try { await fn(); toast(ok); again(); } catch (e) { toast(e.message, 5000); btn.disabled = false; } };
    O.stats(slug).then(s => {
      const adms = s.staff.filter(p => p.role === 'admin').sort((a, b) => b.boss - a.boss);
      $('[data-n]', card).textContent = `${fa(adms.length)} مدیر · ${fa(s.agents)} مشاور`;
      $('[data-adl]', card).innerHTML = adms.map(a => `<div class="tr"><div class="avatar" style="width:40px;height:40px;font-size:16px">${esc((a.full_name || '؟')[0])}</div>
        <div class="mid"><b>${esc(a.full_name)} <span class="tag${a.boss ? ' ok' : ' sale'}">${a.boss ? 'مدیر اصلی بنگاه' : 'مدیر'}</span>${a.active ? '' : ' <span class="tag bad">غیرفعال</span>'}</b>
        <div class="small muted">${a.phone ? `<a href="tel:${esc(a.phone)}" dir="ltr">${esc(faStr(a.phone))}</a> · ` : ''}عضو از ${a.created_at ? new Date(a.created_at).toLocaleDateString('fa-IR') : '—'} · ${fa(a.logins || 0)} بار ورود · ${fa(a.listings)} آگهی</div>
        <div class="small muted">آخرین ورود: ${a.last_login ? ago(a.last_login) : '—'}</div>
        <div class="row" style="margin-top:4px">${O.hasToken(slug) ? `<button class="btn sm" data-ainv="${esc(a.id)}" data-name="${esc(a.full_name)}" data-phone="${esc(a.phone || '')}">رمز تازه و لینک دعوت</button>` : ''}
          ${a.boss ? '' : `<label class="check small"><input type="checkbox" data-aact="${esc(a.id)}"${a.active ? ' checked' : ''}> دسترسی فعال</label>
          <button class="btn sm danger" data-adel="${esc(a.id)}" data-name="${esc(a.full_name)}">حذف</button>`}</div></div></div>`).join('') || '<div class="small muted">هنوز مدیری ثبت نشده</div>';
      $$('[data-ainv]', card).forEach(b => b.addEventListener('click', async () => {
        const pw = prompt(`یک رمز تازه برای «${b.dataset.name}» بنویسید (حداقل ۶ حرف). رمز قبلی او عوض می‌شود:`); if (pw == null) return;
        if (pw.length < 6) return toast('رمز باید حداقل ۶ حرف باشد');
        b.disabled = true;
        try { showInviteBox(out, REG.tenants[slug], await O.adminInvite(slug, b.dataset.ainv, pw), { name: b.dataset.name, phone: b.dataset.phone }); out.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); } catch (e) { toast(e.message, 5000); } finally { b.disabled = false; }
      }));
      $$('[data-aact]', card).forEach(c => c.addEventListener('change', () => {
        if (!c.checked && !confirm('دسترسی این مدیر قطع شود؟ (اطلاعاتش پاک نمی‌شود)')) { c.checked = true; return; }
        act(c, () => O.setStaffActive(slug, c.dataset.aact, c.checked), 'ذخیره شد');
      }));
      $$('[data-adel]', card).forEach(b => b.addEventListener('click', () => {
        if (confirm(`«${b.dataset.name}» از مدیرهای «${x.name}» برای همیشه حذف شود؟\nآگهی‌هایش به نام مدیر اصلی همان بنگاه می‌ماند.`)) act(b, () => O.removeStaff(slug, b.dataset.adel), 'حذف شد');
      }));
    }).catch(e => { $('[data-adl]', card).innerHTML = `<div class="small muted">خوانده نشد: ${esc(e.message)}</div>`; });
    $('[data-addadm]', card)?.addEventListener('submit', async e => {
      e.preventDefault(); const f = e.target, b = $('button', f), who = { name: f.name.value.trim(), phone: f.phone.value.trim() };
      b.disabled = true; b.textContent = 'در حال افزودن…';
      try {
        const r = await O.addAdmin(slug, { ...who, pw: f.pw.value });
        toast('مدیر اضافه شد ✓'); f.reset(); b.disabled = false; b.textContent = 'افزودن مدیر و ساخت لینک دعوت';
        const keep = document.createElement('div'); showInviteBox(keep, REG.tenants[slug], r.link, who);
        await tenantAdminsBox(box); $(`[data-ts="${slug}"] [data-out]`, box)?.appendChild(keep); keep.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      } catch (err) { toast(err.message, 6000); b.disabled = false; b.textContent = 'افزودن مدیر و ساخت لینک دعوت'; }
    });
  }
}

// ثبت توکن مخصوص یک بنگاه (فقط به دو مخزن همان بنگاه دسترسی دارد)
function agencyTokenBox(slug, x, fresh) {
  const n1 = x.privateRepo.split('/')[1], n2 = x.publicRepo.split('/')[1];
  return `<div class="stack" data-tokbox style="padding:10px;border-radius:12px;background:var(--sunk)">
    <b class="small">${fresh ? 'قدم آخر: ' : '⚠️ '}رمز مخزن (توکن) این بنگاه</b>
    <ol class="small" style="padding-inline-start:18px;margin:0;line-height:1.9">
      <li><a href="https://github.com/settings/personal-access-tokens/new?name=amlak-${encodeURIComponent(slug)}&expires_in=365&contents=write" target="_blank" rel="noopener">این لینک</a> را باز کنید.</li>
      <li>Repository access: <b>Only select repositories</b> ← فقط این دو: <b dir="ltr">${esc(n1)}</b> و <b dir="ltr">${esc(n2)}</b></li>
      <li>Contents: <b>Read and write</b> ← Generate token ← کپی</li></ol>
    <div class="row"><input data-tok dir="ltr" placeholder="github_pat_…" style="flex:1;min-width:180px" autocomplete="off"><button class="btn sm primary" data-toksave>ثبت توکن</button></div></div>`;
}
function bindTokenBox(root, slug, bossPw, after) {
  const btn = $('[data-toksave]', root); if (!btn) return;
  btn.addEventListener('click', async () => {
    const tok = $('[data-tok]', root).value.trim(); if (!tok) return toast('توکن را بچسبانید');
    btn.disabled = true; btn.textContent = 'در حال بررسی…';
    try {
      await DB.owner.setTenantToken(slug, tok);
      toast('توکن ثبت شد ✓');
      if (bossPw) { $('[data-tokbox]', root).remove(); showInviteBox($('[data-out]', root), REG.tenants[slug], await DB.owner.bossInvite(slug, bossPw)); }
      else if (after) after();
    } catch (e) { toast(e.message, 6000); btn.disabled = false; btn.textContent = 'ثبت توکن'; }
  });
}
function showInviteBox(box, x, link, who) {
  const boss = who ? `${who.name} (مدیر ${x.name})` : 'مدیر ' + x.name;
  const msg = `سلام${who ? ' ' + who.name : ''}،\n${who ? `شما به‌عنوان مدیر ${x.name} در سامانه املاک تعریف شدید.` : `پنل ${x.name} در سامانه املاک آماده است.`}\nاین لینک را روی گوشی خود باز کنید و رمز را بزنید:\n${link}\nرمز را جداگانه به شما می‌گویم.\n\nسایت آگهی‌های شما برای مشتری‌ها:\n${siteOf(Object.keys(REG.tenants).find(k => REG.tenants[k] === x))}`;
  const wa = who?.phone || x.phone;
  box.innerHTML = `<div class="stack" style="padding:10px;border-radius:12px;border:1px solid var(--accent)"><b class="small">لینک دعوت ${esc(boss)}</b>
    <p class="small muted" style="margin:0">لینک را بفرستید و <b>رمز را جداگانه</b> بگویید.</p>
    <input readonly dir="ltr" value="${esc(link)}" onclick="this.select()">
    <div class="row"><button class="btn sm" data-cp>کپی لینک</button>${wa ? `<a class="btn sm primary" target="_blank" rel="noopener" href="https://wa.me/${esc(waPhone(wa))}?text=${encodeURIComponent(msg)}">${I.chat} ${who?.phone ? 'واتس‌اپ به ' + esc(who.name) : 'واتس‌اپ به دفتر'}</a>` : ''}</div></div>`;
  $('[data-cp]', box).addEventListener('click', () => copyText(link));
}

// یک بار: اتصال «مدیریت کل» (توکنی که به همه مخزن‌های شما دسترسی دارد و می‌تواند مخزن بسازد)
function agenciesConnect(pt) {
  pt.innerHTML = `<div class="card stack" style="max-width:640px">
    <h3>🔐 اتصال مدیریت کل — یک بار</h3>
    <p class="small muted" style="margin:0">برای ساختن بنگاه‌ها، اپ به یک توکن کلی نیاز دارد که فقط روی دستگاه شما و رمزگذاری‌شده با رمز ورود خودتان نگه داشته می‌شود. مشاوران و بنگاه‌ها هرگز آن را نمی‌بینند.</p>
    <ol class="small" style="padding-inline-start:18px;margin:0;line-height:2">
      <li><a href="https://github.com/settings/personal-access-tokens/new?name=amlak-master&expires_in=365&contents=write&administration=write" target="_blank" rel="noopener">این لینک</a> را باز کنید.</li>
      <li>Repository access: <b>All repositories</b></li>
      <li>Permissions: <b>Administration</b> و <b>Contents</b> هر دو روی <b>Read and write</b> ← Generate token ← کپی</li></ol>
    <form class="stack" id="ag-m"><input name="tok" required dir="ltr" placeholder="github_pat_…" autocomplete="off">
      <input name="pw" type="password" required dir="ltr" placeholder="رمز ورود خودتان (برای قفل کردن خزانه)" autocomplete="current-password">
      <button class="btn primary">اتصال</button></form></div>`;
  $('#ag-m').addEventListener('submit', async e => {
    e.preventDefault(); const b = $('button', e.target); b.disabled = true; b.textContent = 'در حال بررسی…';
    try { await DB.owner.setMaster(e.target.tok.value, e.target.pw.value); toast('وصل شد ✓'); panelAgencies(pt); }
    catch (err) { toast(err.message, 6000); b.disabled = false; b.textContent = 'اتصال'; }
  });
}

/* ---------- CRM: فقط برای مدیر اصلی سامانه ----------
   شماره مدیر اصلی هر بنگاه، مشاوران و مالکان ملک‌ها (با محله/شهر)، به‌تفکیک بنگاه. */
async function panelCRM(pt) {
  pt.innerHTML = '<div class="spin"></div><p class="small muted" style="text-align:center">در حال خواندن اطلاعات همه بنگاه‌ها…</p>';
  let data;
  try { try { await DB.owner.load(); } catch { } data = await DB.owner.crm(); }
  catch (e) { pt.innerHTML = `<div class="empty">${esc(e.message)}</div>`; return; }
  const F = S.crmF || (S.crmF = { q: '', type: 'all', ag: '' });
  const TYPES = [['all', 'همه'], ['boss', 'مدیران بنگاه'], ['staff', 'مشاوران'], ['owner', 'مالکان ملک']];
  const n = k => data.reduce((s, a) => s + (k === 'boss' ? (a.boss ? 1 : 0) : a[k === 'staff' ? 'staff' : 'owners'].length), 0);
  const norm = s => toEnDigits(String(s || '')).replace(/ي/g, 'ی').replace(/ك/g, 'ک').toLowerCase();
  const tel = ph => ph ? `<a href="tel:${esc(toEnDigits(ph))}" dir="ltr">${esc(faStr(ph))}</a> · <a class="small" target="_blank" rel="noopener" href="https://wa.me/${esc(waPhone(ph))}">واتس‌اپ</a>` : '<span class="muted">بدون شماره</span>';
  const linkOf = (a, id) => a.mine ? `#l/${id}` : siteOf(a.slug) + `#l/${id}`;
  const rowsOf = a => [
    ...(a.boss ? [{ type: 'boss', a, name: a.boss.name, phone: a.boss.phone }] : []),
    ...a.staff.map(s => ({ type: 'staff', a, name: s.name, phone: s.phone, extra: s.role === 'admin' ? 'مدیر' : 'مشاور', off: !s.active })),
    ...a.owners.map(o => ({ type: 'owner', a, name: o.name, phone: o.phone, o }))];
  const match = r => (F.type === 'all' || F.type === r.type) && (!F.ag || F.ag === r.a.slug) &&
    (!F.q || norm([r.name, r.phone, r.o?.district, r.o?.city, r.o?.title, r.a.name].join(' ')).includes(norm(F.q)));
  pt.innerHTML = `
    <p class="small muted" style="margin-top:0">🔒 این بخش فقط برای شما (مدیر اصلی سامانه) نمایش داده می‌شود. مدیران و مشاوران بنگاه‌ها آن را نمی‌بینند.</p>
    ${data[0]?.noMaster ? '<div class="card small" style="border-color:var(--warn);margin-bottom:10px">⚠️ برای دیدن شماره‌های بنگاه‌های زیرمجموعه، اول در تب «بنگاه‌ها» «اتصال مدیریت کل» را انجام دهید. فعلا فقط بنگاه خود شما نمایش داده می‌شود.</div>' : ''}
    <div class="stats" style="margin-bottom:12px">
      <div class="stat"><small>بنگاه‌ها</small><b>${fa(data.length)}</b></div>
      <div class="stat"><small>مدیران بنگاه</small><b>${fa(n('boss'))}</b></div>
      <div class="stat"><small>مشاوران</small><b>${fa(n('staff'))}</b></div>
      <div class="stat"><small>مالکان ملک</small><b>${fa(n('owner'))}</b></div></div>
    <div class="card stack" style="margin-bottom:12px;position:sticky;top:0;z-index:5">
      <input id="crq" placeholder="جستجو: نام، شماره، محله، شهر، عنوان آگهی…" value="${esc(F.q)}">
      <div class="row" style="gap:6px;flex-wrap:wrap"><div class="chips" id="crt">${TYPES.map(([k, t]) => `<button class="chip${F.type === k ? ' on' : ''}" data-ty="${k}">${t}</button>`).join('')}</div>
        <select id="crag" style="width:auto;min-height:32px;padding:3px 8px;font-size:13px"><option value="">همه بنگاه‌ها</option>${data.map(a => `<option value="${esc(a.slug)}"${F.ag === a.slug ? ' selected' : ''}>${esc(a.name)}</option>`).join('')}</select>
        <span style="flex:1"></span><button class="btn sm" id="crx">⬇️ خروجی اکسل</button></div>
      <div class="small muted" id="crn"></div></div>
    <div id="crl"></div>`;
  const draw = () => {
    let total = 0;
    $('#crl').innerHTML = data.map((a, i) => {
      const rs = rowsOf(a).filter(match); total += rs.length;
      if (!rs.length && (F.q || F.ag || F.type !== 'all')) return '';
      const hue = HUES[i % HUES.length], sec = (ty, title) => { const r = rs.filter(x => x.type === ty); return r.length ? `<div class="stack" style="gap:4px"><b class="small">${title} (${fa(r.length)})</b>
        ${r.map(x => `<div class="tr" style="padding:6px 8px;border-radius:10px;background:var(--card,#fff)"><div class="mid">
          <b>${esc(x.name || '(بدون نام)')}</b>${x.extra ? ` <span class="tag">${x.extra}</span>` : ''}${x.off ? ' <span class="tag bad">غیرفعال</span>' : ''}
          <div class="small">${tel(x.phone)}</div>
          ${x.o ? `<div class="small muted">📍 ${esc([x.o.city, x.o.district].filter(Boolean).join('، ') || 'محله ثبت نشده')}${x.o.address ? ' — ' + esc(x.o.address) : ''}</div>
            <div class="small muted">${esc([DEAL_NAME[x.o.deal], PTYPES[x.o.ptype]].filter(Boolean).join(' · '))} · <a href="${esc(linkOf(a, x.o.id))}" target="_blank" rel="noopener">آگهی کد ${fa(x.o.id)}</a> — ${esc(x.o.title)}${x.o.status === 'hidden' ? ' <span class="tag">پیش‌نویس</span>' : ''}</div>` : ''}
        </div></div>`).join('')}</div>` : ''; };
      return `<div class="card stack" style="border:2px solid hsl(${hue} 60% 45%);background:hsla(${hue},70%,50%,.07);margin-bottom:12px">
        <div style="height:6px;border-radius:6px;background:hsl(${hue} 60% 45%);margin:-4px 0 2px"></div>
        <div class="row"><b style="flex:1;font-size:16px">${esc(a.name)}${a.mine ? ' <span class="tag ok">بنگاه شما</span>' : ''}</b>${a.office ? `<span class="small">دفتر: ${tel(a.office)}</span>` : ''}</div>
        ${a.error ? `<div class="small" style="color:var(--bad)">اطلاعات این بنگاه خوانده نشد: ${esc(a.error)}</div>` : ''}
        ${sec('boss', '👔 مدیر اصلی بنگاه')}${sec('staff', '👥 مشاوران')}${sec('owner', '🏠 مالکان ملک')}
        ${rs.length ? '' : '<div class="small muted">هنوز شماره‌ای ثبت نشده</div>'}</div>`;
    }).join('') || '<div class="empty">موردی پیدا نشد.</div>';
    $('#crn').textContent = `${fa(total)} شماره`;
  };
  $('#crq').addEventListener('input', e => { F.q = e.target.value; draw(); });
  $$('#crt [data-ty]').forEach(b => b.addEventListener('click', () => { F.type = b.dataset.ty; $$('#crt [data-ty]').forEach(x => x.classList.toggle('on', x === b)); draw(); }));
  $('#crag').addEventListener('change', e => { F.ag = e.target.value; draw(); });
  $('#crx').addEventListener('click', () => {
    const TN = { boss: 'مدیر بنگاه', staff: 'مشاور', owner: 'مالک' };
    const rows = data.flatMap(rowsOf).filter(match).map(r => [r.a.name, TN[r.type], r.name, toEnDigits(r.phone || ''), r.o?.city || '', r.o?.district || '', r.o?.address || '',
      r.o ? [DEAL_NAME[r.o.deal], PTYPES[r.o.ptype]].filter(Boolean).join(' ') : '', r.o?.id || '', r.o?.title || '']);
    const head = ['بنگاه', 'نوع', 'نام', 'شماره', 'شهر', 'محله', 'آدرس', 'معامله', 'کد آگهی', 'عنوان آگهی'];
    const csv = '﻿' + [head, ...rows].map(r => r.map(c => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\r\n');
    const link = document.createElement('a'); link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = `CRM-${dayKey()}.csv`; document.body.append(link); link.click();
    setTimeout(() => { URL.revokeObjectURL(link.href); link.parentNode?.removeChild(link); }, 1000);
    toast(`${fa(rows.length)} ردیف در فایل اکسل ذخیره شد`);
  });
  draw();
}
