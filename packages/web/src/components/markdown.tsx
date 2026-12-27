import { useMemo } from "react";
import { renderMarkdown } from "@/markdown.ts";

export function Markdown({ source }: { source: string }) {
  const html = useMemo(() => renderMarkdown(source), [source]);
  return (
    <div
      className="prose prose-sm max-w-none prose-theme"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
