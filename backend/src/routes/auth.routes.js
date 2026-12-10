const express = require('express');
const router  = express.Router();
const passport = require('passport');
const { authenticate } = require('../middleware/authenticate');
const { invalidateAllCache } = require('../middleware/cache.middleware');
const {
  signup, login, verifyPin, upgradeToProfessor, refresh, logout, me, superadminSwitchRole, clerkSync,
} = require('../controllers/auth.controller');
const { signupValidator, loginValidator, pinValidator, forgotPasswordValidator, resetPasswordValidator } = require('../validators/auth.validator');
const { createPasswordResetHandlers } = require('../controllers/password-reset.controller');
const { sql } = require('../db/client');
const mail = require('../services/password-reset-mail');
const { signAccessToken, signRefreshToken, buildPayload } = require('../auth/jwt.utils');
const { loginLimiter, signupLimiter, oauthLimiter, forgotPasswordLimiter, resetPasswordLimiter } = require('../middleware/rateLimiter');

const { requestPasswordReset, resetPassword } = createPasswordResetHandlers({
  sql,
  mail,
  clientUrl: process.env.CLIENT_URL,
  production: process.env.NODE_ENV === 'production',
});

// ── Traditional auth ───────────────────────────────────────────────────────
router.post('/signup',     signupLimiter, signupValidator, invalidateAllCache(), signup);
router.post('/login',      loginLimiter, loginValidator,  login);
router.post('/forgot-password', forgotPasswordLimiter, forgotPasswordValidator, requestPasswordReset);
router.post('/reset-password', resetPasswordLimiter, resetPasswordValidator, resetPassword);
router.post('/verify-pin', pinValidator,    verifyPin);
router.post('/upgrade-professor', authenticate, pinValidator, invalidateAllCache(), upgradeToProfessor);
router.post('/superadmin/switch-role', authenticate, invalidateAllCache(), superadminSwitchRole);
router.post('/refresh',    refresh);
router.post('/logout',     logout);
router.post('/clerk-sync', clerkSync);
router.get('/me',          authenticate, me);

// ── Google OAuth ───────────────────────────────────────────────────────────
router.get('/google',
  oauthLimiter,
  passport.authenticate('google', { scope: ['profile', 'email'], session: false })
);

router.get('/google/callback',
  oauthLimiter,
  passport.authenticate('google', { session: false, failureRedirect: '/login' }),
  oauthCallback
);

// ── GitHub OAuth ───────────────────────────────────────────────────────────
router.get('/github',
  oauthLimiter,
  passport.authenticate('github', { scope: ['user:email'], session: false })
);

router.get('/github/callback',
  oauthLimiter,
  passport.authenticate('github', { session: false, failureRedirect: '/login' }),
  oauthCallback
);

// ── Shared OAuth success handler ───────────────────────────────────────────
function oauthCallback(req, res) {
  const user         = req.user;
  if (user?.id) {
    sql`update users set last_active_at = now() where id = ${user.id}`.catch(() => {});
  }
  const payload      = buildPayload(user);
  const accessToken  = signAccessToken(payload, user.password_version);
  const refreshToken = signRefreshToken(payload, user.password_version);

  const clientUrl = process.env.CLIENT_URL || '';
  const isSecure = process.env.NODE_ENV === 'production' || clientUrl.startsWith('https://');
  const cookieDomain = process.env.COOKIE_DOMAIN || undefined;
  const sameSiteEnv = process.env.COOKIE_SAMESITE;
  const sameSite = sameSiteEnv ? sameSiteEnv.toLowerCase() : (isSecure ? 'none' : 'lax');

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure:   isSecure,
    sameSite,
    domain:   cookieDomain,
    maxAge:   7 * 24 * 60 * 60 * 1000,
  });

  // Redirect back to client with access token in query (client stores in memory)
  const redirectBase = clientUrl || 'http://localhost:5173';
  res.redirect(`${redirectBase}/auth/callback?token=${accessToken}&role=${user.role}`);
}

module.exports = router;
