import * as Domain from "@alchemy.run/domain";
import { HttpStatus } from "../http-status.ts";
import { UserId } from "../user/user.id.ts";

export class NoAccess extends Domain.Rejection(
  "NoAccess",
  { spaceId: UserId, yourUserId: UserId },
  {
    description:
      "You can't use the projects, people or sources in this space. Your own space's spaceId is your userId (from WhoAmI).",
    httpApiStatus: HttpStatus.Forbidden,
  },
) {}
