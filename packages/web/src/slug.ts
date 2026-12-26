const MAX_LENGTH = 60;

const spelledOut: Record<string, string> = {
  ß: "ss",
  ẞ: "ss",
  ø: "o",
  Ø: "o",
  æ: "ae",
  Æ: "ae",
  œ: "oe",
  Œ: "oe",
  ł: "l",
  Ł: "l",
  đ: "d",
  Đ: "d",
  þ: "th",
  Þ: "th",
};

const trimDashes = (text: string) => text.replace(/^-+|-+$/g, "");

export const slug = (text: string): string | undefined => {
  const dashed = trimDashes(
    text
      .replace(/[ßẞøØæÆœŒłŁđĐþÞ]/g, (letter) => spelledOut[letter] ?? letter)
      .normalize("NFKD")
      .replace(/\p{M}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-"),
  );
  const lastDash = dashed.lastIndexOf("-", MAX_LENGTH);
  const cut =
    dashed.length <= MAX_LENGTH
      ? dashed
      : trimDashes(dashed.slice(0, lastDash > 0 ? lastDash : MAX_LENGTH));
  return cut === "" ? undefined : cut;
};
