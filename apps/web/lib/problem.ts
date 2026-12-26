/** Everything that can go wrong with a request, as the browser sees it. */
export const PROBLEMS = {
  invalid: 400, signed_out: 401, forbidden: 403, wrong_passcode: 403, not_found: 404, already_used: 409, closed: 409, too_large: 413, no_speech: 422, limit: 429, locked: 429, all_used: 429, unavailable: 502,
} as const;
export type Problem = keyof typeof PROBLEMS;

export const isProblem = (value: unknown): value is Problem => typeof value === "string" && Object.hasOwn(PROBLEMS, value);

export class ApiProblem extends Error {
  readonly code: Problem;
  constructor(code: Problem) {
    super(code);
    this.name = "ApiProblem";
    this.code = code;
  }
}
