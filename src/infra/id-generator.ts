import type { IdGenerator } from "@/ports/id-generator";

export const cryptoIds: IdGenerator = {
  uuid: () => crypto.randomUUID(),
};
