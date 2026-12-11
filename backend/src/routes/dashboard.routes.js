import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { getDashboard } from '../services/dashboardService.js';

const router = Router();

router.get('/', authenticate, requirePermission('dashboard.view'), (_req, res) => {
  res.json(getDashboard());
});

export default router;
