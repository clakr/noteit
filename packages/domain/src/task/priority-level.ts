import * as Schema from "effect/Schema";

export const DefaultScale = ["p1", "p2", "p3"] as const;

export const Untriaged = "untriaged" as const;

export const PriorityLevel = Schema.Literals([Untriaged, ...DefaultScale]);
export type PriorityLevel = typeof PriorityLevel.Type;

export const ScaleLevel = Schema.Literals(DefaultScale);
export const isScaleLevel = Schema.is(ScaleLevel);
