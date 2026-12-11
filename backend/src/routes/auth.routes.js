import { Router } from 'express';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { loginLimiter } from '../middleware/rateLimit.js';
import { changePasswordSchema, changeUsernameSchema, loginSchema } from '../validators/schemas.js';
import { changePassword, login } from '../services/authService.js';
import { changeOwnUsername } from '../services/usersService.js';

const router = Router();

router.post('/login', loginLimiter, validate(loginSchema), (req, res) => {
  res.json(login(req.validated.body));
});

router.get('/me', authenticate, (req, res) => {
  res.json({ user: req.user });
});

router.post(
  '/change-password',
  authenticate,
  validate(changePasswordSchema),
  (req, res) => {
    res.json(changePassword(req.user.id, req.validated.body));
  }
);

router.post(
  '/change-username',
  authenticate,
  validate(changeUsernameSchema),
  (req, res) => {
    res.json(changeOwnUsername(req.user.id, req.validated.body.username));
  }
);

export default router;
