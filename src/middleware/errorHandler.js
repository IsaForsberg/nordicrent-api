'use strict';

const ApiError = require('../utils/ApiError');

// Errors from express.json(), recognised by err.type.
const BODY_ERRORS = {
  'entity.parse.failed': { status: 400, code: 'INVALID_JSON', message: 'The JSON request body is malformed' },
  'entity.too.large': { status: 413, code: 'BODY_TOO_LARGE', message: 'The request body is too large' },
  'charset.unsupported': { status: 415, code: 'UNSUPPORTED_MEDIA_TYPE', message: 'The charset is not supported, use UTF-8' },
};

function notFound(_req, _res, next) {
  next(new ApiError(404, 'NOT_FOUND', 'Route not found'));
}

function errorHandler(err, _req, res, _next) {
  let status;
  let code;
  let message;

    if (err instanceof ApiError) {
    status = err.status;
    code = err.code;
    message = err.message;
  } else if (BODY_ERRORS[err.type]) {
    ({ status, code, message } = BODY_ERRORS[err.type]);
  } else if (err instanceof URIError) {
    status = 400;
    code = 'INVALID_URL';
    message = 'The URL is malformed';
  } else if (['ER_DUP_ENTRY', 'ER_ROW_IS_REFERENCED_2'].includes(err.code)) {
    status = 409;
    code = 'DB_CONFLICT';
    message = 'Database constraint rejected the change';
  } else if (['ER_CHECK_CONSTRAINT_VIOLATED', 'ER_NO_REFERENCED_ROW_2'].includes(err.code)) {
    status = 400;
    code = 'DB_INVALID_INPUT';
    message = 'Database rejected the data input';
  } else {
    status = 500;
    code = 'INTERNAL_ERROR';
    message = 'Internal server error';
    console.error('NordicRent unexpected error:', err);
  }

  res.status(status).json({ error: { code, message } });
}

module.exports = { notFound, errorHandler };
