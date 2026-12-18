/** The HTTP status codes noteit answers with, shared by the server and the CLI. */
export const HttpStatus = {
  Ok: 200,
  Found: 302,
  BadRequest: 400,
  Forbidden: 403,
  NotFound: 404,
  MethodNotAllowed: 405,
  TooManyRequests: 429,
} as const;
