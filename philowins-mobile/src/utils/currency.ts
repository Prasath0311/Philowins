export function formatInr(amount: number | string | undefined | null): string {
  const num = typeof amount === 'number' ? amount : Number.parseFloat(String(amount || 0));
  if (!Number.isFinite(num)) return '₹0';
  return `₹${num.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
