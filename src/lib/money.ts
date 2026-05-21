export class Money {
  constructor(public readonly cents: bigint) {}
  plus(o: Money) { return new Money(this.cents + o.cents); }
  times(n: number) { return new Money(BigInt(Math.round(Number(this.cents) * n))); }
  format(currency: "USD" | "EUR" | "GBP" = "USD") {
    const sym = { USD: "$", EUR: "€", GBP: "£" }[currency];
    const major = Number(this.cents) / 100;
    return `${sym}${major.toFixed(2)}`;
  }
}
export const money = (major: number) => new Money(BigInt(Math.round(major * 100)));
