import rateLimit from 'express-rate-limit';
import { config } from '../config.js';

export const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  skip: () => config.isTest,
  message: {
    error: {
      message: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    },
  },
});
