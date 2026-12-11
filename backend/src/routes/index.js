import { Router } from 'express';
import setupRoutes from './setup.routes.js';
import authRoutes from './auth.routes.js';
import userRoutes from './users.routes.js';
import supplierRoutes from './suppliers.routes.js';
import lumberRoutes from './lumber.routes.js';
import unitRoutes from './units.routes.js';
import orderRoutes from './orders.routes.js';
import deliveryRoutes from './deliveries.routes.js';
import reportRoutes from './reports.routes.js';
import dashboardRoutes from './dashboard.routes.js';
import settingsRoutes from './settings.routes.js';

const router = Router();

router.use('/setup', setupRoutes);
router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/suppliers', supplierRoutes);
router.use('/lumber-types', lumberRoutes);
router.use('/units', unitRoutes);
router.use('/orders', orderRoutes);
router.use('/deliveries', deliveryRoutes);
router.use('/reports', reportRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/settings', settingsRoutes);

export default router;
