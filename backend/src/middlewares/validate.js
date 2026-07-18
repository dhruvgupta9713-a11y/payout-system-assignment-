const AppError = require('../utils/AppError');

/**
 * Creates a middleware that validates req.body, req.query, or req.params
 * against a Joi schema.
 *
 * @param {import('joi').ObjectSchema} schema - Joi schema
 * @param {'body' | 'query' | 'params'} source - Where to read input from
 * @returns {Function} Express middleware
 */
function validate(schema, source = 'body') {
  return (req, _res, next) => {
    const { error, value } = schema.validate(req[source], {
      abortEarly: false,
      stripUnknown: true,
    });

    if (error) {
      const messages = error.details.map((d) => d.message).join('; ');
      return next(new AppError(`Validation error: ${messages}`, 400));
    }

    // Replace with validated + sanitized values
    req[source] = value;
    next();
  };
}

module.exports = validate;
