import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { unitCreateSchema, unitListQuery, unitUpdateSchema } from '../validators/schemas.js';
import { createUnit, listUnits, updateUnit } from '../services/unitsService.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(unitListQuery, 'query'), (req, res) => {
  res.json({ units: listUnits(req.validated.query) });
});

router.post('/', requirePermission('settings.manage'), validate(unitCreateSchema), (req, res) => {
  res.status(201).json({ unit: createUnit(req.validated.body) });
});

router.patch(
  '/:id',
  requirePermission('settings.manage'),
  validate(unitUpdateSchema),
  (req, res) => {
    res.json({ unit: updateUnit(Number(req.params.id), req.validated.body) });
  }
);

export default router;
