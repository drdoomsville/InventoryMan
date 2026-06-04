export interface RecountProps {
  id: string; startedAt: string; completedAt?: string | null;
  performedBy: string; signedOffBy?: string | null; notes?: string | null;
}
export class Recount {
  private constructor(private readonly p: Required<RecountProps>) {}
  static start(p: Pick<RecountProps, "id" | "startedAt" | "performedBy">): Recount {
    return new Recount({ id: p.id, startedAt: p.startedAt, completedAt: null,
      performedBy: p.performedBy, signedOffBy: null, notes: null });
  }
  complete(at: string, signedOffBy: string, notes?: string): Recount {
    if (this.isComplete) throw new Error("Recount is already completed");
    return new Recount({ ...this.p, completedAt: at, signedOffBy, notes: notes ?? null });
  }
  get id() { return this.p.id; }
  get startedAt() { return this.p.startedAt; }
  get completedAt() { return this.p.completedAt; }
  get performedBy() { return this.p.performedBy; }
  get signedOffBy() { return this.p.signedOffBy; }
  get notes() { return this.p.notes; }
  get isComplete() { return this.p.completedAt != null; }
  static restore(p: Required<RecountProps>): Recount { return new Recount(p); }
}
