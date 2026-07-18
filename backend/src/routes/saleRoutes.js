const express = require('express');
const router = express.Router();
const SaleController = require('../controllers/saleController');
const validate = require('../middlewares/validate');
const schemas = require('../middlewares/validationSchemas');

router.post('/', validate(schemas.createSale), SaleController.create);

router.get('/', validate(schemas.listSales, 'query'), SaleController.list);

module.exports = router;
