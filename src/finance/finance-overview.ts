/** Adaptar ao modelo real do aplicativo. Valores sempre em centavos inteiros. */
export type Bill = { id: string; outstandingCents: number; status: 'pending' | 'partial' | 'paid' | 'cancelled' };
export type ProtectedPot = { id: string; balanceCents: number; protected: boolean };
export function cents(n: number): number {
  if (!Number.isSafeInteger(n) || n < 0) throw new Error('Valor monetário inválido.');
  return n;
}
export function safeSum(values: number[]): number { return cents(values.reduce((a, b) => a + cents(b), 0)); }
export function overview(realCashCents: number, bills: Bill[], pots: ProtectedPot[]) {
  if (!Number.isSafeInteger(realCashCents)) throw new Error('Saldo inválido.');
  const pending = bills.filter(b => b.status === 'pending' || b.status === 'partial');
  const payableCents = safeSum(pending.map(b => b.outstandingCents));
  const protectedCents = safeSum(pots.filter(p => p.protected).map(p => p.balanceCents));
  const forecastCents = realCashCents - payableCents;
  if (!Number.isSafeInteger(forecastCents)) throw new Error('Previsão inválida.');
  return { cashCents: realCashCents, payableCents, pendingCount: pending.length, protectedCents, forecastCents };
}
export const brl = (n: number) => new Intl.NumberFormat('pt-BR', {style:'currency', currency:'BRL'}).format(n / 100);
export function parseBRL(s: string): number {
  const normalized = s.trim().replace(/^R\$\s*/, '').replace(/\s/g, '');
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(normalized) && !/^\d{1,3}(?:\.\d{3})+,\d{1,2}$/.test(normalized)) throw new Error('Informe um valor em reais, como 120,50.');
  const parts = (normalized.includes(',') ? normalized.replace(/\./g, '').replace(',', '.') : normalized).split('.');
  return cents(Number(parts[0]) * 100 + Number((parts[1] || '').padEnd(2, '0')));
}
