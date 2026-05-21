import { z } from "zod";

export const LogPurchaseSchema = z.object({
  itemId: z.string().uuid(),
  qty: z.number().positive(),
  unitCostCents: z.bigint().positive(),
  supplierId: z.string().uuid().nullable(),
  notes: z.string().max(500).optional(),
});
