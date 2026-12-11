import { Router } from 'express';
import { authenticate, requirePermission } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { comparisonQuery, reportQuery, supplierSummaryQuery } from '../validators/schemas.js';
import { sendCsv } from '../lib/csv.js';
import {
  comparisonReport,
  deliveriesReport,
  discrepanciesReport,
  ordersReport,
  pendingReport,
  supplierSummaryReport,
} from '../services/reportsService.js';

const router = Router();

router.use(authenticate, requirePermission('reports.view'));

function respond(req, res, report, slug) {
  if (req.query.format === 'csv') {
    return sendCsv(res, `${slug}-${new Date().toISOString().slice(0, 10)}.csv`, report.columns, report.rows);
  }
  return res.json(report);
}

router.get('/orders', validate(reportQuery, 'query'), (req, res) => {
  respond(req, res, ordersReport(req.validated.query), 'orders');
});

router.get('/deliveries', validate(reportQuery, 'query'), (req, res) => {
  respond(req, res, deliveriesReport(req.validated.query), 'deliveries');
});

router.get('/comparison', validate(comparisonQuery, 'query'), (req, res) => {
  respond(req, res, comparisonReport(req.validated.query), 'ordered-vs-received');
});

router.get('/discrepancies', validate(comparisonQuery, 'query'), (req, res) => {
  respond(req, res, discrepanciesReport(req.validated.query), 'shortage-excess');
});

router.get('/pending', validate(reportQuery, 'query'), (req, res) => {
  respond(req, res, pendingReport(req.validated.query), 'pending-orders');
});

router.get('/supplier-summary', validate(supplierSummaryQuery, 'query'), (req, res) => {
  respond(req, res, supplierSummaryReport(req.validated.query), 'supplier-summary');
});

export default router;
