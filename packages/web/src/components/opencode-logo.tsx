import { cn } from "cn";

const onPage = {
  ink: "fill-[#1F1F1F] dark:fill-[#EEEEEE]",
  shade: "fill-[#1F1F1F] [fill-opacity:0.2] dark:fill-[#EEEEEE] dark:[fill-opacity:0.28]",
};

const onInverse = {
  ink: "fill-[#EEEEEE] dark:fill-[#1F1F1F]",
  shade: "fill-[#EEEEEE] [fill-opacity:0.28] dark:fill-[#1F1F1F] dark:[fill-opacity:0.2]",
};

export function OpenCodeLogo({
  label = "",
  inverse = false,
  className = "",
}: {
  label?: string;
  inverse?: boolean;
  className?: string;
}) {
  const fills = inverse ? onInverse : onPage;
  return (
    <svg
      viewBox="0 0 240 300"
      width="16"
      height="20"
      className={cn("shrink-0", className)}
      {...(label === "" ? { "aria-hidden": true } : { role: "img", "aria-label": label })}
    >
      <path d="M180 240H60V120H180V240Z" className={fills.shade} />
      <path d="M180 60H60V240H180V60ZM240 300H0V0H240V300Z" className={fills.ink} />
    </svg>
  );
}
