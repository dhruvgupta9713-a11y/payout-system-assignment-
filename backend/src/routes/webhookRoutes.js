const express = require('express');
const router = express.Router();
const WebhookController = require('../controllers/webhookController');
const validate = require('../middlewares/validate');
const schemas = require('../middlewares/validationSchemas');

router.post(
  '/payout-status',
  validate(schemas.payoutWebhook),
  WebhookController.payoutStatus
);

module.exports = router;
