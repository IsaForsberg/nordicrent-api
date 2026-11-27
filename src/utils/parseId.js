'use strict';

const ApiError = require('./ApiError');

function parseId(raw) {
    const text = String(raw);
    const id = Number(text);
    if (!/^[1-9]\d*$/.test(text) || !Number.isSafeInteger(id) || id > 2147483647) {
        throw new ApiError(400, 'INVALID_ID', 'The id must be a positive integer within the MySQL id range');
    }
    return id;
}

module.exports = parseId;