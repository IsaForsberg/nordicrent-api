'use strict';

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve().then(() => handler(req, res)).catch(next);
}

module.exports = asyncRoute;