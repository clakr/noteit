import type { PersonId } from "@noteit/domain/people/person.id";
import { useQuery } from "@tanstack/react-query";
import type { NoteitReads } from "@/noteit-reads.ts";
import { listPeople } from "@/queries.ts";

export function PersonName({ reads, personId }: { reads: NoteitReads; personId: PersonId }) {
  const people = useQuery(listPeople(reads));
  if (!people.isSuccess) return null;
  const person = people.data.people.find((candidate) => candidate.personId === personId);
  return person === undefined ? (
    <span className="text-muted-foreground">Unknown person</span>
  ) : (
    <span>{person.name}</span>
  );
}
