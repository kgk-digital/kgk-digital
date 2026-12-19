// Money is counted in cents (integers): never a floating point number, so
// 25.10 + 0.20 stays 25.30 (card #81).
export type Cents = number;

export function euroToCents(euros: number | string): Cents {
  const value = typeof euros === "string" ? Number(euros) : euros;
  if (!Number.isFinite(value) || value < 0) throw new Error(`Invalid amount: ${String(euros)}`);
  return Math.round(value * 100);
}

// "25.00", as PayPal.Me and the database expect it.
export function centsToDecimal(cents: Cents): string {
  return (cents / 100).toFixed(2);
}
