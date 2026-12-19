import * as Domain from "@alchemy.run/domain";
import { PersonId } from "./person.id.ts";

export class NoSuchPerson extends Domain.Rejection(
  "NoSuchPerson",
  { personId: PersonId },
  {
    description:
      "This personId isn't in your people directory. Find the person with FindPeople, or add them with CreatePerson first.",
  },
) {}
