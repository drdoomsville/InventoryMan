export interface BatchProps {
  id: string; itemId: string; prepDate: string; expiryDate: string;
  qtyInitial: number; qtyRemaining?: number; preppedBy: string;
  recipeIdUsed?: string | null; notes?: string | null;
}
export class Batch {
  private constructor(private readonly p: Required<BatchProps>) {}
  static create(p: BatchProps): Batch {
    if (p.qtyInitial <= 0) throw new Error("qtyInitial > 0");
    if (p.expiryDate < p.prepDate) throw new Error("expiryDate must be >= prepDate");
    return new Batch({
      id: p.id, itemId: p.itemId, prepDate: p.prepDate, expiryDate: p.expiryDate,
      qtyInitial: p.qtyInitial, qtyRemaining: p.qtyRemaining ?? p.qtyInitial,
      preppedBy: p.preppedBy, recipeIdUsed: p.recipeIdUsed ?? null, notes: p.notes ?? null,
    });
  }
  consume(amount: number): Batch {
    if (amount > this.p.qtyRemaining) throw new Error("Insufficient quantity in batch");
    return new Batch({ ...this.p, qtyRemaining: this.p.qtyRemaining - amount });
  }
  get id() { return this.p.id; } get itemId() { return this.p.itemId; }
  get prepDate() { return this.p.prepDate; } get expiryDate() { return this.p.expiryDate; }
  get qtyInitial() { return this.p.qtyInitial; } get qtyRemaining() { return this.p.qtyRemaining; }
  get preppedBy() { return this.p.preppedBy; }
  get recipeIdUsed() { return this.p.recipeIdUsed; }
  get notes() { return this.p.notes; }
  get isEmpty() { return this.p.qtyRemaining === 0; }
}
