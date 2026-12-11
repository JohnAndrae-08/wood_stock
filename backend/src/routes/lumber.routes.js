import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  lumberCreateSchema,
  lumberListQuery,
  lumberUpdateSchema,
} from '../validators/schemas.js';
import {
  createLumberType,
  getLumberType,
  listLumberTypes,
  updateLumberType,
} from '../services/lumberService.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('lumber.view'), validate(lumberListQuery, 'query'), (req, res) => {
  res.json({ lumberTypes: listLumberTypes(req.validated.query) });
});

router.get('/:id', requirePermission('lumber.view'), (req, res) => {
  res.json({ lumberType: getLumberType(Number(req.params.id)) });
});

router.post('/', requirePermission('lumber.manage'), validate(lumberCreateSchema), (req, res) => {
  res.status(201).json({ lumberType: createLumberType(req.validated.body) });
});

router.patch(
  '/:id',
  requirePermission('lumber.manage'),
  validate(lumberUpdateSchema),
  (req, res) => {
    res.json({ lumberType: updateLumberType(Number(req.params.id), req.validated.body) });
  }
);

export default router;
