import { HttpError } from '../lib/httpError.js';
import { config } from '../config.js';

export function apiNotFound(req, res) {
  res.status(404).json({
    error: { message: `The API route ${req.method} ${req.originalUrl} does not exist.` },
  });
}

export function errorHandler(error, req, res, _next) {
  if (error instanceof HttpError) {
    return res.status(error.status).json({
      error: {
        message: error.message,
        ...(error.details ? { details: error.details } : {}),
      },
    });
  }

  if (error?.code === 'SQLITE_CONSTRAINT_UNIQUE') {
    return res.status(409).json({
      error: { message: 'A record with the same unique value already exists.' },
    });
  }

  if (error?.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(400).json({
      error: { message: 'A referenced record does not exist or cannot be changed.' },
    });
  }

  if (error?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { message: 'The request body is not valid JSON.' } });
  }

  if (!config.isTest) {
    console.error(`[api] ${req.method} ${req.originalUrl} failed:`, error);
  }

  return res.status(500).json({
    error: {
      message: 'Something went wrong on the server. Please try again.',
      ...(config.isProduction || config.isTest ? {} : { debug: error?.message }),
    },
  });
}
