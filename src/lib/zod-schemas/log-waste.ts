import { z } from "zod";

export const LogWasteSchema = z.object({
  itemId: z.string().uuid(),
  qty: z.number().positive(),
  reasonCode: z.enum(["spoilage", "prep-error", "overproduction", "drop", "comp", "contamination"]),
  notes: z.string().max(500).optional(),
});
