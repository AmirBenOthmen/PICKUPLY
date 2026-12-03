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
a.btn{display:block;text-align:center;background:var(--primary);color:#111827;font-weight:800;text-decoration:none;border-radius:14px;padding:16px;margin-top:20px}
footer{margin-top:24px;font-size:13px;text-align:center}@media (prefers-reduced-motion:no-preference){li.active .dot{animation:p 1.4s ease-in-out infinite}@keyframes p{50%{box-shadow:0 0 0 10px rgba(255,107,53,.08)}}}`;

function shell(lang: PageLang, title: string, body: string, token?: string): string {
  return `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="theme-color" content="#111827"><title>${esc(title)} · PICKUPLY</title><style>${CSS}</style></head><body${token ? ` data-token="${esc(token)}"` : ''}><main><header>${LOGO}<b>pickuply</b></header>${body}</main>${token ? '<script src="/t-assets/track.js" defer></script>' : ''}</body></html>`;
}

/** Server-rendered public tracking page: works without JavaScript; no personal data. */
export function renderTrackingPage(
  data: TrackingView,
  token: string,
  lang: PageLang,
  appScheme: string,
): string {
  const t = T[lang];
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
${data.status !== 'CANCELLED' ? `<div class="card"><ol>${steps}</ol></div>` : ''}
<div class="card"><b>${esc(t.pickup)}</b><p class="muted" style="margin:4px 0 0">${esc(data.branch.street)}, ${esc(data.branch.city)}</p><p style="margin:12px 0 0">${esc(t.instructions)}</p></div>
<a class="btn" href="${esc(`${appScheme}://t/${token}`)}">${esc(t.open)}</a>
${active ? `<footer class="muted">${esc(t.updated)}</footer>` : ''}`;
  return shell(lang, `${t.title} #${data.number}`, body, active ? token : undefined);
}

export function renderInvalidPage(lang: PageLang): string {
  const t = T[lang];
  return shell(lang, t.title, `<h1>${esc(t.title)}</h1><p class="muted">${esc(t.invalid)}</p>`);
}

/**
 * Progressive enhancement served from the same origin (CSP script-src 'self'): polls the JSON
 * endpoint and reloads the server-rendered page when the order changes.
 */
export const TRACK_SCRIPT = `(()=>{const t=document.body.dataset.token;if(!t)return;let v=null;
async function check(){try{const r=await fetch('/v1/public/tracking/'+encodeURIComponent(t),{cache:'no-store'});if(!r.ok)return;const d=await r.json();const k=d.status+':'+d.version;if(v===null){v=k;return;}if(k!==v)location.reload();}catch(e){}}
check();setInterval(()=>{if(document.visibilityState==='visible')check();},10000);document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')check();});})();`;
