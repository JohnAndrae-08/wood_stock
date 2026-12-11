import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  deliveryCreateSchema,
  deliveryListQuery,
  voidDeliverySchema,
} from '../validators/schemas.js';
import {
  createDelivery,
  getDeliveryDetail,
  listDeliveries,
  voidDelivery,
} from '../services/deliveriesService.js';

const router = Router();

router.use(authenticate);

router.get(
  '/',
  requirePermission('deliveries.view'),
  validate(deliveryListQuery, 'query'),
  (req, res) => {
    res.json({ deliveries: listDeliveries(req.validated.query) });
  }
);

router.get('/:id', requirePermission('deliveries.view'), (req, res) => {
  res.json({ delivery: getDeliveryDetail(Number(req.params.id)) });
});

router.post(
  '/',
  requirePermission('deliveries.create'),
  validate(deliveryCreateSchema),
  (req, res) => {
    const result = createDelivery(req.validated.body, req.user.id);
    res.status(result.duplicate ? 200 : 201).json(result);
  }
);

router.post(
  '/:id/void',
  requirePermission('deliveries.void'),
  validate(voidDeliverySchema),
  (req, res) => {
    res.json({
      delivery: voidDelivery(Number(req.params.id), req.user.id, req.validated.body.reason),
    });
  }
);

export default router;
