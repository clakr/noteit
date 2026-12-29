import type { MarkLabel } from "@/components/mark-label.ts";

export function OpenCodeLogo(label: MarkLabel) {
  return (
    <svg viewBox="0 0 240 300" width="16" height="20" className="mx-1 shrink-0" {...label}>
      <path
        d="M180 240H60V120H180V240Z"
        className="fill-[var(--opencode-ink,#1F1F1F)] [fill-opacity:var(--opencode-shade,0.2)] dark:fill-[var(--opencode-ink,#EEEEEE)] dark:[fill-opacity:var(--opencode-shade,0.28)]"
      />
      <path
        d="M180 60H60V240H180V60ZM240 300H0V0H240V300Z"
        className="fill-[var(--opencode-ink,#1F1F1F)] dark:fill-[var(--opencode-ink,#EEEEEE)]"
      />
    </svg>
  );
}
