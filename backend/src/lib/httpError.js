export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}

export const badRequest = (message, details) => new HttpError(400, message, details);
export const unauthorized = (message = 'You must sign in to continue.') =>
  new HttpError(401, message);
export const forbidden = (message = 'You do not have permission to perform this action.') =>
  new HttpError(403, message);
export const notFound = (message = 'The requested record was not found.') =>
  new HttpError(404, message);
export const conflict = (message, details) => new HttpError(409, message, details);
export const unprocessable = (message, details) => new HttpError(422, message, details);
