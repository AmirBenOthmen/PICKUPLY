import { formatMoney } from '@pickuply/shared-types';
import { esc, type PageLang } from '../tracking-page/render.js';

const T: Record<
  PageLang,
  {
    ticket: string;
    order: string;
    total: string;
    paid: string;
    follow: string;
    steps: string;
    keep: string;
  }
> = {
  fr: {
    ticket: 'Ticket de caisse',
    order: 'Commande',
    total: 'Total',
    paid: 'Payé à la caisse',
    follow: 'Suivez votre commande',
    steps: 'Scannez le QR code sur votre table ou ci-dessous, puis entrez votre numéro.',
    keep: 'Gardez ce ticket : présentez-le au comptoir pour récupérer votre commande.',
  },
  en: {
    ticket: 'Receipt',
    order: 'Order',
    total: 'Total',
    paid: 'Paid at the till',
    follow: 'Track your order',
    steps: 'Scan the QR code on your table or below, then enter your number.',
    keep: 'Keep this ticket and show it at the counter to collect your order.',
  },
  ar: {
    ticket: 'تذكرة الصندوق',
    order: 'الطلب',
    total: 'المجموع',
    paid: 'مدفوع عند الصندوق',
    follow: 'تابع طلبك',
    steps: 'امسح رمز QR على طاولتك أو أدناه، ثم أدخل رقمك.',
    keep: 'احتفظ بهذه التذكرة وقدّمها عند الشباك لاستلام طلبك.',
  },
};

export interface ReceiptOrder {
  number: string;
  createdAt: Date;
  currency: string;
  total: number;
  restaurant: { name: string };
  branch: { name: string; street: string; city: string };
  items: {
    productName: string;
    variantName: string | null;
    quantity: number;
    lineTotal: number;
    notes: string | null;
    extras: { name: string }[];
  }[];
}

/**
 * Customer ticket printed at the till (D-069): sized for 80 mm thermal paper, also fine on A4.
 * Rendered by the server so every till prints the same ticket, with the table QR code.
 */
export function renderReceipt(order: ReceiptOrder, lang: PageLang, qrSvg: string): string {
  const t = T[lang];
  const locale = `${lang}-TN`;
  const money = (v: number) => formatMoney(v, order.currency, locale);
  const when = new Intl.DateTimeFormat(locale, {
    dateStyle: 'short',
    timeStyle: 'short',
    hourCycle: 'h23',
    timeZone: 'Africa/Tunis',
  }).format(order.createdAt);
  const lines = order.items
    .map((i) => {
      const detail = [i.variantName, ...i.extras.map((e) => e.name)].filter(Boolean).join(', ');
      return `<tr><td class="q">${i.quantity}×</td><td>${esc(i.productName)}${detail ? `<div class="d">${esc(detail)}</div>` : ''}${i.notes ? `<div class="d">« ${esc(i.notes)} »</div>` : ''}</td><td class="p">${esc(money(i.lineTotal))}</td></tr>`;
    })
    .join('');
  return `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}"><head><meta charset="utf-8"><title>${esc(t.ticket)} #${esc(order.number)}</title><style>
@page{size:80mm auto;margin:4mm}*{box-sizing:border-box}body{margin:0 auto;max-width:72mm;font:13px/1.35 system-ui,-apple-system,'Segoe UI',sans-serif;color:#000}
.c{text-align:center}h1{font-size:16px;margin:0}.m{font-size:11px;margin:2px 0}hr{border:0;border-top:1px dashed #000;margin:8px 0}
.lbl{font-size:12px;letter-spacing:.1em;text-transform:uppercase;margin:6px 0 0}.num{font-size:56px;font-weight:800;line-height:1;margin:2px 0 6px;font-variant-numeric:tabular-nums}
table{width:100%;border-collapse:collapse}td{vertical-align:top;padding:2px 0}.q{width:9mm;font-weight:700}.p{text-align:end;white-space:nowrap;padding-inline-start:4px}.d{font-size:11px}
.tot td{font-size:15px;font-weight:800;padding-top:4px}.qr{width:34mm;margin:4px auto}.qr svg{display:block;width:100%;height:auto}
</style></head><body>
<div class="c"><h1>${esc(order.restaurant.name)}</h1><p class="m">${esc(order.branch.name)} · ${esc(order.branch.street)}, ${esc(order.branch.city)}</p><p class="m">${esc(when)}</p></div>
<hr><div class="c"><p class="lbl">${esc(t.order)}</p><p class="num">${esc(order.number)}</p></div><hr>
<table>${lines}<tr class="tot"><td></td><td>${esc(t.total)}</td><td class="p">${esc(money(order.total))}</td></tr></table>
<p class="m">${esc(t.paid)}</p><hr>
<div class="c"><b>${esc(t.follow)}</b><div class="qr">${qrSvg}</div><p class="m">${esc(t.steps)}</p><p class="m">${esc(t.keep)}</p></div>
</body></html>`;
}
