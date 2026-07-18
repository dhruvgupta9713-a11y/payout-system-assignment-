const express = require('express');
const router = express.Router();
const PayoutController = require('../controllers/payoutController');
const validate = require('../middlewares/validate');
const schemas = require('../middlewares/validationSchemas');

// Manual trigger for advance payout job
router.post('/advance/run', PayoutController.runAdvancePayout);

// Reconcile a sale (approve/reject)
router.post(
  '/sales/:id/reconcile',
  validate(schemas.paramId, 'params'),
  validate(schemas.reconcileSale),
  PayoutController.reconcile
);

module.exports = router;
