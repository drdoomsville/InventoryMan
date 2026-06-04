export class Money {
  constructor(public readonly cents: bigint) {}
  plus(o: Money) { return new Money(this.cents + o.cents); }
  times(n: number) {
    // Integer multiplier: stay in bigint so large cent values keep full precision
    // (the old Number(this.cents) round-trip lost precision above 2^53 cents).
    if (Number.isInteger(n)) return new Money(this.cents * BigInt(n));
    // Fractional multiplier: scale the rate to an integer and round-half-up,
    // without ever converting the bigint cents to a float.
    const SCALE = 1_000_000n;
    const scaledRate = BigInt(Math.round(n * 1_000_000));
    const num = this.cents * scaledRate;
    const half = SCALE / 2n;
    const rounded = num >= 0n ? (num + half) / SCALE : (num - half) / SCALE;
    return new Money(rounded);
  }
  format(currency: "USD" | "EUR" | "GBP" = "USD") {
    const sym = { USD: "$", EUR: "€", GBP: "£" }[currency];
    const major = Number(this.cents) / 100;
    return `${sym}${major.toFixed(2)}`;
  }
}
export const money = (major: number) => new Money(BigInt(Math.round(major * 100)));
