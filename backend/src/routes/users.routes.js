import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  resetPasswordSchema,
  userCreateSchema,
  userUpdateSchema,
} from '../validators/schemas.js';
import {
  createUser,
  listUsers,
  resetUserPassword,
  updateUser,
} from '../services/usersService.js';

const router = Router();

router.use(authenticate, requirePermission('users.manage'));

router.get('/', (_req, res) => {
  res.json({ users: listUsers() });
});

router.post('/', validate(userCreateSchema), (req, res) => {
  res.status(201).json({ user: createUser(req.validated.body) });
});

router.patch('/:id', validate(userUpdateSchema), (req, res) => {
  res.json({ user: updateUser(Number(req.params.id), req.user.id, req.validated.body) });
});

router.post('/:id/reset-password', validate(resetPasswordSchema), (req, res) => {
  res.json(resetUserPassword(Number(req.params.id), req.validated.body.password));
});

export default router;
