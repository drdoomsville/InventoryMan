import Decimal from "decimal.js";
export class Qty {
  constructor(private readonly d: Decimal) {}
  plus(o: Qty) { return new Qty(this.d.plus(o.d)); }
  minus(o: Qty) { return new Qty(this.d.minus(o.d)); }
  times(n: number | string) { return new Qty(this.d.times(n)); }
  gte(o: Qty) { return this.d.gte(o.d); }
  lte(o: Qty) { return this.d.lte(o.d); }
  isZero() { return this.d.isZero(); }
  toNumber() { return this.d.toNumber(); }
  toString() { return this.d.toString(); }
}
export const qty = (v: string | number) => new Qty(new Decimal(v));
