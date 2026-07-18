const Joi = require('joi');

const objectId = Joi.string().regex(/^[0-9a-fA-F]{24}$/, 'ObjectId');

const schemas = {
  createSale: Joi.object({
    userId: objectId.required(),
    brand: Joi.string().trim().min(1).max(200).required(),
    earnings: Joi.number().integer().positive().required().messages({
      'number.integer': 'Earnings must be in paise (integer)',
      'number.positive': 'Earnings must be positive',
    }),
  }),

  listSales: Joi.object({
    userId: objectId.optional(),
    status: Joi.string().valid('pending', 'approved', 'rejected').optional(),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(20),
  }),

  reconcileSale: Joi.object({
    status: Joi.string().valid('approved', 'rejected').required(),
  }),

  createWithdrawal: Joi.object({
    userId: objectId.required(),
    amount: Joi.number().integer().positive().required().messages({
      'number.integer': 'Amount must be in paise (integer)',
      'number.positive': 'Amount must be positive',
    }),
  }),

  payoutWebhook: Joi.object({
    withdrawalId: objectId.required(),
    status: Joi.string()
      .valid('completed', 'failed', 'cancelled', 'rejected')
      .required(),
  }),

  paramId: Joi.object({
    id: objectId.required(),
  }),

  userIdParam: Joi.object({
    id: objectId.required(),
  }),

  ledgerQuery: Joi.object({
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(100).default(50),
    type: Joi.string()
      .valid('advance', 'final_adjustment', 'withdrawal', 'recovery')
      .optional(),
  }),
};

module.exports = schemas;
