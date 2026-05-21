import { RecountRepository } from "@/ports/recount-repository";
import { Clock } from "@/ports/clock";
import { IdGenerator } from "@/ports/id-generator";
import { Recount } from "@/domain/recount/recount";
import { Result, ok } from "@/lib/result";

export class StartRecount {
  constructor(
    private recounts: RecountRepository,
    private clock: Clock,
    private ids: IdGenerator,
  ) {}

  async execute(input: { performedBy: string }): Promise<Result<{ recountId: string }, string>> {
    const r = Recount.start({
      id: this.ids.uuid(),
      startedAt: this.clock.now().toISOString(),
      performedBy: input.performedBy,
    });
    await this.recounts.save(r);
    return ok({ recountId: r.id });
  }
}
