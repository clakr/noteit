import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import { ManyMatches } from "./many-matches.rejection.ts";
import { NoMatch } from "./no-match.rejection.ts";

export const FindAndReplace = {
  find: Schema.NonEmptyString.annotate({
    description: "The exact text to find, matching case. Copy it from the current text.",
  }),
  replace: Schema.String.annotate({
    description: "The text to put in its place, taken as it is. Empty removes it.",
  }),
  replaceAll: Schema.optionalKey(
    Schema.Boolean.annotate({
      description: "Replace every match. Without it, find must match exactly once.",
    }),
  ),
};

export const replaceText = Effect.fnUntraced(function* (
  text: string,
  edit: { readonly find: string; readonly replace: string; readonly replaceAll?: boolean },
) {
  const pieces = text.split(edit.find);
  const matches = pieces.length - 1;
  if (matches === 0) return yield* new NoMatch();
  if (matches > 1 && edit.replaceAll !== true) return yield* new ManyMatches({ matches });
  return pieces.join(edit.replace);
});
