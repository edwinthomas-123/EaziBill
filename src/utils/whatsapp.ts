import type { Bill, Customer, Language, ShopSettings } from '../types';

function normalizeIndianPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.startsWith('91') && digits.length === 12) return digits;
  return digits;
}

export function buildWhatsAppBillText(
  bill: Bill,
  settings: ShopSettings,
  lang: Language
): string {
  const dateStr = new Date(bill.date).toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const itemLines = bill.items
    .map(
      (item, idx) =>
        `${idx + 1}. ${item.name} × ${item.qty} = ₹${item.lineTotal.toFixed(2)}`
    )
    .join('\n');

  const lines: string[] = [
    `*${settings.shopName}*`,
    settings.phone ? `📞 ${settings.phone}` : '',
    `🧾 *${lang === 'ml' ? 'ബിൽ നമ്പർ' : 'Bill No'}:* ${bill.invoiceNumber}`,
    `📅 ${dateStr}`,
    '------------------------',
    itemLines,
    '------------------------',
    bill.discountAmount > 0
      ? `Discount: -₹${bill.discountAmount.toFixed(2)}`
      : '',
    `*${lang === 'ml' ? 'ആകെ തുക' : 'Total'}: ₹${bill.total.toFixed(2)}*`,
    `Payment: ${bill.paymentMode.toUpperCase()}`,
  ];

  if (bill.khataAmount > 0) {
    lines.push(`📒 Khata Added: ₹${bill.khataAmount.toFixed(2)}`);
  }

  if (settings.eaziQrReviewLink.trim()) {
    lines.push('');
    lines.push(
      lang === 'ml'
        ? `⭐ ഞങ്ങളുടെ സേവനം ഇഷ്ടപ്പെട്ടെങ്കിൽ ഇവിടെ റിവ്യൂ നൽകൂ:\n${settings.eaziQrReviewLink.trim()}`
        : `⭐ Loved shopping with us? Leave a quick Google Review:\n${settings.eaziQrReviewLink.trim()}`
    );
  }

  lines.push('');
  lines.push('_E-Bill powered by EaziBill (EaziBusiness)_');

  return lines.filter((l) => l !== '').join('\n');
}

export function openWhatsAppBill(
  bill: Bill,
  settings: ShopSettings,
  lang: Language,
  phoneOverride?: string
): void {
  const text = buildWhatsAppBillText(bill, settings, lang);
  const targetPhone = phoneOverride || bill.customerPhone || '';
  const normalized = targetPhone ? normalizeIndianPhone(targetPhone) : '';
  const url = normalized
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}

export function buildKhataReminderText(
  customer: Customer,
  settings: ShopSettings,
  lang: Language
): string {
  if (lang === 'ml') {
    return [
      `നമസ്കാരം ${customer.name} 🙏`,
      `*${settings.shopName}* കടയിൽ നിന്നുള്ള സന്ദേശമാണ്.`,
      `താങ്കളുടെ നിലവിലുള്ള ഖാത (കടം) ബാക്കി: *₹${customer.khataBalance.toFixed(2)}*`,
      settings.upiId ? `UPI വഴി അയക്കാൻ: ${settings.upiId}` : '',
      'സൗകര്യം പോലെ തുക അയക്കുമല്ലോ. നന്ദി!',
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `Namaste ${customer.name} 🙏`,
    `Polite reminder from *${settings.shopName}*.`,
    `Your current Khata balance is: *₹${customer.khataBalance.toFixed(2)}*`,
    settings.upiId ? `Pay via UPI: ${settings.upiId}` : '',
    'Thank you for your business!',
  ]
    .filter(Boolean)
    .join('\n');
}

export function openWhatsAppKhataReminder(
  customer: Customer,
  settings: ShopSettings,
  lang: Language
): void {
  const text = buildKhataReminderText(customer, settings, lang);
  const normalized = normalizeIndianPhone(customer.phone);
  const url = normalized
    ? `https://wa.me/${normalized}?text=${encodeURIComponent(text)}`
    : `https://wa.me/?text=${encodeURIComponent(text)}`;
  window.open(url, '_blank', 'noopener,noreferrer');
}
