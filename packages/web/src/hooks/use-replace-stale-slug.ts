import { useNavigate, useParams } from "@tanstack/react-router";
import { useEffect } from "react";
import type { projectLink, taskLink } from "@/links.ts";

export function useReplaceStaleSlug(
  current: ReturnType<typeof projectLink> | ReturnType<typeof taskLink> | undefined,
) {
  const navigate = useNavigate();
  const { slug: urlSlug } = useParams({ strict: false });
  useEffect(() => {
    if (current === undefined || current.params.slug === urlSlug) return;
    void navigate({ ...current, search: true, state: true, replace: true, resetScroll: false });
  }, [current, urlSlug, navigate]);
}
