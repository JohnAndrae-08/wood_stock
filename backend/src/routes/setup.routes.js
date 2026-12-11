import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { setupOwnerSchema } from '../validators/schemas.js';
import { createInitialOwner, getSetupStatus } from '../services/authService.js';

const router = Router();

router.get('/status', (_req, res) => {
  res.json(getSetupStatus());
});

router.post('/owner', validate(setupOwnerSchema), (req, res) => {
  const result = createInitialOwner(req.validated.body);
  res.status(201).json(result);
});

export default router;
