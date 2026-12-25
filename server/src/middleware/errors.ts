/** Only explicit operational errors may expose their message to API clients. */
export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); this.name = 'HttpError'; }
}
export class InputError extends HttpError {
  constructor(message: string) { super(400, message); this.name = 'InputError'; }
}
