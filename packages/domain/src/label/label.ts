import * as Arr from "effect/Array";
import * as Equivalence from "effect/Equivalence";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as Str from "effect/String";
import { LabelId } from "./label.id.ts";

const ShortText = Schema.NonEmptyString.check(Schema.isTrimmed(), Schema.isMaxLength(50));

export const LabelName = ShortText;

export const LabelGroup = ShortText;

export const LabelDescription = Schema.NonEmptyString.check(
  Schema.isTrimmed(),
  Schema.isMaxLength(100),
);

export const LabelColour = Schema.Literals([
  "grey",
  "red",
  "orange",
  "yellow",
  "green",
  "blue",
  "purple",
  "pink",
]);
export type LabelColour = typeof LabelColour.Type;

export const optionalColourPlaceholder = `<one of ${LabelColour.literals.join(", ")}, optional>`;

export const DefaultLabelColour: LabelColour = "grey";

export const Label = Schema.Struct({
  labelId: LabelId,
  name: LabelName,
  description: LabelDescription,
  colour: LabelColour,
  group: Schema.NullOr(LabelGroup),
  retired: Schema.Boolean,
});
export type Label = typeof Label.Type;

export const sameLabelText = Equivalence.mapInput(Str.Equivalence, (text: string) =>
  text.toLowerCase(),
);

export const sameGroup = (a: Label, b: Label): boolean =>
  a.group !== null && b.group !== null && sameLabelText(a.group, b.group);

export const labelNamed = (labels: ReadonlyArray<Label>, name: string): Option.Option<Label> =>
  Arr.findFirst(labels, (label) => sameLabelText(label.name, name));
