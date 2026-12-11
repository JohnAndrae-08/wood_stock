import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { settingsUpdateSchema } from '../validators/schemas.js';
import { getSettings, updateSettings } from '../services/settingsService.js';

const router = Router();

router.get('/', authenticate, (_req, res) => {
  res.json({ settings: getSettings() });
});

router.patch(
  '/',
  authenticate,
  requirePermission('settings.manage'),
  validate(settingsUpdateSchema),
  (req, res) => {
    res.json({ settings: updateSettings(req.validated.body) });
  }
);

export default router;
