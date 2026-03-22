export function getCurrencySymbol(currency: string | undefined | null): string {
  const code = String(currency || 'KHR').trim().toUpperCase();
  const symbols: Record<string, string> = {
    KHR: '៛',
    USD: '$',
    EUR: '€',
    GBP: '£',
    JPY: '¥',
    THB: '฿'
  };
  return symbols[code] || code;
}

export function formatCurrency(value: number | string | null | undefined, currency: string | undefined | null): string {
  const code = String(currency || 'KHR').trim().toUpperCase();
  let numeric = Number(value ?? 0);
  if (!Number.isFinite(numeric)) {
    numeric = 0;
  }
  if (code === 'KHR') {
    return `${getCurrencySymbol(code)} ${Math.round(numeric).toLocaleString('en-US')}`;
  }
  const formatted = Number(numeric).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${getCurrencySymbol(code)} ${formatted}`;
}
