import { unprocessable } from '../lib/httpError.js';

export function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const payload =
      source === 'query' ? req.query : source === 'params' ? req.params : req.body;
    const result = schema.safeParse(payload);

    if (!result.success) {
      const details = result.error.issues.map((issue) => ({
        field: issue.path.join('.') || source,
        message: issue.message,
      }));
      return next(unprocessable('Please correct the highlighted fields.', details));
    }

    req.validated = req.validated || {};
    req.validated[source] = result.data;
    return next();
  };
}
