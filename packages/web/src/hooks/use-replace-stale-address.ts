import { useNavigate, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import type { projectLink, taskLink } from "@/links.ts";

export function useReplaceStaleAddress(
  current: ReturnType<typeof projectLink> | ReturnType<typeof taskLink> | undefined,
) {
  const navigate = useNavigate();
  const urlParams: Readonly<Record<string, string | undefined>> = useParams({ strict: false });
  useEffect(() => {
    if (
      current === undefined ||
      Object.entries(current.params).every(([name, value]) => urlParams[name] === value)
    )
      return;
    void navigate({ ...current, search: true, state: true, replace: true, resetScroll: false });
  }, [current, urlParams, navigate]);
}
