/* تب «رنگ‌بندی»: هر کس رنگ برنامه را برای خودش عوض می‌کند؛ مدیر بنگاه برای پنل همه یا کل برنامه هم می‌تواند.
   رنگ شخصی روی حساب همان نفر و رنگ بنگاه در داده‌های خود بنگاه ذخیره می‌شود (هسته: effTheme در app.js). */
const THEMES = [
  ['مشکی و طلایی', '#0b0b0c', '#34363a', '#d4ad45'], ['مشکی و نقره‌ای', '#0b0b0c', '#2c2e33', '#c9ced6'], ['سرمه‌ای', '#0d1630', '#1d2a4d', '#7db0ff'],
  ['سبز تیره', '#0b1d18', '#17332b', '#4cc3a6'], ['زرشکی تیره', '#1d0c11', '#38191f', '#ee97a6'], ['کرم و طلایی', '#f8f4ea', '#fffdf8', '#8f7326'],
  ['سفید و سبز', '#f3f7f4', '#ffffff', '#0f5c4d'], ['سفید و آبی', '#f2f6fb', '#ffffff', '#1f5fbf'], ['سفید و بنفش', '#f6f3fb', '#ffffff', '#6b46b5'], ['سفید و سرخابی', '#fcf3f6', '#ffffff', '#b02a55']
];
function panelThemeTab(pt) {
  const admin = isAdmin(), own = !!S.me.theme?.bg, cur = effTheme('panel');
  const css = n => getComputedStyle(document.documentElement).getPropertyValue('--' + n).trim();
  const hx = (v, d) => hex2rgb(v) ? v : d;
  let t = { bg: hx(cur?.bg, hx(css('bg'), '#f6f4ef')), box: hx(css('surface'), '#ffffff'), accent: hx(cur?.accent, hx(css('accent'), '#0f5c4d')) };
  pt.innerHTML = `<div class="card stack" style="max-width:640px">
    <h3>🎨 رنگ‌بندی برنامه</h3>
    <p class="small muted" style="margin:0">یک رنگ را بزنید؛ همین صفحه فوری عوض می‌شود تا ببینید. تا وقتی «ذخیره» را نزنید چیزی ثبت نمی‌شود.</p>
    <div id="thp" style="display:grid;grid-template-columns:repeat(auto-fill,minmax(128px,1fr));gap:8px">${THEMES.map(([n, bg, box, ac], i) => `<button type="button" data-th="${i}" style="cursor:pointer;background:${bg};border:2px solid ${mixc(bg, ac, .4)};border-radius:14px;padding:8px;text-align:center;font:inherit">
      <span style="display:flex;gap:6px;align-items:center;background:${box};border-radius:9px;padding:7px;margin-bottom:5px"><i style="width:22px;height:14px;border-radius:5px;background:${ac}"></i><i style="flex:1;height:5px;border-radius:9px;background:${lumc(bg) < .45 ? '#fffdf6' : '#1d2421'};opacity:.6"></i></span>
      <b style="font-size:13px;color:${lumc(bg) < .45 ? '#fffdf6' : '#1d2421'}">${n}</b></button>`).join('')}</div>
    <b>یا رنگ دلخواه خودتان</b>
    <div class="grid3">${[['bg', 'پس‌زمینه'], ['box', 'کادرها'], ['accent', 'دکمه‌ها و نوشته‌های مهم']].map(([k, n]) => `<label class="f"><span>${n}</span><input type="color" data-c="${k}" style="height:44px;padding:4px;cursor:pointer"></label>`).join('')}</div>
    ${admin ? `<fieldset style="border:1px solid var(--line);border-radius:12px;margin:0;padding:8px 12px" class="stack"><legend class="small">این رنگ برای چه کسی باشد؟</legend>
      <label class="check"><input type="radio" name="thw" value="me" checked> فقط خودم</label>
      <label class="check"><input type="radio" name="thw" value="panel"> پنل همه: خودم، مدیرها و مشاورها</label>
      <label class="check"><input type="radio" name="thw" value="all"> کل برنامه: پنل همه و سایتی که مشتری‌ها می‌بینند</label></fieldset>` : '<p class="small muted" style="margin:0">این رنگ فقط برای خود شماست؛ بقیه و مشتری‌ها همان رنگ بنگاه را می‌بینند.</p>'}
    <div class="row"><button class="btn primary" id="ths" style="flex:1">ذخیره رنگ‌بندی</button>
      ${own ? '<button class="btn" id="thr">برگشت من به رنگ بنگاه</button>' : ''}${admin && THM.agency ? '<button class="btn ghost" id="tha">برگشت بنگاه به رنگ اولیه</button>' : ''}</div>
    <p class="small muted" style="margin:0">هر مشاور هم از همین تب می‌تواند رنگ خودش را عوض کند؛ رنگ شخصی هر نفر روی رنگ بنگاه می‌نشیند و روی همه گوشی‌هایش می‌آید.</p></div>`;
  const inputs = () => $$('[data-c]', pt).forEach(i => { i.value = t[i.dataset.c]; }); inputs();
  const show = () => previewTheme(normTheme(t));
  $$('[data-th]', pt).forEach(b => b.addEventListener('click', () => { const [, bg, box, accent] = THEMES[+b.dataset.th]; t = { bg, box, accent }; inputs(); show(); }));
  $$('[data-c]', pt).forEach(i => i.addEventListener('input', () => { t = { ...t, [i.dataset.c]: i.value }; show(); }));
  const act = (id, fn, msg) => $(id, pt)?.addEventListener('click', async e => {
    const b = e.currentTarget; if (b.disabled) return; b.disabled = true;
    try { await fn(); S.agents = null; brandMode('panel'); toast(msg, 3000); if ($('#ths')) viewPanel('theme'); } catch (err) { toast(err.message); b.disabled = false; }
  });
  const mine = async v => { await DB.updateProfile(S.me.id, { theme: v }); S.me.theme = v; };
  act('#ths', async () => {
    const who = admin ? $('[name=thw]:checked', pt).value : 'me', v = normTheme(t);
    if (who === 'me') return mine(v);
    setAgencyTheme(await DB.setTheme(who, v));
    if (S.me.theme) await mine(null);   // رنگ شخصی قبلی مدیر، رنگ تازه بنگاه را نپوشاند
  }, 'رنگ‌بندی ذخیره شد');
  act('#thr', () => mine(null), 'به رنگ بنگاه برگشت');
  act('#tha', async () => { if (!confirm('رنگ بنگاه برای همه به رنگ اولیه برگردد؟')) throw new Error('انجام نشد'); setAgencyTheme(await DB.setTheme('reset')); }, 'رنگ بنگاه به حالت اولیه برگشت');
}
