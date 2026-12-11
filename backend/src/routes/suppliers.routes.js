import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import {
  supplierCreateSchema,
  supplierListQuery,
  supplierUpdateSchema,
} from '../validators/schemas.js';
import {
  createSupplier,
  getSupplier,
  listSuppliers,
  updateSupplier,
} from '../services/suppliersService.js';

const router = Router();

router.use(authenticate);

router.get('/', requirePermission('suppliers.view'), validate(supplierListQuery, 'query'), (req, res) => {
  res.json({ suppliers: listSuppliers(req.validated.query) });
});

router.get('/:id', requirePermission('suppliers.view'), (req, res) => {
  res.json({ supplier: getSupplier(Number(req.params.id)) });
});

router.post('/', requirePermission('suppliers.manage'), validate(supplierCreateSchema), (req, res) => {
  res.status(201).json({ supplier: createSupplier(req.validated.body) });
});

router.patch(
  '/:id',
  requirePermission('suppliers.manage'),
  validate(supplierUpdateSchema),
  (req, res) => {
    res.json({ supplier: updateSupplier(Number(req.params.id), req.validated.body) });
  }
);

export default router;
