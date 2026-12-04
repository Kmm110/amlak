'use strict';
/* دفتر مشتری‌ها + جفت کردن خودکار فایل با مشتری + هوش مصنوعی (گراک) + صدا + پوستر/استوری/کاتالوگ.
   همه به فایل app.js تکیه دارد (DB، S، toast، esc، fa، money، PTYPES، FEATURES، ...). */

/* ---------------- هوش مصنوعی ---------------- */
const AI_DEF_MODEL = 'openai/gpt-oss-120b';
const AI_FALLBACK = ['qwen/qwen3.8-27b', 'openai/gpt-oss-20b'];
const aiOn = () => !!DB.aiConf?.()?.key;
async function aiChat(messages, { json = false, max = 900 } = {}) {
  const c = DB.aiConf?.(); if (!c?.key) throw new Error('هوش مصنوعی تنظیم نشده است');
  let last;
  for (const model of [c.model || AI_DEF_MODEL, ...AI_FALLBACK.filter(m => m !== c.model)]) {
    const body = { model, messages, max_tokens: max, temperature: .3, ...(json ? { response_format: { type: 'json_object' } } : {}), ...(/gpt-oss/.test(model) ? { reasoning_effort: 'low' } : {}) };
    let r;
    try { r = await fetch('https://api.groq.com/openai/v1/chat/completions', { method: 'POST', headers: { Authorization: 'Bearer ' + c.key, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    catch { throw new Error('اتصال به سرویس هوش مصنوعی برقرار نشد (شاید به فیلترشکن نیاز باشد)'); }
    if (r.ok) { const j = await r.json(); return j.choices?.[0]?.message?.content || ''; }
    last = r.status;
    if (r.status === 401) throw new Error('کلید هوش مصنوعی نامعتبر است');
    if (r.status === 403) throw new Error('سرویس هوش مصنوعی از این اینترنت پاسخ نمی‌دهد (شاید به فیلترشکن نیاز باشد)');
    if (r.status === 429) throw new Error('سهمیه رایگان هوش مصنوعی فعلا پر است؛ چند دقیقه بعد دوباره امتحان کنید');
  }
  throw new Error('هوش مصنوعی پاسخ نداد (' + last + ')');
}
const pickJson = t => { const m = String(t || '').match(/\{[\s\S]*\}/); if (!m) throw new Error('پاسخ نامفهوم'); return JSON.parse(m[0]); };

/* ---------------- صدا ← متن ----------------
   با کلید: ضبط و فرستادن به Whisper (دقیق‌تر). بدون کلید: تشخیص گفتار خود مرورگر (کروم اندروید فارسی را می‌فهمد). */
function micButton(btn, target, onDone) {
  let rec = null, chunks = [], sr = null;
  const set = on => { btn.classList.toggle('primary', on); btn.textContent = on ? '⏹ پایان صحبت' : '🎤 بگویید'; };
  const put = txt => { if (!txt) return; target.value = (target.value ? target.value.trim() + ' ' : '') + txt.trim(); target.dispatchEvent(new Event('input')); onDone?.(); };
  btn.addEventListener('click', async () => {
    if (rec) { rec.stop(); return; }
    if (sr) { sr.stop(); return; }
    if (aiOn() && navigator.mediaDevices?.getUserMedia && window.MediaRecorder) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        chunks = []; rec = new MediaRecorder(stream);
        rec.ondataavailable = e => e.data.size && chunks.push(e.data);
        rec.onstop = async () => {
          stream.getTracks().forEach(t => t.stop()); set(false); const blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' }); rec = null;
          btn.disabled = true; btn.textContent = 'در حال تبدیل صدا…';
          try {
            const fd = new FormData(); fd.append('file', blob, 'voice.webm'); fd.append('model', 'whisper-large-v3'); fd.append('language', 'fa'); fd.append('response_format', 'json');
            const r = await fetch('https://api.groq.com/openai/v1/audio/transcriptions', { method: 'POST', headers: { Authorization: 'Bearer ' + DB.aiConf().key }, body: fd });
            if (!r.ok) throw new Error(r.status === 403 ? 'سرویس از این اینترنت پاسخ نمی‌دهد' : 'خطای ' + r.status);
            put((await r.json()).text);
          } catch (e) { toast('تبدیل صدا انجام نشد: ' + e.message, 5000); }
          finally { btn.disabled = false; set(false); }
        };
        rec.start(); set(true); toast('صحبت کنید؛ تمام شد دکمه را دوباره بزنید', 3000); return;
      } catch { rec = null; }
    }
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) return toast('این مرورگر تشخیص صدا ندارد؛ از کروم استفاده کنید', 4000);
    sr = new SR(); sr.lang = 'fa-IR'; sr.interimResults = false; sr.continuous = true;
    sr.onresult = e => { for (let i = e.resultIndex; i < e.results.length; i++) if (e.results[i].isFinal) put(e.results[i][0].transcript); };
    sr.onend = () => { sr = null; set(false); };
    sr.onerror = e => toast('تشخیص صدا: ' + (e.error === 'not-allowed' ? 'اجازه میکروفون داده نشد' : e.error), 4000);
    sr.start(); set(true);
  });
}

/* ---------------- فهمیدن خواسته مشتری ---------------- */
const nfa = s => toEnDigits(String(s || '')).replace(/ي/g, 'ی').replace(/ك/g, 'ک').replace(/‌/g, ' ').replace(/\s+/g, ' ').trim();
const WORDN = { یک: 1, دو: 2, سه: 3, چهار: 4, پنج: 5, شش: 6 };
const PT_WORDS = [['apartment', /آپارتمان|واحد|برج/], ['villa', /ویلا|ویلایی|خانه/], ['land', /زمین|کلنگی/], ['commercial', /مغازه|تجاری/], ['office', /دفتر|اداری/], ['garden', /باغ/]];
// بدون هوش مصنوعی: قاعده‌ها + محله‌هایی که در آگهی‌های همین بنگاه وجود دارد
function parseWantRules(text, knownDistricts = []) {
  const s = nfa(text), w = { ptypes: [], districts: [], features: [] }, M = v => window.Divar ? Divar.parseMoney(v) : null;
  w.deal = /اجاره|رهن|ودیعه|مستاجر/.test(s) ? 'rent' : 'sale';
  for (const [k, re] of PT_WORDS) if (re.test(s)) w.ptypes.push(k);
  let m = s.match(/(\d{2,4})\s*(?:تا|-|الی)\s*(\d{2,4})\s*(?:متر|متری)/); if (m) { w.areaMin = +m[1]; w.areaMax = +m[2]; }
  else if ((m = s.match(/(\d{2,4})\s*(?:متر|متری)/))) { w.areaMin = Math.round(+m[1] * .9); w.areaMax = Math.round(+m[1] * 1.1); }
  m = s.match(/(\d|یک|دو|سه|چهار|پنج)\s*(?:خواب|خوابه)/); if (m) w.roomsMin = WORDN[m[1]] ?? +m[1];
  if (w.deal === 'rent') {
    m = s.match(/(?:رهن|ودیعه)(?:\s*کامل)?\s*([\d.]+\s*(?:میلیارد|میلیون)(?:\s*و\s*[\d.]+\s*میلیون)?)/); if (m) w.depositMax = M(m[1]);
    m = s.match(/اجاره(?:\s*ماهانه|\s*ماهی)?\s*([\d.]+\s*(?:میلیون|هزار))/); if (m) w.rentMax = M(m[1]);
  } else {
    m = s.match(/(?:تا|حداکثر|زیر|بودجه)\s*([\d.]+\s*(?:میلیارد|میلیون)(?:\s*و\s*[\d.]+\s*میلیون)?)/) || s.match(/([\d.]+\s*میلیارد)/); if (m) w.priceMax = M(m[1]);
  }
  for (const f of FEATURES) if (s.includes(nfa(f).split(' ')[0])) w.features.push(f);
  for (const d of knownDistricts) if (d && s.includes(nfa(d))) w.districts.push(d);
  return w;
}
async function parseWant(text, knownDistricts = []) {
  if (!aiOn()) return { want: parseWantRules(text, knownDistricts), by: 'rules' };
  try {
    const sys = 'تو دستیار یک بنگاه املاک ایرانی هستی. درخواست مشتری را به JSON تبدیل کن. فقط این کلیدها: deal ("sale" یا "rent")، ptypes (آرایه‌ای از apartment, villa, land, commercial, office, garden)، districts (آرایه نام محله‌ها به فارسی)، areaMin، areaMax (متر)، roomsMin، priceMax (تومان، فقط خرید)، depositMax (تومان)، rentMax (تومان در ماه)، features (آرایه از: ' + FEATURES.join('، ') + '). عددها را کامل به تومان بنویس (۱۲ میلیارد = 12000000000). اگر چیزی گفته نشده، آن کلید را نگذار.';
    const j = pickJson(await aiChat([{ role: 'system', content: sys }, { role: 'user', content: text }], { json: true, max: 700 }));
    const w = { deal: j.deal === 'rent' ? 'rent' : 'sale', ptypes: (j.ptypes || []).filter(p => PTYPES[p]), districts: (j.districts || []).map(String), features: (j.features || []).filter(f => FEATURES.includes(f)) };
    for (const k of ['areaMin', 'areaMax', 'roomsMin', 'priceMax', 'depositMax', 'rentMax']) if (+j[k] > 0) w[k] = Math.round(+j[k]);
    return { want: w, by: 'ai' };
  } catch (e) { toast(e.message + ' — با قاعده‌های خود برنامه فهمیده شد', 4500); return { want: parseWantRules(text, knownDistricts), by: 'rules' }; }
}
function wantText(w) {
  if (!w) return '';
  const p = [w.deal === 'rent' ? 'اجاره' : 'خرید', (w.ptypes || []).map(x => PTYPES[x]).join('/'),
    w.areaMin || w.areaMax ? `${w.areaMin ? fa(w.areaMin) : '؟'} تا ${w.areaMax ? fa(w.areaMax) : '؟'} متر` : '', w.roomsMin ? `${fa(w.roomsMin)} خواب به بالا` : '',
    (w.districts || []).length ? w.districts.join('، ') : '',
    w.priceMax ? 'تا ' + money(w.priceMax) : '', w.depositMax ? 'رهن تا ' + money(w.depositMax, false) : '', w.rentMax ? 'اجاره تا ' + money(w.rentMax, false) : '',
    (w.features || []).join('، ')];
  return p.filter(Boolean).join(' · ');
}

/* ---------------- جفت کردن فایل با مشتری ----------------
   خروجی: { score: ۰ تا ۱۰۰، why: دلیل‌های جور بودن، warn: اختلاف‌ها } یا null اگر اصلا جور نیست. */
const RENT_K = 100 / 3;   // هر یک میلیون اجاره ≈ ۳۳ میلیون رهن (عرف بازار)
function matchScore(w, l) {
  if (!w || !l || ['sold', 'rented'].includes(l.status)) return null;
  const ldeal = l.deal === 'misc' ? 'sale' : l.deal;
  if (w.deal && ldeal !== w.deal) return null;
  if ((w.ptypes || []).length && !w.ptypes.includes(l.ptype)) return null;
  let pts = 0, max = 0; const why = [], warn = [];
  if ((w.districts || []).length) {
    max += 30; const hay = nfa([l.district, l.city, l.title].join(' '));
    if (w.districts.some(d => d && hay.includes(nfa(d)))) { pts += 30; why.push('محله ' + (l.district || '')); } else warn.push('محله: ' + (l.district || 'نامشخص'));
  }
  const near = (v, cap, label) => {   // مقایسه با بودجه
    max += 30; if (!v) { pts += 10; warn.push(label + ' ثبت نشده'); return true; }
    if (v <= cap) { pts += 30; why.push('در بودجه'); return true; }
    if (v <= cap * 1.1) { pts += 15; warn.push('کمی بالاتر از بودجه'); return true; }
    if (v <= cap * 1.2) { pts += 5; warn.push('۲۰٪ بالاتر از بودجه'); return true; }
    return false;
  };
  if (w.deal === 'rent' && (w.depositMax || w.rentMax)) {
    const cap = (w.depositMax || 0) + (w.rentMax || 0) * RENT_K, v = (l.deposit || 0) + (l.rent || 0) * RENT_K;
    if (!near(v, cap, 'رهن و اجاره')) return null;
  } else if (w.priceMax && !near(l.price, w.priceMax, 'قیمت')) return null;
  if (w.areaMin || w.areaMax) {
    max += 20; const a = l.area || l.land_area, lo = w.areaMin || 0, hi = w.areaMax || 1e9;
    if (!a) { pts += 8; warn.push('متراژ ثبت نشده'); }
    else if (a >= lo && a <= hi) { pts += 20; why.push(fa(a) + ' متر'); }
    else if (a >= lo * .9 && a <= hi * 1.1) { pts += 10; warn.push(fa(a) + ' متر (نزدیک)'); }
    else warn.push(fa(a) + ' متر');
  }
  if (w.roomsMin) { max += 10; if ((l.rooms ?? -1) >= w.roomsMin) { pts += 10; why.push(fa(l.rooms) + ' خواب'); } else warn.push(l.rooms != null ? fa(l.rooms) + ' خواب' : 'تعداد خواب نامشخص'); }
  for (const f of w.features || []) { max += 5; if ((l.features || []).includes(f)) { pts += 5; why.push(f); } else warn.push('بدون ' + f); }
  return { score: max ? Math.round(pts * 100 / max) : 50, why, warn };
}
function matchesFor(b, listings, min = 40) {
  return listings.map(l => ({ l, m: matchScore(b.want, l) })).filter(x => x.m && x.m.score >= min && !(b.dismissed || []).includes(x.l.id))
    .sort((a, z) => z.m.score - a.m.score || (z.l.created_at || '').localeCompare(a.l.created_at || ''));
}
async function loadBuyers(force) { if (force || !S.buyers) S.buyers = await DB.buyers(); return S.buyers; }
// وقتی فایل تازه‌ای ثبت یا از دیوار آورده شد: مشتری‌های جور را خبر بده
async function notifyMatches(l, src = 'فایل تازه') {
  try {
    const bs = (await loadBuyers(true)).filter(b => b.status !== 'done' && (isAdmin() || b.agent_id === S.me?.id));
    const hit = bs.map(b => ({ b, m: matchScore(b.want, l) })).filter(x => x.m && x.m.score >= 70);
    if (hit.length) notify(`🎯 ${src} برای ${fa(hit.length)} مشتری`, hit.map(x => `${x.b.name} (${fa(x.m.score)}٪)`).join('، ') + ' — ' + (l.title || ''));
  } catch { }
}
const dueBuyers = bs => bs.filter(b => b.status !== 'done' && b.next_call && b.next_call <= dayKey());

/* ---------------- پنل «مشتری‌ها» ---------------- */
const TEMPS = { hot: ['🔥 داغ', 'bad'], warm: ['گرم', 'warn'], cold: ['سرد', ''] };
async function panelBuyers(pt) {
  const [bs, ls, ags] = await Promise.all([loadBuyers(true), loadListings(true), isAdmin() ? loadAgents() : Promise.resolve([])]);
  const F = S.byF || (S.byF = { temp: '', q: '', mine: !isAdmin() });
  const due = dueBuyers(bs), nameOf = id => ags.find(a => a.id === id)?.full_name || '';
  pt.innerHTML = `
    ${due.length ? `<div class="card" style="border-color:var(--warn);margin-bottom:10px"><b>📞 امروز باید با ${fa(due.length)} مشتری تماس بگیرید</b>
      <div class="chips" style="margin-top:6px">${due.map(b => `<a class="chip" href="#buyer/${esc(b.id)}">${esc(b.name)} · ${b.next_call < dayKey() ? 'عقب افتاده' : 'امروز'}</a>`).join('')}</div></div>` : ''}
    <div class="row" style="margin-bottom:10px;gap:8px;flex-wrap:wrap"><a class="btn primary" href="#buyer/new">${I.plus} مشتری جدید</a>
      <input id="byq" placeholder="جستجو: نام، شماره، محله…" value="${esc(F.q)}" style="flex:1;min-width:160px">
      <div class="chips" id="byt">${[['', 'همه'], ...Object.entries(TEMPS).map(([k, v]) => [k, v[0]])].map(([k, t]) => `<button class="chip${F.temp === k ? ' on' : ''}" data-tp="${k}">${t}</button>`).join('')}</div>
      ${isAdmin() ? `<label class="check small"><input type="checkbox" id="bymine"${F.mine ? ' checked' : ''}> فقط مشتری‌های خودم</label>` : ''}</div>
    <div class="tbl" id="byl"></div>
    <p class="small muted">برای هر مشتری، فایل‌هایی که با خواسته‌اش جور است خودکار پیدا می‌شود. وقتی فایل تازه‌ای از دیوار یا دستی ثبت شود و به مشتری‌ای بخورد، خبر داده می‌شود.</p>`;
  const draw = () => {
    const q = nfa(F.q), r = bs.filter(b => (!F.temp || b.temp === F.temp) && (!F.mine || b.agent_id === S.me.id) && (!q || nfa([b.name, b.phone, wantText(b.want), b.note].join(' ')).includes(q)))
      .sort((a, z) => (a.status === 'done') - (z.status === 'done') || (a.next_call || '9').localeCompare(z.next_call || '9'));
    $('#byl').innerHTML = r.map(b => { const n = matchesFor(b, ls, 60).length; return `<a class="tr" href="#buyer/${esc(b.id)}" style="text-decoration:none;color:inherit"><div class="mid">
      <div class="row"><b style="flex:1">${esc(b.name || '(بدون نام)')}</b>${b.status === 'done' ? '<span class="tag">بسته شده</span>' : `<span class="tag ${TEMPS[b.temp]?.[1] || ''}">${TEMPS[b.temp]?.[0] || ''}</span>`}${n ? `<span class="tag ok">🎯 ${fa(n)} فایل جور</span>` : ''}</div>
      <div class="small">${esc(wantText(b.want) || 'خواسته ثبت نشده')}</div>
      <div class="small muted">${esc(faStr(b.phone || ''))}${b.next_call ? ` · تماس بعدی: <b style="color:${b.next_call <= dayKey() ? 'var(--bad)' : 'inherit'}">${new Date(b.next_call).toLocaleDateString('fa-IR')}</b>` : ''}${isAdmin() && nameOf(b.agent_id) ? ' · مشاور: ' + esc(nameOf(b.agent_id)) : ''}</div></div></a>`; }).join('') || '<div class="empty">هنوز مشتری‌ای ثبت نشده. «مشتری جدید» را بزنید.</div>';
  };
  $('#byq').addEventListener('input', e => { F.q = e.target.value; draw(); });
  $$('#byt [data-tp]').forEach(b => b.addEventListener('click', () => { F.temp = b.dataset.tp; $$('#byt [data-tp]').forEach(x => x.classList.toggle('on', x === b)); draw(); }));
  $('#bymine')?.addEventListener('change', e => { F.mine = e.target.checked; draw(); });
  draw();
}

/* ---------------- صفحه یک مشتری: فرم + فایل‌های جور + سابقه ---------------- */
async function viewBuyer(arg) {
  const [bs, ls, ags] = await Promise.all([loadBuyers(true), loadListings(true), isAdmin() ? loadAgents() : Promise.resolve([])]);
  const isNew = arg === 'new', b = isNew ? { want: { deal: 'sale', ptypes: [], districts: [], features: [] }, temp: 'warm', log: [], dismissed: [], sent: [] } : bs.find(x => x.id === arg);
  if (!b) return view().innerHTML = '<div class="empty">این مشتری پیدا نشد.</div>';
  const w = b.want || {}, known = [...new Set(ls.map(l => l.district).filter(Boolean))], sel = 'style="width:auto;min-height:32px;padding:3px 8px;font-size:13px"';
  const num = (n, label, v) => `<label class="f"><span>${label}</span><input name="${n}" inputmode="numeric" value="${v ? fa(v) : ''}"></label>`;
  view().innerHTML = `<div class="stack" style="max-width:820px;margin:0 auto">
    <div class="row"><a class="btn sm" href="#panel/buyers">← مشتری‌ها</a><h2 style="flex:1;margin:0">${isNew ? 'مشتری جدید' : esc(b.name || 'مشتری')}</h2>
      ${!isNew && b.phone ? `<a class="btn sm primary" href="tel:${esc(toEnDigits(b.phone))}">${I.phone} تماس</a><a class="btn sm" target="_blank" rel="noopener" href="https://wa.me/${esc(waPhone(b.phone))}">واتس‌اپ</a>` : ''}</div>
    <details class="card stack" id="bf"${isNew ? ' open' : ''}><summary style="cursor:pointer"><b>${isNew ? 'مشخصات و خواسته' : '✏️ ویرایش مشخصات و خواسته'}</b> ${!isNew ? `<span class="small muted">${esc(wantText(w))}</span>` : ''}</summary>
      <form class="stack" id="bform" style="margin-top:10px">
        <div class="grid2"><input name="name" required placeholder="نام مشتری" value="${esc(b.name || '')}"><input name="phone" inputmode="tel" dir="ltr" placeholder="شماره تماس" value="${esc(b.phone || '')}"></div>
        <div class="row" style="gap:8px;flex-wrap:wrap"><select name="temp" ${sel}>${opts(Object.entries(TEMPS).map(([k, v]) => [k, v[0]]), b.temp)}</select>
          <label class="row small" style="gap:6px">تماس بعدی <input type="date" name="next_call" value="${esc(b.next_call || '')}" style="width:auto"></label>
          ${isAdmin() && ags.length ? `<label class="row small" style="gap:6px">مشاور <select name="agent_id" ${sel}>${opts(ags.map(a => [a.id, a.full_name]), b.agent_id || S.me.id)}</select></label>` : ''}
          ${!isNew ? `<label class="check small"><input type="checkbox" name="done"${b.status === 'done' ? ' checked' : ''}> پرونده بسته شد</label>` : ''}</div>
        <div class="card stack" style="background:var(--sunk);padding:10px">
          <b class="small">خواسته مشتری را عادی بنویسید یا بگویید</b>
          <textarea name="raw" rows="2" placeholder="مثلا: آپارتمان ۱۰۰ تا ۱۳۰ متر، دو خوابه، عظیمیه یا جهانشهر، تا ۱۲ میلیارد، پارکینگ و آسانسور">${esc(b.raw || '')}</textarea>
          <div class="row" style="gap:6px"><button type="button" class="btn sm" id="bmic">🎤 بگویید</button><button type="button" class="btn sm primary" id="bparse">${aiOn() ? '✨ فهمیدن با هوش مصنوعی' : 'فهمیدن خودکار'}</button><span class="small muted" id="bpby"></span></div></div>
        <div class="grid2"><label class="f"><span>نوع معامله</span><select name="deal">${opts([['sale', 'خرید'], ['rent', 'رهن و اجاره']], w.deal || 'sale')}</select></label>
          <label class="f"><span>محله‌ها (با «،» جدا کنید)</span><input name="districts" list="bdl" value="${esc((w.districts || []).join('، '))}"><datalist id="bdl">${known.map(d => `<option value="${esc(d)}">`).join('')}</datalist></label></div>
        <div><span class="muted small">نوع ملک</span><div class="chips" id="bpt" style="margin-top:4px">${Object.entries(PTYPES).map(([k, v]) => `<button type="button" class="chip${(w.ptypes || []).includes(k) ? ' on' : ''}" data-p="${k}">${v}</button>`).join('')}</div></div>
        <div class="grid3">${num('areaMin', 'متراژ از', w.areaMin)}${num('areaMax', 'متراژ تا', w.areaMax)}${num('roomsMin', 'حداقل خواب', w.roomsMin)}</div>
        <div class="grid3" id="bsale">${num('priceMax', 'بودجه خرید تا (تومان)', w.priceMax)}</div>
        <div class="grid3" id="brent">${num('depositMax', 'رهن تا (تومان)', w.depositMax)}${num('rentMax', 'اجاره ماهانه تا (تومان)', w.rentMax)}</div>
        <div><span class="muted small">امکانات لازم</span><div class="chips" id="bft" style="margin-top:4px">${FEATURES.map(f => `<button type="button" class="chip${(w.features || []).includes(f) ? ' on' : ''}" data-f="${esc(f)}">${esc(f)}</button>`).join('')}</div></div>
        <label class="f"><span>یادداشت</span><textarea name="note" rows="2">${esc(b.note || '')}</textarea></label>
        <div class="row"><button class="btn primary" style="flex:1">${isNew ? 'ثبت مشتری' : 'ذخیره'}</button>${!isNew ? '<button type="button" class="btn ghost" id="bdel" style="color:var(--bad)">حذف مشتری</button>' : ''}</div>
      </form></details>
    ${isNew ? '' : `<div class="card stack"><div class="row"><h3 style="flex:1;margin:0">🎯 فایل‌های جور</h3><button class="btn sm" id="bcat">📄 کاتالوگ برای مشتری</button></div><div class="tbl" id="bml"></div></div>
    <div class="card stack"><h3 style="margin:0">🗂 سابقه تماس و بازدید</h3>
      <form class="stack" id="blf"><div class="row" style="gap:6px;flex-wrap:wrap"><select name="type" ${sel}>${opts([['call', '📞 تماس'], ['visit', '🏠 بازدید'], ['note', '📝 یادداشت']], 'call')}</select>
        <input name="text" placeholder="نتیجه (مثلا: پسندید، قیمت را بالا می‌داند…)" style="flex:1;min-width:180px"><label class="row small" style="gap:6px">تماس بعدی <input type="date" name="next" style="width:auto"></label><button class="btn sm primary">ثبت</button></div></form>
      <div id="blog"></div></div>`}
  </div>`;
  const f = $('#bform'), on = new Set(w.ptypes || []), feats = new Set(w.features || []);
  const dealSync = () => { $('#bsale').hidden = f.deal.value !== 'sale'; $('#brent').hidden = f.deal.value !== 'rent'; };
  f.deal.addEventListener('change', dealSync); dealSync();
  $$('#bpt [data-p]').forEach(x => x.addEventListener('click', () => { on.has(x.dataset.p) ? on.delete(x.dataset.p) : on.add(x.dataset.p); x.classList.toggle('on'); }));
  $$('#bft [data-f]').forEach(x => x.addEventListener('click', () => { feats.has(x.dataset.f) ? feats.delete(x.dataset.f) : feats.add(x.dataset.f); x.classList.toggle('on'); }));
  const fillWant = nw => {
    f.deal.value = nw.deal || 'sale'; dealSync();
    on.clear(); (nw.ptypes || []).forEach(p => on.add(p)); $$('#bpt [data-p]').forEach(x => x.classList.toggle('on', on.has(x.dataset.p)));
    feats.clear(); (nw.features || []).forEach(p => feats.add(p)); $$('#bft [data-f]').forEach(x => x.classList.toggle('on', feats.has(x.dataset.f)));
    f.districts.value = (nw.districts || []).join('، ');
    for (const k of ['areaMin', 'areaMax', 'roomsMin', 'priceMax', 'depositMax', 'rentMax']) f[k].value = nw[k] ? fa(nw[k]) : '';
  };
  const doParse = async () => {
    if (!f.raw.value.trim()) return toast('اول خواسته مشتری را بنویسید یا بگویید');
    const bt = $('#bparse'); bt.disabled = true; bt.textContent = 'در حال فهمیدن…';
    try { const { want, by } = await parseWant(f.raw.value, known); fillWant(want); $('#bpby').textContent = by === 'ai' ? '✓ با هوش مصنوعی پر شد؛ بررسی کنید' : '✓ پر شد؛ بررسی کنید'; }
    finally { bt.disabled = false; bt.textContent = aiOn() ? '✨ فهمیدن با هوش مصنوعی' : 'فهمیدن خودکار'; }
  };
  $('#bparse').addEventListener('click', doParse);
  micButton($('#bmic'), f.raw, doParse);
  f.addEventListener('submit', async e => {
    e.preventDefault(); const n = k => toNum(f[k].value) || null;
    const want = { deal: f.deal.value, ptypes: [...on], districts: f.districts.value.split(/[،,]/).map(x => x.trim()).filter(Boolean), features: [...feats],
      areaMin: n('areaMin'), areaMax: n('areaMax'), roomsMin: n('roomsMin'), ...(f.deal.value === 'sale' ? { priceMax: n('priceMax') } : { depositMax: n('depositMax'), rentMax: n('rentMax') }) };
    for (const k in want) if (want[k] == null) delete want[k];
    const rec = { ...(isNew ? {} : { id: b.id }), name: f.name.value.trim(), phone: toEnDigits(f.phone.value).replace(/[^\d+]/g, ''), temp: f.temp.value, next_call: f.next_call.value || null,
      raw: f.raw.value.trim(), note: f.note.value.trim(), want, ...(f.agent_id ? { agent_id: f.agent_id.value } : {}), ...(f.done ? { status: f.done.checked ? 'done' : 'active' } : {}) };
    const bt = $('button.primary', f); bt.disabled = true;
    try { const r = await DB.saveBuyer(rec); S.buyers = null; toast(isNew ? 'مشتری ثبت شد' : 'ذخیره شد'); go('buyer/' + r.id); if (!isNew) viewBuyer(r.id); }
    catch (err) { toast(err.message); bt.disabled = false; }
  });
  $('#bdel')?.addEventListener('click', async () => { if (!confirm('این مشتری و سابقه‌اش پاک شود؟')) return; try { await DB.deleteBuyer(b.id); S.buyers = null; go('panel/buyers'); } catch (e) { toast(e.message); } });
  if (isNew) return;
  // فایل‌های جور
  const ms = matchesFor(b, ls, 40), pick = new Set();
  const save = async patch => { const r = await DB.saveBuyer({ id: b.id, ...patch }); Object.assign(b, r); S.buyers = null; };
  const drawM = () => {
    $('#bml').innerHTML = ms.slice(0, 40).map(({ l, m }) => `<div class="tr" style="align-items:flex-start;gap:8px">
      <input type="checkbox" data-pk="${l.id}" ${pick.has(l.id) ? 'checked' : ''} style="width:20px;height:20px;margin-top:4px;flex:none" aria-label="انتخاب برای کاتالوگ">
      <div class="mid"><div class="row"><a href="#l/${l.id}" style="flex:1"><b>${esc(l.title)}</b></a><span class="tag ${m.score >= 80 ? 'ok' : m.score >= 60 ? 'warn' : ''}">${fa(m.score)}٪</span>${l.status === 'hidden' ? '<span class="tag">پیش‌نویس</span>' : ''}${(b.sent || []).includes(l.id) ? '<span class="tag sale">فرستاده شد</span>' : ''}</div>
      <div class="small">${esc([l.deal === 'rent' ? `رهن ${money(l.deposit, false)} · اجاره ${money(l.rent, false)}` : money(l.price), l.area ? fa(l.area) + ' متر' : '', l.rooms != null ? fa(l.rooms) + ' خواب' : '', l.district].filter(Boolean).join(' · '))}</div>
      ${m.why.length ? `<div class="small" style="color:var(--ok)">✓ ${esc(m.why.join('، '))}</div>` : ''}${m.warn.length ? `<div class="small" style="color:var(--warn)">• ${esc(m.warn.join('، '))}</div>` : ''}
      <div class="row" style="gap:6px;margin-top:4px"><button class="btn sm" data-wa="${l.id}">فرستادن به مشتری</button><button class="btn sm" data-vis="${l.id}">ثبت بازدید</button><button class="btn sm ghost" data-no="${l.id}">مناسب نیست</button></div></div></div>`).join('')
      || '<div class="empty">فعلا فایلی با این خواسته جور نیست. هر وقت فایل جوری بیاید خبر داده می‌شود.</div>';
    $$('[data-pk]').forEach(c => c.addEventListener('change', () => c.checked ? pick.add(+c.dataset.pk) : pick.delete(+c.dataset.pk)));
    $$('[data-wa]').forEach(x => x.addEventListener('click', async () => {
      const l = ls.find(y => y.id === +x.dataset.wa), url = location.origin + location.pathname + location.search + '#l/' + l.id;
      const msg = `سلام ${b.name || ''}،\nیک فایل مناسب برای شما:\n${l.title}\n${l.deal === 'rent' ? `رهن ${money(l.deposit, false)} · اجاره ${money(l.rent, false)}` : money(l.price)}${l.area ? ' · ' + fa(l.area) + ' متر' : ''}${l.district ? ' · ' + l.district : ''}\n${url}\n${CFG.name || ''}`;
      window.open(b.phone ? `https://wa.me/${waPhone(b.phone)}?text=${encodeURIComponent(msg)}` : `https://wa.me/?text=${encodeURIComponent(msg)}`, '_blank', 'noopener');
      try { await save({ sent: [...new Set([...(b.sent || []), l.id])], log: [{ at: new Date().toISOString(), by: S.me.id, type: 'send', text: 'فایل فرستاده شد: ' + l.title, listing_id: l.id }, ...(b.log || [])] }); drawM(); drawLog(); } catch { }
    }));
    $$('[data-vis]').forEach(x => x.addEventListener('click', async () => {
      const l = ls.find(y => y.id === +x.dataset.vis), res = prompt('نتیجه بازدید «' + l.title + '» چه بود؟ (مثلا: پسندید / گران بود / نورگیر نبود)'); if (res == null) return;
      try { await save({ log: [{ at: new Date().toISOString(), by: S.me.id, type: 'visit', text: res, listing_id: l.id }, ...(b.log || [])] }); toast('بازدید ثبت شد'); drawLog(); } catch (e) { toast(e.message); }
    }));
    $$('[data-no]').forEach(x => x.addEventListener('click', async () => {
      try { await save({ dismissed: [...new Set([...(b.dismissed || []), +x.dataset.no])] }); const i = ms.findIndex(y => y.l.id === +x.dataset.no); if (i >= 0) ms.splice(i, 1); drawM(); } catch (e) { toast(e.message); }
    }));
  };
  const LT = { call: '📞', visit: '🏠', note: '📝', send: '📤' };
  const drawLog = () => { $('#blog').innerHTML = (b.log || []).map(x => `<div class="small" style="padding:6px 0;border-bottom:1px solid var(--line)">${LT[x.type] || '•'} ${esc(x.text || '')} <span class="muted">— ${new Date(x.at).toLocaleDateString('fa-IR')} ${ago(x.at)}${x.listing_id ? ` · <a href="#l/${x.listing_id}">آگهی ${fa(x.listing_id)}</a>` : ''}</span></div>`).join('') || '<div class="small muted">هنوز چیزی ثبت نشده</div>'; };
  $('#blf').addEventListener('submit', async e => {
    e.preventDefault(); const g = e.target; if (!g.text.value.trim() && !g.next.value) return;
    try { await save({ log: [{ at: new Date().toISOString(), by: S.me.id, type: g.type.value, text: g.text.value.trim() }, ...(b.log || [])], ...(g.next.value ? { next_call: g.next.value } : {}) }); g.reset(); toast('ثبت شد'); drawLog(); } catch (err) { toast(err.message); }
  });
  $('#bcat').addEventListener('click', () => { const list = (pick.size ? ms.filter(x => pick.has(x.l.id)) : ms.slice(0, 8)).map(x => x.l); if (!list.length) return toast('فایلی برای کاتالوگ نیست'); printCatalog(list, 'پیشنهادهای ویژه ' + (b.name || '')); });
  drawM(); drawLog();
}

/* ---------------- محتوا: برند، کاتالوگ، پوستر و استوری ---------------- */
const brandNow = () => ((TENANT === 'main' ? REG?.main : TEN)?.brand) || {};
const priceTxt = l => l.deal === 'rent' ? `رهن ${money(l.deposit, false)}${l.rent ? ' · اجاره ' + money(l.rent, false) : ''}` : money(l.price);
function printCatalog(list, title) {
  const b = brandNow(), acc = b.accent || '#0f5c4d', site = location.origin + location.pathname + location.search;
  const w = window.open('', '_blank'); if (!w) return toast('مرورگر جلوی باز شدن صفحه را گرفت؛ اجازه پنجره جدید بدهید', 5000);
  w.document.write(`<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)}</title><style>
    @font-face{font-family:V;src:url(${location.origin + location.pathname.replace(/[^/]*$/, '')}fonts/vazirmatn-400.woff2)}@font-face{font-family:V;font-weight:700;src:url(${location.origin + location.pathname.replace(/[^/]*$/, '')}fonts/vazirmatn-700.woff2)}
    body{font-family:V,Tahoma,sans-serif;margin:24px;color:#222}h1{color:${acc};margin:0}.hd{display:flex;align-items:center;gap:12px;border-bottom:3px solid ${acc};padding-bottom:10px;margin-bottom:16px}
    .hd img{width:64px;height:64px;border-radius:50%;object-fit:cover}.it{display:flex;gap:14px;border:1px solid #ddd;border-radius:12px;padding:10px;margin-bottom:12px;page-break-inside:avoid}
    .it img{width:180px;height:130px;object-fit:cover;border-radius:8px;background:#eee}.it h3{margin:0 0 4px}.pr{color:${acc};font-weight:700;font-size:18px}.m{color:#555;font-size:14px}
    .ft{margin-top:18px;color:#555;font-size:13px}@media print{.np{display:none}}</style></head><body>
    <div class="hd">${b.logo ? `<img src="${esc(b.logo)}">` : ''}<div><h1>${esc(CFG.name || 'املاک')}</h1><div class="m">${esc(title)} — ${new Date().toLocaleDateString('fa-IR')}</div></div></div>
    ${list.map(l => `<div class="it">${(l.images || []).find(u => u && !u.startsWith('ph:')) ? `<img src="${esc(l.images.find(u => u && !u.startsWith('ph:')))}">` : ''}<div><h3>${esc(l.title)}</h3><div class="pr">${esc(priceTxt(l))}</div>
      <div class="m">${esc([PTYPES[l.ptype], l.area ? fa(l.area) + ' متر' : '', l.rooms != null ? fa(l.rooms) + ' خواب' : '', l.floor != null ? 'طبقه ' + fa(l.floor) : '', l.year_built ? 'ساخت ' + fa(l.year_built) : ''].filter(Boolean).join(' · '))}</div>
      <div class="m">📍 ${esc([l.city, l.district].filter(Boolean).join('، '))}</div>${(l.features || []).length ? `<div class="m">${esc(l.features.join('، '))}</div>` : ''}
      <div class="m">کد آگهی ${fa(l.id)} · ${esc(site)}#l/${l.id}</div></div></div>`).join('')}
    <div class="ft">${esc(CFG.name || '')}${CFG.phone ? ' · تلفن ' + esc(faStr(CFG.phone)) : ''}</div>
    <p class="np"><button onclick="print()" style="font-family:inherit;font-size:16px;padding:10px 18px">ذخیره PDF / چاپ</button> (در پنجره چاپ، مقصد را «ذخیره به‌صورت PDF» بگذارید)</p>
    </body></html>`);
  w.document.close();
}
// پوستر (۱۰۸۰×۱۰۸۰) یا استوری (۱۰۸۰×۱۹۲۰) با عکس، قیمت، مشخصات، لوگو و شماره
async function makePoster(l, kind = 'story') {
  const W = 1080, H = kind === 'story' ? 1920 : 1080, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d');
  const b = brandNow(), th = themeFrom(b.bg || '#0f5c4d', b.accent || '#d9ab55', b) || themeFrom('#0f5c4d', '#d9ab55'), V = th.vars;
  await document.fonts?.ready;
  const load = src => new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src; });
  x.fillStyle = V.bg; x.fillRect(0, 0, W, H);
  const story = kind === 'story', photoH = story ? 1080 : 500, img = (l.images || []).find(u => u && !u.startsWith('ph:'));
  // اندازه نوشته‌ها: استوری جای بیشتری دارد
  const SZ = story ? { title: 64, price: 76, meta: 46, gap: 74, priceGap: 110, first: 110 } : { title: 50, price: 60, meta: 36, gap: 54, priceGap: 76, first: 78 };
  if (img) { try { const i = await load(img), k = Math.max(W / i.width, photoH / i.height); x.save(); x.beginPath(); x.rect(0, 0, W, photoH); x.clip(); x.drawImage(i, (W - i.width * k) / 2, (photoH - i.height * k) / 2, i.width * k, i.height * k); x.restore(); } catch { } }
  const g = x.createLinearGradient(0, photoH - 260, 0, photoH); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, V.bg); x.fillStyle = g; x.fillRect(0, photoH - 260, W, 260);
  x.direction = 'rtl'; x.textAlign = 'right'; const R = W - 70;
  const deal = l.deal === 'rent' ? 'اجاره' : l.deal === 'misc' ? dealLabel(l) : 'فروش';
  x.fillStyle = V.accent; x.beginPath(); x.roundRect?.(R - 260, photoH - 120, 260, 90, 45); x.fill(); x.fillStyle = V['accent-ink']; x.font = '800 52px Vazirmatn, Tahoma'; x.textAlign = 'center'; x.fillText(deal, R - 130, photoH - 58);
  x.textAlign = 'right'; let y = photoH + SZ.first;
  const wrap = (t, size, color, maxL = 2) => { x.font = `800 ${size}px Vazirmatn, Tahoma`; x.fillStyle = color; const words = String(t).split(' '); let line = '', n = 0;
    for (const wd of words) { const tt = line ? line + ' ' + wd : wd; if (x.measureText(tt).width > W - 140 && line) { x.fillText(line, R, y); y += size * 1.35; line = wd; if (++n >= maxL) { line = ''; break; } } else line = tt; }
    if (line) { x.fillText(line, R, y); y += size * 1.35; } };
  wrap(l.title || '', SZ.title, V.ink, 2);
  y += 6; x.font = `800 ${SZ.price}px Vazirmatn, Tahoma`; x.fillStyle = V.accent; x.fillText(priceTxt(l), R, y); y += SZ.priceGap;
  x.font = `600 ${SZ.meta}px Vazirmatn, Tahoma`; x.fillStyle = V.ink;
  const fy = H - 170;   // نوار پایین (لوگو + نام + شماره)
  for (const t of [[l.area ? fa(l.area) + ' متر' : '', l.rooms != null ? fa(l.rooms) + ' خواب' : '', l.floor != null ? 'طبقه ' + fa(l.floor) : ''].filter(Boolean).join('   •   '),
    '📍 ' + [l.city, l.district].filter(Boolean).join('، '), (l.features || []).slice(0, 4).join(' · ')].filter(s => s && s !== '📍 ')) { if (y > fy - 50) break; x.fillText(t, R, y); y += SZ.gap; }
  x.fillStyle = V.surface; x.fillRect(0, fy - 30, W, 200);
  if (b.logo) { try { const lg = await load(b.logo); x.save(); x.beginPath(); x.arc(W - 140, fy + 70, 80, 0, Math.PI * 2); x.clip(); x.drawImage(lg, W - 220, fy - 10, 160, 160); x.restore(); } catch { } }
  x.fillStyle = V.ink; x.font = '800 54px Vazirmatn, Tahoma'; x.fillText(CFG.name || 'املاک', b.logo ? W - 250 : R, fy + 55);
  const ph = l.contact_phone || S.me?.phone || CFG.phone; if (ph) { x.font = '700 46px Vazirmatn, Tahoma'; x.fillStyle = V.accent; x.fillText('☎ ' + faStr(ph), b.logo ? W - 250 : R, fy + 125); }
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', .92));
  saveBlob(blob, `amlak-${l.id}-${kind}.jpg`); toast(kind === 'story' ? 'استوری ذخیره شد' : 'پوستر ذخیره شد');
}
// متن آگهی دیوار + کپشن اینستاگرام با هوش مصنوعی
async function aiAdTexts(l) {
  // قیمت را از قبل به‌صورت متن فارسی و به تومان می‌دهیم تا مدل واحد یا عدد را عوض نکند
  const facts = { عنوان: l.title, معامله: dealLabel(l), نوع: PTYPES[l.ptype], قیمت: priceTxt(l), متراژ: l.area ? fa(l.area) + ' متر' : null, زمین: l.land_area ? fa(l.land_area) + ' متر' : null,
    خواب: l.rooms, طبقه: l.floor, ساخت: l.year_built, محله: [l.city, l.district].filter(Boolean).join('، '), امکانات: (l.features || []).join('، '), توضیحات: (l.description || '').slice(0, 1200) };
  for (const k in facts) if (facts[k] == null || facts[k] === '') delete facts[k];
  const sys = 'تو نویسنده حرفه‌ای آگهی املاک در ایران هستی. فقط از اطلاعات داده‌شده استفاده کن و هیچ چیزی از خودت اضافه نکن (مثلا «قابل مذاکره»، «فوری»، تعداد سرویس یا جهت ساختمان اگر داده نشده). قیمت را دقیقا همان متنی که داده شده بنویس و واحدش تومان است، هرگز ریال ننویس. به فارسی روان و بدون اغراق، فقط JSON بده: divarTitle (حداکثر ۴۵ حرف، جذاب)، divarBody (۶ تا ۱۰ خط، بدون لینک و شماره تلفن)، caption (کپشن اینستاگرام با چند ایموجی و ۵ هشتگ فارسی).';
  const j = pickJson(await aiChat([{ role: 'system', content: sys }, { role: 'user', content: JSON.stringify(facts) }], { json: true, max: 1400 }));
  return { title: String(j.divarTitle || '').slice(0, 50), body: String(j.divarBody || ''), caption: String(j.caption || '') };
}
