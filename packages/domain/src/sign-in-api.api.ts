import * as Domain from "@alchemy.run/domain";
import { Noteit } from "./noteit.model.ts";

export class SignInApi extends Domain.Api(
  "SignInApi",
  {
    model: Noteit,
    commands: ["SignIn"],
    views: [],
    streams: [],
    queries: [],
  },
  { description: "Link a login identity to its user." },
) {}
