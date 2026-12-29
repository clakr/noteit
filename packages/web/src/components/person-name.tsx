import type { Person } from "@noteit/domain/people/person";
import type { PersonId } from "@noteit/domain/people/person.id";
import { useQuery } from "@tanstack/react-query";
import { useId } from "react";
import { Badge } from "@/components/ui/badge";
import type { NoteitReads } from "@/noteit-reads.ts";
import { listPeople } from "@/queries.ts";

function NameIn({ people, personId }: { people: ReadonlyArray<Person>; personId: PersonId }) {
  const person = people.find((candidate) => candidate.personId === personId);
  return person === undefined ? (
    <span className="text-muted-foreground">Unknown person</span>
  ) : (
    <span>{person.name}</span>
  );
}

export const usePeople = (reads: NoteitReads, enabled = true) =>
  useQuery({ ...listPeople(reads), enabled });

export function RequestedBy({
  reads,
  requestedBy,
}: {
  reads: NoteitReads;
  requestedBy: ReadonlyArray<PersonId>;
}) {
  const people = usePeople(reads, requestedBy.length > 0);
  const id = useId();
  if (requestedBy.length === 0 || !people.isSuccess) return null;
  return (
    <div className="flex flex-col gap-2">
      <p id={id} className="px-2 text-xs font-medium text-muted-foreground">
        Requested by
      </p>
      <ul aria-labelledby={id} className="flex flex-wrap gap-1 px-2">
        {requestedBy.map((personId) => (
          <li key={personId}>
            <Badge variant="secondary">
              <NameIn people={people.data.people} personId={personId} />
            </Badge>
          </li>
        ))}
      </ul>
    </div>
  );
}
