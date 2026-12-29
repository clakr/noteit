export type MarkLabel =
  | { readonly "aria-hidden": true }
  | { readonly role: "img"; readonly "aria-label": string };

export const markLabel = (name: string): MarkLabel =>
  name === "" ? { "aria-hidden": true } : { role: "img", "aria-label": name };
