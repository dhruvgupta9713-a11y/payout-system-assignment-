const express = require('express');
const router = express.Router();

const saleRoutes = require('./saleRoutes');
const payoutRoutes = require('./payoutRoutes');
const userRoutes = require('./userRoutes');
const withdrawalRoutes = require('./withdrawalRoutes');
const webhookRoutes = require('./webhookRoutes');

// Health check
router.get('/health', (_req, res) => {
  res.json({
    success: true,
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Mount sub-routers under /api/v1
router.use('/sales', saleRoutes);
router.use('/payouts', payoutRoutes);

// Reconcile endpoint: POST /api/v1/sales/:id/reconcile
// This is mounted on payoutRoutes as /sales/:id/reconcile
// So the full path is /api/v1/payouts/sales/:id/reconcile
// Let's also add it directly on sales for RESTful convenience:
router.post(
  '/sales/:id/reconcile',
  require('../middlewares/validate')(
    require('../middlewares/validationSchemas').paramId,
    'params'
  ),
  require('../middlewares/validate')(
    require('../middlewares/validationSchemas').reconcileSale
  ),
  require('../controllers/payoutController').reconcile
);

router.use('/users', userRoutes);
router.use('/withdrawals', withdrawalRoutes);
router.use('/webhooks', webhookRoutes);

module.exports = router;
