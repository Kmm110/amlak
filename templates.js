'use strict';
/* قالب‌های اختصاصی متن آگهی دیوار برای هر بنگاه (کلید = نام انگلیسی بنگاه در آدرس، مثلا tehranland).
   در متن قالب:
     {area} {land} {year} {floor} {rooms} {loc} {price} {ppm} {deposit} {rent} {doc} {pay}  → از مشخصات آگهی پر می‌شود
     خطی که نشانه‌اش مقدار ندارد، حذف می‌شود.
     [f:پارکینگ]  → «✅ پارکینگ» فقط اگر آگهی این امکان را داشته باشد (از امکانات یا متن توضیحات)
   پایین همه قالب‌ها خودکار «کد آگهی» (مثلا MM3) و «مشاور: نام مشاور» اضافه می‌شود. */
(function () {
  const HEAD = '✨ به نام یزدان پاک ✨\n\n🏝 « گروه مشاورین املاک طهران لند »\n';
  const FOOT = (extra) => `━━━━━━━━━━━━━━
🏠 مرجعیت در املاک، فراتر از انتظار
━━━━━━━━━━━━━━
📜 آگهی‌های بیشتر ما را در صفحه کسب‌وکار مشاهده نمایید.

📂 ${extra}

📍 آدرس دفتر: فردیس، بلوار تندرستی، روبه‌روی هایپرمی، « گروه مشاورین املاک طهران لند »`;
  const SALE = '💰 قیمت کل: {price}\n💰 قیمت هر متر: {ppm}\n💰 شرایط پرداخت: {pay}';
  const RENT = '💰 رهن: {deposit}\n💰 اجاره: {rent}\n💰 شرایط پرداخت: {pay}';
  const CALL = '📞 جهت هماهنگی بازدید و دریافت اطلاعات تکمیلی تماس بگیرید.';
  const FARDIS = 'با بهره‌مندی از بانک اطلاعاتی کامل و به‌روز، در تمامی رنج‌های متراژی و قیمتی شهر فردیس همراه شما هستیم.';
  const COMM = 'دفتر ما با بهره‌مندی از بانک اطلاعاتی کامل و به‌روز در تمامی رنج‌های متراژی و قیمتی شهر فردیس، آماده معرفی بهترین واحدهای تجاری، اداری و سرمایه‌گذاری به شما عزیزان است.';

  const T = {};
  // قالب ۱ — فروش آپارتمان
  T.apartmentSale = { name: 'قالب ۱: فروش آپارتمان', body: `${HEAD}
⭐ فرصتی مناسب برای سکونت، سرمایه‌گذاری و حفظ ارزش سرمایه

🏡 آپارتمان {area} متری

✅ سال ساخت {year}
✅ طبقه {floor}
✅ تعداد خواب {rooms}
[f:آسانسور]
[f:پارکینگ]
[f:انباری]
[f:بالکن]
[f:نورگیر|نورگیری عالی]
[f:پکیج|سیستم گرمایش و سرمایش]
[f:پایان کار|پایان‌کار]
✅ سند {doc}
[f:تخلیه|تخلیه و آماده انتقال]

📍 موقعیت ملک: {loc}

${SALE}

${CALL}
${FOOT(FARDIS)}` };
  // اجاره آپارتمان (ساخته‌شده از روی قالب ۱ تا قالب اختصاصی‌اش برسد)
  T.apartmentRent = { name: 'اجاره آپارتمان', body: `${HEAD}
⭐ فرصتی مناسب برای سکونتی آسوده

🏡 آپارتمان {area} متری

✅ سال ساخت {year}
✅ طبقه {floor}
✅ تعداد خواب {rooms}
[f:آسانسور]
[f:پارکینگ]
[f:انباری]
[f:بالکن]
[f:نورگیر|نورگیری عالی]
[f:پکیج|سیستم گرمایش و سرمایش]
[f:تخلیه|تخلیه و آماده سکونت]

📍 موقعیت ملک: {loc}

${RENT}

${CALL}
${FOOT(FARDIS)}` };
  // ویلا / خانه ویلایی (ساخته‌شده از روی قالب ۱)
  T.villa = { name: 'خانه ویلایی', body: `${HEAD}
⭐ فرصتی مناسب برای سکونت، آرامش و سرمایه‌گذاری

🏡 خانه ویلایی {area} متری

✅ متراژ زمین {land}
✅ سال ساخت {year}
✅ تعداد خواب {rooms}
[f:پارکینگ]
[f:حیاط]
[f:انباری]
[f:نورگیر|نورگیری عالی]
[f:پکیج|سیستم گرمایش و سرمایش]
✅ سند {doc}

📍 موقعیت ملک: {loc}

{prices}

${CALL}
${FOOT(FARDIS)}` };
  // قالب ۳ — فروش زمین
  T.land = { name: 'قالب ۳: فروش زمین', body: `${HEAD}
⭐ فرصتی ارزشمند برای سرمایه‌گذاری مطمئن

🌳 زمین {land} متری

✅ کاربری {use}
✅ بَر {bar}
✅ ابعاد {dims}
✅ سند {doc}
✅ مناسب ساخت
✅ موقعیت عالی
✅ دسترسی مناسب

📍 موقعیت ملک: {loc}

${SALE}

📞 جهت بازدید و دریافت اطلاعات تکمیلی تماس بگیرید.
${FOOT('ارائه انواع زمین‌های مسکونی، تجاری، صنعتی و سرمایه‌گذاری.')}` };
  // قالب ۴ — فروش باغ و باغچه
  T.garden = { name: 'قالب ۴: فروش باغ و باغچه', body: `${HEAD}
⭐ فرصتی متفاوت برای سرمایه‌گذاری، آرامش و طبیعت

🌿 باغ / باغچه {land} متری

✅ سند {doc}
[f:آب]
[f:برق]
[f:گاز]
[f:درخت|درختان مثمر]
[f:ویلا|اتاق یا ویلا]
[f:دیوار|دیوارکشی]
✅ موقعیت عالی
✅ دسترسی مناسب
✅ نامه جهاد: {jahad}

📍 موقعیت ملک: {loc}

${SALE}

${CALL}
${FOOT('بانک کامل فایل‌های باغ، باغچه و زمین‌های سرمایه‌گذاری در منطقه.')}` };
  // قالب ۶ — اجاره مغازه (برای فروش مغازه، قیمت‌ها خودکار فروش می‌شود)
  T.shop = { name: 'قالب ۶: مغازه', body: `${HEAD}
⭐ فرصتی مناسب برای راه‌اندازی یا توسعه کسب‌وکار در موقعیتی ارزشمند

🏪 مغازه {area} متری

✅ بَر ملک {bar}
✅ تعداد دهنه {dahaneh}
[f:ارتفاع|ارتفاع مناسب]
[f:آب|آب، برق و گاز]
[f:سرویس|سرویس بهداشتی]
✅ آماده بهره‌برداری

📍 موقعیت ملک: {loc}

{prices}

${CALL}
${FOOT(COMM)}` };
  // دفتر / واحد اداری (ساخته‌شده از روی قالب ۶)
  T.office = { name: 'واحد اداری', body: `${HEAD}
⭐ فرصتی مناسب برای دفتر کار و کسب‌وکار در موقعیتی ارزشمند

🏢 واحد اداری {area} متری

✅ طبقه {floor}
✅ سال ساخت {year}
[f:آسانسور]
[f:پارکینگ]
[f:سرویس|سرویس بهداشتی]
✅ سند {doc}
✅ آماده بهره‌برداری

📍 موقعیت ملک: {loc}

{prices}

${CALL}
${FOOT(COMM)}` };
  // قالب ۷ — سوله، کارگاه، کارخانه (فروش یا اجاره)
  T.industrial = { name: 'قالب ۷: سوله و کارخانه', body: `${HEAD}
⭐ فرصتی ارزشمند برای تولید، سرمایه‌گذاری و توسعه کسب‌وکار

🏭 کارخانه | سوله | کارگاه | انبار صنعتی

✅ مساحت زمین: {land} متر
✅ زیربنای سوله: {area} متر
[f:اداری|زیربنای اداری]
[f:جرثقیل|جرثقیل سقفی]
[f:کف صنعتی|کف صنعتی و بتن مسلح]
[f:سه فاز|برق سه‌فاز]
[f:گاز صنعتی]
[f:چاه|چاه آب]
[f:باسکول]
[f:نگهبان|اتاق نگهبانی]
[f:بارگیری|حیاط بارگیری]
[f:تریلی|دسترسی مناسب تریلی و کامیون]
✅ سند: {doc}
[f:پایان کار|پایان‌کار]
✅ آماده بهره‌برداری

📍 موقعیت ملک: {loc}

{prices}

${CALL}
${FOOT('دفتر ما با بهره‌مندی از بانک اطلاعاتی کامل و به‌روز، آماده معرفی انواع کارخانه، سوله، کارگاه، انبار، زمین صنعتی و واحدهای تولیدی به سرمایه‌گذاران و صنعتگران محترم است.')}` };

  // کدام قالب برای کدام آگهی
  T.pick = l => {
    const txt = [l.title, l.description].join(' ');
    if (/سوله|کارخانه|کارگاه|انبار صنعتی|صنعتی/.test(txt)) return T.industrial;
    if (l.ptype === 'garden' || /باغ|باغچه/.test(l.title || '')) return T.garden;
    if (l.ptype === 'land') return T.land;
    if (l.ptype === 'commercial') return T.shop;
    if (l.ptype === 'office') return T.office;
    if (l.ptype === 'villa') return T.villa;
    return l.deal === 'rent' ? T.apartmentRent : T.apartmentSale;
  };
  T.SALE = SALE; T.RENT = RENT;
  window.AD_TEMPLATES = Object.assign(window.AD_TEMPLATES || {}, { tehranland: T });
})();

