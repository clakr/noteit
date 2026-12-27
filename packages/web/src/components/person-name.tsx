import type { Person } from "@noteit/domain/people/person";
import type { PersonId } from "@noteit/domain/people/person.id";
import { useQuery } from "@tanstack/react-query";
import { Fragment } from "react";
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

export function PersonName({ reads, personId }: { reads: NoteitReads; personId: PersonId }) {
  const people = useQuery(listPeople(reads));
  if (!people.isSuccess) return null;
  return <NameIn people={people.data.people} personId={personId} />;
}

export function RequestedBy({
  reads,
  requestedBy,
}: {
  reads: NoteitReads;
  requestedBy: ReadonlyArray<PersonId>;
}) {
  const people = useQuery({ ...listPeople(reads), enabled: requestedBy.length > 0 });
  if (requestedBy.length === 0 || !people.isSuccess) return null;
  return (
    <p className="text-xs text-muted-foreground">
      Requested by{" "}
      {requestedBy.map((personId, index) => (
        <Fragment key={personId}>
          {index > 0 && ", "}
          <NameIn people={people.data.people} personId={personId} />
        </Fragment>
      ))}
    </p>
  );
}
