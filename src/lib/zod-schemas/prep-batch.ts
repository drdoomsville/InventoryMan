import { z } from "zod";

export const PrepBatchSchema = z.object({
  itemId: z.string().uuid(),
  batchSize: z.number().positive(),
  notes: z.string().max(500).optional(),
});
