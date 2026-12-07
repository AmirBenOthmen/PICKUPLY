import type { OrderStatus, TrackingView } from '@pickuply/shared-types';

export type PageLang = 'fr' | 'en' | 'ar';

const STEPS: OrderStatus[] = ['CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];

type Key =
  | 'title'
  | 'order'
  | 'eta'
  | 'pickup'
  | 'open'
  | 'instructions'
  | 'invalid'
  | 'updated'
  | 'counter'
  | 'tableTitle'
  | 'tableLead'
  | 'numberLabel'
  | 'follow'
  | 'notFound'
  | 'badNumber'
  | 'another'
  | 'posterTitle'
  | 'posterStep1'
  | 'posterStep2'
  | 'posterStep3'
  | 'print'
  | 'alertOn'
  | 'alertActive'
  | 'readyTitle'
  | 'readyBody'
  | 'items'
  | 'itemPENDING'
  | 'itemPREPARING'
  | 'itemREADY'
  | OrderStatus;
const T: Record<PageLang, Record<Key, string>> = {
  fr: {
    title: 'Suivi de commande',
    order: 'Commande',
    eta: 'Prête vers',
    pickup: 'Retrait',
    open: 'Ouvrir dans l’application PICKUPLY',
    instructions: 'Présentez ce lien ou donnez votre numéro de commande au comptoir.',
    invalid: 'Ce lien de suivi n’est pas valide ou a expiré.',
    updated: 'Mise à jour automatique',
    counter: 'Gardez votre ticket : présentez-le au comptoir quand votre commande est prête.',
    tableTitle: 'Suivre ma commande',
    tableLead: 'Entrez le numéro imprimé sur votre ticket de caisse.',
    numberLabel: 'Numéro de commande',
    follow: 'Suivre',
    notFound: 'Aucune commande n° {n} aujourd’hui ici. Vérifiez le numéro sur votre ticket.',
    badNumber: 'Entrez le numéro de votre ticket (chiffres uniquement).',
    another: 'Suivre une autre commande',
    posterTitle: 'Suivez votre commande',
    posterStep1: 'Commandez et payez à la caisse',
    posterStep2: 'Scannez ce QR code',
    posterStep3: 'Entrez le numéro de votre ticket',
    print: 'Imprimer',
    alertOn: '🔔 Me prévenir quand c’est prêt',
    alertActive: '🔔 Alerte activée : gardez cette page ouverte',
    readyTitle: 'Votre commande est prête !',
    readyBody: 'Présentez votre ticket au comptoir pour la récupérer.',
    items: 'Vos articles',
    itemPENDING: 'En attente',
    itemPREPARING: 'En préparation',
    itemREADY: 'Prêt',
    PENDING: 'En attente du restaurant',
    CONFIRMED: 'Acceptée',
    PREPARING: 'En préparation',
    READY: 'Prête à récupérer',
    COMPLETED: 'Récupérée',
    CANCELLED: 'Annulée',
  },
  en: {
    title: 'Order tracking',
    order: 'Order',
    eta: 'Ready around',
    pickup: 'Pickup',
    open: 'Open in the PICKUPLY app',
    instructions: 'Show this page or give your order number at the counter.',
    invalid: 'This tracking link is invalid or has expired.',
    updated: 'Updates automatically',
    counter: 'Keep your ticket and show it at the counter when your order is ready.',
    tableTitle: 'Track my order',
    tableLead: 'Enter the number printed on your receipt.',
    numberLabel: 'Order number',
    follow: 'Track',
    notFound: 'No order #{n} here today. Check the number on your ticket.',
    badNumber: 'Enter the number on your ticket (digits only).',
    another: 'Track another order',
    posterTitle: 'Track your order',
    posterStep1: 'Order and pay at the till',
    posterStep2: 'Scan this QR code',
    posterStep3: 'Enter your ticket number',
    print: 'Print',
    alertOn: '🔔 Alert me when it’s ready',
    alertActive: '🔔 Alert on: keep this page open',
    readyTitle: 'Your order is ready!',
    readyBody: 'Show your ticket at the counter to collect it.',
    items: 'Your items',
    itemPENDING: 'Waiting',
    itemPREPARING: 'Being prepared',
    itemREADY: 'Ready',
    PENDING: 'Waiting for the restaurant',
    CONFIRMED: 'Accepted',
    PREPARING: 'Being prepared',
    READY: 'Ready for pickup',
    COMPLETED: 'Picked up',
    CANCELLED: 'Cancelled',
  },
  ar: {
    title: 'تتبع الطلب',
    order: 'الطلب',
    eta: 'جاهز حوالي',
    pickup: 'الاستلام',
    open: 'افتح في تطبيق PICKUPLY',
    instructions: 'اعرض هذه الصفحة أو أعطِ رقم طلبك عند الشباك.',
    invalid: 'رابط التتبع غير صالح أو منتهي الصلاحية.',
    updated: 'تحديث تلقائي',
    counter: 'احتفظ بالتذكرة وقدّمها عند الشباك عندما يصبح طلبك جاهزًا.',
    tableTitle: 'تتبع طلبي',
    tableLead: 'أدخل الرقم المطبوع على تذكرتك.',
    numberLabel: 'رقم الطلب',
    follow: 'تتبع',
    notFound: 'لا يوجد طلب رقم {n} اليوم هنا. تحقق من الرقم على تذكرتك.',
    badNumber: 'أدخل رقم التذكرة (أرقام فقط).',
    another: 'تتبع طلبًا آخر',
    posterTitle: 'تابع طلبك',
    posterStep1: 'اطلب وادفع عند الصندوق',
    posterStep2: 'امسح رمز QR هذا',
    posterStep3: 'أدخل رقم تذكرتك',
    print: 'طباعة',
    alertOn: '🔔 نبّهني عندما يصبح جاهزًا',
    alertActive: '🔔 التنبيه مفعّل: أبقِ هذه الصفحة مفتوحة',
    readyTitle: 'طلبك جاهز!',
    readyBody: 'قدّم تذكرتك عند الشباك لاستلامه.',
    items: 'أصنافك',
    itemPENDING: 'في الانتظار',
    itemPREPARING: 'قيد التحضير',
    itemREADY: 'جاهز',
    PENDING: 'في انتظار المطعم',
    CONFIRMED: 'تم القبول',
    PREPARING: 'قيد التحضير',
    READY: 'جاهز للاستلام',
    COMPLETED: 'تم الاستلام',
    CANCELLED: 'ملغى',
  },
};

/** Picks fr/en/ar from Accept-Language; French is the default for Tunisia. */
export function pickLang(header: string | undefined): PageLang {
  const langs = (header ?? '')
    .toLowerCase()
    .split(',')
    .map((p) => p.trim().slice(0, 2));
  return langs.find((l): l is PageLang => l === 'fr' || l === 'en' || l === 'ar') ?? 'fr';
}

/** Escapes text for HTML element and attribute contexts. */
export const esc = (v: unknown): string =>
  String(v).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

const LOGO =
  '<svg viewBox="0 0 128 128" width="40" height="40" aria-hidden="true"><rect width="128" height="128" rx="36" fill="#FF6B35"/><path d="M40 102V52a24 24 0 1 1 24 24H40" fill="none" stroke="#111827" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/><circle cx="64" cy="52" r="7" fill="#B9E4D0"/></svg>';

/** Status pill colors mirror packages/design-tokens/src/status.ts (a test checks they stay in sync). */
const CSS = `:root{--bg:#F8F5EF;--card:#fff;--ink:#111827;--muted:#455169;--line:#E4DCCD;--primary:#FF6B35;--ok:#22654D;--ok-soft:#DCF2E8;--bad:#A8261B}
@media (prefers-color-scheme:dark){:root{--bg:#0A0F1A;--card:#111827;--ink:#F8F5EF;--muted:#A9B4C6;--line:#374055;--ok:#8DD2B4;--ok-soft:#0B241D;--bad:#F59C93}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font:16px/1.5 'Plus Jakarta Sans',system-ui,-apple-system,'Segoe UI',sans-serif}
main{max-width:480px;margin:0 auto;padding:24px 20px 48px}header{display:flex;align-items:center;gap:10px;margin-bottom:24px}header b{font-size:20px;letter-spacing:-.02em}
.card{background:var(--card);border:1px solid var(--line);border-radius:20px;padding:20px;margin-top:16px}
h1{font-size:30px;line-height:1.15;margin:8px 0 4px;letter-spacing:-.02em}.muted{color:var(--muted)}.num{font-size:44px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.pill{display:inline-block;border-radius:999px;padding:4px 12px;font-weight:700;font-size:14px}.s-PENDING{background:#FEF1D6;color:#8F5A06}.s-CONFIRMED{background:#E3EEFE;color:#1D4FB0}.s-PREPARING{background:#FFE5D6;color:#B93A0C}.s-READY{background:#DCF2E8;color:#22654D}.s-COMPLETED{background:#E9EDF3;color:#455169}.s-CANCELLED{background:#FDE6E4;color:#A8261B}@media (prefers-color-scheme:dark){.s-PENDING{background:#4D3104;color:#FAC965}.s-CONFIRMED{background:#102B61;color:#93B8F8}.s-PREPARING{background:#401206;color:#FFA47A}.s-READY{background:#0B241D;color:#8DD2B4}.s-COMPLETED{background:#252C3D;color:#CFD6E1}.s-CANCELLED{background:#5C130D;color:#F59C93}}
ol{list-style:none;padding:0;margin:0}li{display:flex;align-items:center;gap:12px;padding:8px 0}li .dot{width:14px;height:14px;border-radius:50%;background:var(--line);flex:none}
li.done .dot{background:var(--ok)}li.active .dot{background:var(--primary);box-shadow:0 0 0 6px rgba(255,107,53,.25)}li.active{font-weight:700}li span.t{margin-inline-start:auto;color:var(--muted);font-size:14px}
.btn{display:block;width:100%;text-align:center;background:var(--primary);color:#111827;font:inherit;font-weight:800;text-decoration:none;border:0;border-radius:14px;padding:16px;margin-top:20px;cursor:pointer}.btn.ghost{background:transparent;color:var(--ink);border:1px solid var(--line)}
.btn:focus-visible,.num-input:focus-visible{outline:3px solid var(--primary);outline-offset:2px}
.num-input{display:block;width:100%;margin-top:8px;font:inherit;font-size:40px;font-weight:800;text-align:center;letter-spacing:.08em;font-variant-numeric:tabular-nums;color:var(--ink);background:var(--bg);border:2px solid var(--line);border-radius:14px;padding:12px}
.ready{background:var(--ok-soft);border-color:var(--ok);border-width:2px;text-align:center}.ready h2{margin:0 0 4px;font-size:24px;color:var(--ok)}.ready p{margin:0}
.items{list-style:none;padding:0;margin:8px 0 0}.items li{display:flex;align-items:center;gap:10px;padding:10px 0;border-top:1px solid var(--line)}.items li:first-child{border-top:0}.items .q{font-weight:800;min-width:2.2em}.items .n{flex:1;min-width:0}.items .pill{font-size:13px;white-space:nowrap}
.btn[aria-pressed=true]{background:var(--ok-soft);color:var(--ok);border-color:var(--ok)}
.err{color:var(--bad);font-weight:600;margin:12px 0 0}.small{font-size:13px;word-break:break-all}
.poster{text-align:center}.qr{background:#fff;border-radius:20px;padding:16px;margin:16px auto;max-width:320px}.qr svg{display:block;width:100%;height:auto}
.how{counter-reset:s;text-align:start;max-width:320px;margin:0 auto}.how li{counter-increment:s;font-weight:700}.how li::before{content:counter(s);display:inline-grid;place-items:center;width:28px;height:28px;border-radius:50%;background:var(--primary);color:#111827;flex:none}
@media print{:root{--bg:#fff;--card:#fff;--ink:#111827;--muted:#455169}.no-print{display:none}main{padding-top:0}}
footer{margin-top:24px;font-size:13px;text-align:center}@media (prefers-reduced-motion:no-preference){li.active .dot{animation:p 1.4s ease-in-out infinite}@keyframes p{50%{box-shadow:0 0 0 10px rgba(255,107,53,.08)}}}`;

function shell(
  lang: PageLang,
  title: string,
  body: string,
  token?: string,
  printable = false,
  /** "status:version" the page was rendered with, so live updates never miss a change. */
  state?: string,
): string {
  const scripts = `${token ? '<script src="/t-assets/track.js" defer></script>' : ''}${printable ? '<script src="/t-assets/print.js" defer></script>' : ''}`;
  return `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#111827"><title>${esc(title)} · PICKUPLY</title><style>${CSS}</style></head><body${token ? ` data-token="${esc(token)}"` : ''}${token && state ? ` data-state="${esc(state)}"` : ''}><main><header>${LOGO}<b>pickuply</b></header>${body}</main>${scripts}</body></html>`;
}

/** Server-rendered public tracking page: works without JavaScript; no personal data. */
export function renderTrackingPage(
  data: TrackingView,
  token: string,
  lang: PageLang,
  appScheme: string,
  /** Table page to go back to (counter orders opened from a table QR). */
  tableUrl?: string,
): string {
  const t = T[lang];
  const counter = data.channel === 'COUNTER';
  const tz = 'Africa/Tunis';
  const time = (iso: string) =>
    new Intl.DateTimeFormat(`${lang}-TN`, {
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
      timeZone: tz,
    }).format(new Date(iso));
  const current = STEPS.indexOf(data.status);
  const steps = STEPS.map((s, i) => {
    const at = data.timeline.find((x) => x.status === s)?.at;
    const cls = data.status === 'COMPLETED' || i < current ? 'done' : i === current ? 'active' : '';
    return `<li class="${cls}"${cls === 'active' ? ' aria-current="step"' : ''}><span class="dot"></span>${esc(t[s])}${at ? `<span class="t">${esc(time(at))}</span>` : ''}</li>`;
  }).join('');
  const active = !['COMPLETED', 'CANCELLED'].includes(data.status);
  const body = `<p class="muted">${esc(data.restaurant.name)} — ${esc(data.branch.name)}</p>
<span class="pill s-${esc(data.status)}" role="status" aria-live="polite">${esc(t[data.status])}</span>
<h1>${esc(t.order)} <span class="num">#${esc(data.number)}</span></h1>
${active && data.estimatedReadyAt && data.status !== 'READY' ? `<p>${esc(t.eta)} <b>${esc(time(data.estimatedReadyAt))}</b></p>` : ''}
${data.status === 'READY' ? `<div class="card ready" role="alert"><h2>${esc(t.readyTitle)}</h2><p>${esc(counter ? t.readyBody : t.instructions)}</p></div>` : ''}
${active && data.status !== 'READY' ? `<button class="btn ghost" type="button" data-alert data-active="${esc(t.alertActive)}" aria-pressed="false" hidden>${esc(t.alertOn)}</button>` : ''}
${data.status !== 'CANCELLED' ? `<div class="card"><ol>${steps}</ol></div>` : ''}
${
  // Several lines: show the kitchen progress of each one (D-069).
  active && data.items.length > 1
    ? `<div class="card"><b>${esc(t.items)}</b><ul class="items">${data.items
        .map(
          (i) =>
            `<li><span class="q">${i.quantity}×</span><span class="n">${esc(i.name)}${i.variantName ? ` <span class="muted">· ${esc(i.variantName)}</span>` : ''}</span><span class="pill s-${esc(i.status)}">${esc(t[`item${i.status}`])}</span></li>`,
        )
        .join('')}</ul></div>`
    : ''
}
<div class="card"><b>${esc(t.pickup)}</b><p class="muted" style="margin:4px 0 0">${esc(data.branch.street)}, ${esc(data.branch.city)}</p><p style="margin:12px 0 0">${esc(counter ? t.counter : t.instructions)}</p></div>
${
  counter
    ? tableUrl
      ? `<a class="btn ghost" href="${esc(tableUrl)}">${esc(t.another)}</a>`
      : ''
    : `<a class="btn" href="${esc(`${appScheme}://t/${token}`)}">${esc(t.open)}</a>`
}
${active ? `<footer class="muted">${esc(t.updated)}</footer>` : ''}`;
  return shell(
    lang,
    `${t.title} #${data.number}`,
    body,
    active ? token : undefined,
    false,
    `${data.status}:${data.version}`,
  );
}

/**
 * Page opened by the QR code on the tables: the customer types the number printed on the ticket.
 * A plain GET form, so it works without JavaScript; the server redirects to the tracking page.
 */
export function renderTablePage(
  branch: { id: string; name: string; restaurant: { name: string } },
  lang: PageLang,
  state: { number?: string; error?: 'notFound' | 'badNumber' } = {},
): string {
  const t = T[lang];
  const error = state.error ? t[state.error].replace('{n}', state.number ?? '') : null;
  const body = `<p class="muted">${esc(branch.restaurant.name)} — ${esc(branch.name)}</p>
<h1>${esc(t.tableTitle)}</h1>
<p class="muted">${esc(t.tableLead)}</p>
<form class="card" method="get" action="/b/${esc(branch.id)}" novalidate>
<label for="n"><b>${esc(t.numberLabel)}</b></label>
<input id="n" name="n" class="num-input" inputmode="numeric" autocomplete="off" maxlength="5" pattern="#?[0-9]{1,4}" placeholder="042" value="${esc(state.number ?? '')}" required${error ? ' aria-invalid="true" aria-describedby="err"' : ''} autofocus>
${error ? `<p id="err" class="err" role="alert">${esc(error)}</p>` : ''}
<button class="btn" type="submit">${esc(t.follow)}</button>
</form>`;
  return shell(lang, t.tableTitle, body);
}

/** Printable A5 poster with the table QR code (opened from the dashboard). */
export function renderTablePoster(
  branch: { name: string; restaurant: { name: string } },
  lang: PageLang,
  qrSvg: string,
  url: string,
): string {
  const t = T[lang];
  const body = `<div class="poster">
<p class="muted">${esc(branch.restaurant.name)} — ${esc(branch.name)}</p>
<h1>${esc(t.posterTitle)}</h1>
<div class="qr" role="img" aria-label="QR code">${qrSvg}</div>
<ol class="how"><li>${esc(t.posterStep1)}</li><li>${esc(t.posterStep2)}</li><li>${esc(t.posterStep3)}</li></ol>
<p class="muted small">${esc(url)}</p>
<button class="btn no-print" type="button" data-print>${esc(t.print)}</button>
</div>`;
  return shell(lang, t.posterTitle, body, undefined, true);
}

export function renderInvalidPage(lang: PageLang): string {
  const t = T[lang];
  return shell(lang, t.title, `<h1>${esc(t.title)}</h1><p class="muted">${esc(t.invalid)}</p>`);
}

/**
 * Progressive enhancement served from the same origin (CSP script-src 'self'). Polls the JSON
 * endpoint and swaps in the freshly rendered page when the order changes, without a reload: a
 * reload would drop the tap that lets the browser play sound and vibrate. When the customer turned
 * the alert on, READY (or CANCELLED) rings, vibrates and blinks the tab title. The screen is kept
 * awake where the browser allows it, so the alert is not missed while the phone lies on the table.
 */
export const TRACK_SCRIPT = `(()=>{const b=document.body,t=b.dataset.token;if(!t)return;
let v=b.dataset.state||null,armed=false,ctx=null,lock=null,busy=false,timer=0,blink=0;
function beep(){if(!ctx)return;try{const n=ctx.currentTime;[0,0.4,0.8,1.6,2,2.4].forEach(function(o){const g=ctx.createGain(),s=ctx.createOscillator();s.type='sine';s.frequency.value=o<1.2?880:1175;g.gain.setValueAtTime(0.0001,n+o);g.gain.exponentialRampToValueAtTime(0.5,n+o+0.02);g.gain.exponentialRampToValueAtTime(0.0001,n+o+0.32);s.connect(g);g.connect(ctx.destination);s.start(n+o);s.stop(n+o+0.34);});}catch(e){}}
function wake(){try{if(navigator.wakeLock&&!lock&&document.visibilityState==='visible')navigator.wakeLock.request('screen').then(function(l){lock=l;l.addEventListener('release',function(){lock=null;});}).catch(function(){});}catch(e){}}
function bind(){const btn=document.querySelector('[data-alert]');if(!btn)return;btn.hidden=false;
if(armed){btn.textContent=btn.dataset.active;btn.setAttribute('aria-pressed','true');}
btn.addEventListener('click',function(){armed=true;try{const A=window.AudioContext||window.webkitAudioContext;if(A&&!ctx)ctx=new A();if(ctx&&ctx.state==='suspended')ctx.resume();const g=ctx.createGain();g.gain.value=0.0001;const s=ctx.createOscillator();s.connect(g);g.connect(ctx.destination);s.start();s.stop(ctx.currentTime+0.05);}catch(e){}
try{if(navigator.vibrate)navigator.vibrate(60);}catch(e){}wake();btn.textContent=btn.dataset.active;btn.setAttribute('aria-pressed','true');});}
function ring(){if(armed)beep();try{if(navigator.vibrate)navigator.vibrate([500,200,500,200,900]);}catch(e){}
const title=document.title;let i=0;clearInterval(blink);blink=setInterval(function(){document.title=(i++%2===0)?'🔔 '+((document.querySelector('.ready h2')||document.querySelector('.pill')||{}).textContent||title):title;if(i>40){clearInterval(blink);document.title=title;}},1000);}
async function swap(){const r=await fetch(location.href,{cache:'no-store',headers:{Accept:'text/html'}});if(!r.ok)return false;const d=new DOMParser().parseFromString(await r.text(),'text/html');const m=d.querySelector('main'),cur=document.querySelector('main');if(!m||!cur)return false;cur.innerHTML=m.innerHTML;document.title=d.title;bind();return true;}
async function check(){if(busy)return;busy=true;try{const r=await fetch('/v1/public/tracking/'+encodeURIComponent(t),{cache:'no-store'});if(!r.ok)return;const d=await r.json();const k=d.status+':'+d.version;if(v===null){v=k;return;}if(k===v)return;const was=v.split(':')[0];v=k;
if(!(await swap())){location.reload();return;}if(d.status!==was&&(d.status==='READY'||d.status==='CANCELLED'))ring();if(d.status==='COMPLETED'||d.status==='CANCELLED')clearInterval(timer);}catch(e){}finally{busy=false;}}
bind();check();timer=setInterval(check,8000);document.addEventListener('visibilitychange',function(){if(document.visibilityState==='visible'){check();if(armed)wake();}});})();`;

/** Print button of the table poster (inline scripts are blocked by the CSP). */
export const PRINT_SCRIPT = `document.querySelectorAll('[data-print]').forEach((b)=>b.addEventListener('click',()=>window.print()));`;