/* پر کردن قالب با مشخصات یک آگهی؛ خروجی { name, title, body } یا null اگر بنگاه قالب اختصاصی ندارد */
function agencyAdText(l, agent) {
  const set = window.AD_TEMPLATES?.[TENANT]; if (!set) return null;
  const t = set.pick(l), d = toEnDigits(l.description || ''), feats = l.features || [];
  const has = w => feats.some(f => f.includes(w)) || d.includes(w) || (l.title || '').includes(w);
  const grab = re => (d.match(re) || [])[1]?.trim() || '';
  const sale = l.deal !== 'rent';
  const V = {
    area: l.area ? fa(l.area) : '', land: l.land_area ? fa(l.land_area) : (l.ptype === 'land' || l.ptype === 'garden') && l.area ? fa(l.area) : '',
    year: l.year_built ? faStr(l.year_built) : '', floor: l.floor != null && l.floor !== '' ? (+l.floor === 0 ? 'همکف' : fa(l.floor)) : '',
    rooms: l.rooms != null && l.rooms !== '' ? fa(l.rooms) : '', loc: [l.city, l.district].filter(Boolean).join('، '),
    price: sale && l.price ? money(l.price) : '', ppm: sale && l.price && (l.area || l.land_area) ? money(Math.round(l.price / (l.area || l.land_area) / 1e5) * 1e5) : '',
    deposit: !sale && l.deposit ? money(l.deposit) : '', rent: !sale ? (l.rent ? money(l.rent) : l.deposit ? 'رهن کامل' : '') : '',
    doc: feats.includes('سند تک‌برگ') || /تک ?برگ/.test(d) ? 'تک‌برگ' : grab(/سند\s*[:：]?\s*([^\n،,.]{2,20})/),
    use: grab(/کاربری\s*[:：]?\s*([^\n،,.]{2,20})/), bar: grab(/(?:بَر|بر)\s*(?:ملک)?\s*[:：]?\s*(\d{1,3}\s*متر[^\n،,.]{0,10})/), dims: grab(/ابعاد\s*[:：]?\s*([^\n،,.]{2,20})/),
    dahaneh: grab(/(\d|یک|دو|سه)\s*دهنه/), jahad: grab(/نامه\s*جهاد\s*[:：]?\s*([^\n،,.]{2,20})/), pay: ''
  };
  V.prices = sale ? set.SALE : set.RENT;
  let body = t.body.replace('{prices}', V.prices);
  // خط‌های [f:کلمه|متن]
  body = body.replace(/^\[f:([^\]|]+)(?:\|([^\]]+))?\]$/gm, (_, w, label) => has(w) ? '✅ ' + (label || w) : '\u0000');
  // خط‌هایی که نشانه بی‌مقدار دارند حذف شوند
  body = body.split('\n').filter(line => line !== '\u0000' && !/\{(\w+)\}/.test(line.replace(/\{(\w+)\}/g, (m, k) => V[k] ? 'X' : m))).map(line => line.replace(/\{(\w+)\}/g, (m, k) => V[k] || '')).join('\n');
  // کد آگهی و نام مشاور، پیش از خط جداکننده پایین
  const tail = [l.ref ? '🔖 کد آگهی: ' + l.ref : '', agent?.full_name ? '👤 مشاور: ' + agent.full_name : ''].filter(Boolean).join('\n');
  if (tail) body = body.replace('━━━━━━━━━━━━━━', tail + '\n━━━━━━━━━━━━━━');
  body = faStr(body.replace(/\n{3,}/g, '\n\n').trim());   // عددهای لاتین داخل متن هم فارسی شوند
  if (l.ref) body = body.replace('🔖 کد آگهی: ' + faStr(l.ref), '🔖 کد آگهی: ' + l.ref);   // کد آگهی همان شکل جستجو (MM3) بماند
  const kind = { apartment: 'آپارتمان', villa: 'خانه ویلایی', land: 'زمین', garden: 'باغ', commercial: 'مغازه', office: 'واحد اداری' }[l.ptype] || '';
  const ttl = `${sale ? 'فروش' : 'اجاره'} ${kind} ${V.area || V.land ? (V.area || V.land) + ' متری' : ''} ${l.district || ''}`.replace(/\s+/g, ' ').trim();
  return { name: '⭐ ' + t.name, title: (l.title && l.title.length <= 50 ? l.title : ttl).slice(0, 50), body };
}
