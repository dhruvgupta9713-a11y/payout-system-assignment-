const express = require('express');
const router = express.Router();
const WithdrawalController = require('../controllers/withdrawalController');
const validate = require('../middlewares/validate');
const schemas = require('../middlewares/validationSchemas');

router.post('/', validate(schemas.createWithdrawal), WithdrawalController.create);

module.exports = router;
