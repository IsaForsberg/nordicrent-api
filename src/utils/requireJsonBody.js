'use strict';

const ApiError = require('./ApiError');

function requireJsonBody(req) {
    if(!req.is('application/json')) {
        throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Use Content-Type: application/json');
    }
}

module.exports = requireJsonBody;