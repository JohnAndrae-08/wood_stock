import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { orderCreateSchema, orderListQuery, orderUpdateSchema } from '../validators/schemas.js';
import {
  createOrder,
  getOrderDetail,
  listOrders,
  updateOrder,
} from '../services/ordersService.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('orders.view'), validate(orderListQuery, 'query'), (req, res) => {
  res.json({ orders: listOrders(req.validated.query) });
});

router.get('/:id', requirePermission('orders.view'), (req, res) => {
  res.json({ order: getOrderDetail(Number(req.params.id)) });
});

router.post('/', requirePermission('orders.manage'), validate(orderCreateSchema), (req, res) => {
  res.status(201).json({ order: createOrder(req.validated.body, req.user.id) });
});

router.patch(
  '/:id',
  requirePermission('orders.manage'),
  validate(orderUpdateSchema),
  (req, res) => {
    res.json({ order: updateOrder(Number(req.params.id), req.validated.body) });
  }
);

export default router;
