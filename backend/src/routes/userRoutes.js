const express = require('express');
const router = express.Router();
const UserController = require('../controllers/userController');
const validate = require('../middlewares/validate');
const schemas = require('../middlewares/validationSchemas');

// List all users
router.get('/', UserController.listUsers);

// Get user balance + summary
router.get(
  '/:id/balance',
  validate(schemas.userIdParam, 'params'),
  UserController.getBalance
);

// Get user ledger (transaction history)
router.get(
  '/:id/ledger',
  validate(schemas.userIdParam, 'params'),
  validate(schemas.ledgerQuery, 'query'),
  UserController.getLedger
);

module.exports = router;
