import type { TaskContextResult } from "@noteit/domain/task/task-context.query";
import { useId } from "react";
import { ConnectionLabel } from "@/components/connection-label.tsx";
import { FamilyTree, hasFamily } from "@/components/task-family.tsx";
import { hasRelations, RelationGroups } from "@/components/task-relations.tsx";
import type { NoteitReads } from "@/noteit-reads.ts";

export const hasConnections = (context: TaskContextResult): boolean =>
  hasFamily(context) || hasRelations(context.relations);

export function TaskConnections({
  context,
  reads,
  now,
}: {
  context: TaskContextResult;
  reads: NoteitReads;
  now: number;
}) {
  const familyId = useId();
  return (
    <div className="flex flex-col gap-4">
      {hasFamily(context) && (
        <div className="flex flex-col gap-1">
          <ConnectionLabel connection="family" id={familyId} />
          <FamilyTree context={context} labelledBy={familyId} />
        </div>
      )}
      <RelationGroups
        relations={context.relations}
        reads={reads}
        projectId={context.project.projectId}
        now={now}
      />
    </div>
  );
}
