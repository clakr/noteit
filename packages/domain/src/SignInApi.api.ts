import * as Domain from "@alchemy.run/domain";
import { Noteit } from "./Noteit.model.ts";

/** For the server's sign-in flow only: never served over MCP, the CLI or HTTP. */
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
