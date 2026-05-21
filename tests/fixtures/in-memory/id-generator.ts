import { IdGenerator } from "@/ports/id-generator";
export class SeqIdGenerator implements IdGenerator {
  private n = 0;
  uuid() { this.n += 1; return `id-${this.n}`; }
}
