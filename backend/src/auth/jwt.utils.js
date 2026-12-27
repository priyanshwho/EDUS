const jwt = require('jsonwebtoken');

const ACCESS_SECRET  = process.env.JWT_SECRET;
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET;

/**
 * Sign a short-lived access token (15 min).
 * For professors: requires a separate PIN step before this is issued.
 */
function signAccessToken(payload, passwordVersion = 0) {
  return jwt.sign({ ...payload, password_version: passwordVersion }, ACCESS_SECRET, { expiresIn: '15m' });
}

/**
 * Sign a long-lived refresh token (7 days).
 */
function signRefreshToken(payload, passwordVersion = 0) {
  return jwt.sign({ ...payload, password_version: passwordVersion }, REFRESH_SECRET, { expiresIn: '7d' });
}

function verifyAccessToken(token) {
  return jwt.verify(token, ACCESS_SECRET);
}

function verifyRefreshToken(token) {
  return jwt.verify(token, REFRESH_SECRET);
}

function hasCurrentPasswordVersion(user, token) {
  return (user.password_version ?? 0) === (token.password_version ?? 0);
}

/**
 * Build the standard token payload from a user row.
 */
function buildPayload(user) {
  return {
    id:       user.id,
    email:    user.email,
    username: user.username,
    role:     user.role,
  };
}

module.exports = {
  signAccessToken,
  signRefreshToken,
  verifyAccessToken,
  verifyRefreshToken,
  hasCurrentPasswordVersion,
  buildPayload,
};
