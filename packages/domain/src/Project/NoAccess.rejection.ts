import * as Domain from "@alchemy.run/domain";
import { HttpStatus } from "../HttpStatus.ts";
import { UserId } from "../User/User.id.ts";

export class NoAccess extends Domain.Rejection(
  "NoAccess",
  { spaceId: UserId, yourUserId: UserId },
  {
    description:
      "You can't use projects in this space. Your own space's spaceId is your userId (from WhoAmI).",
    httpApiStatus: HttpStatus.Forbidden,
  },
) {}
