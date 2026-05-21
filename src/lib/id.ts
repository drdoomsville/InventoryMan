export type Uuid = string & { readonly __brand: "Uuid" };
export const asUuid = (s: string): Uuid => s as Uuid;
