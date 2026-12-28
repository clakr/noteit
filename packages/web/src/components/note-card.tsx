import type { AttachmentRef } from "@noteit/domain/note/attachment-path";
import type { ShownNote } from "@noteit/domain/note/shown-note";
import { cn } from "cn";
import { Attachments } from "@/components/attachments.tsx";
import { Markdown } from "@/components/markdown.tsx";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

export function NoteCard({
  note,
  at,
  className = "",
  highlighted = false,
}: {
  note: ShownNote;
  at: Omit<AttachmentRef, "attachmentId">;
  className?: string;
  highlighted?: boolean;
}) {
  return (
    <Card
      className={cn(
        "transition-shadow duration-1000 data-highlighted:ring-2 data-highlighted:ring-primary motion-reduce:transition-none",
        className,
      )}
      {...(highlighted ? { "data-highlighted": "" } : {})}
    >
      <CardContent className="flex flex-col gap-2">
        {(note.fyi !== null || note.late) && (
          <div className="flex gap-1">
            {note.fyi !== null && <Badge variant="secondary">FYI {note.fyi.status}</Badge>}
            {note.late && <Badge variant="secondary">after completion</Badge>}
          </div>
        )}
        <Markdown source={note.body} />
        <Attachments at={at} attachments={note.attachments} />
      </CardContent>
    </Card>
  );
}
