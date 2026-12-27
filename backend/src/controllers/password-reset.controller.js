const { createHash, randomBytes } = require('node:crypto');
const bcrypt = require('bcryptjs');
const { checkValidation } = require('../utils/response');

const REQUEST_ACCEPTED = 'If an account uses that email and a password, you’ll receive a reset link.';
const INVALID_LINK = 'This password reset link is invalid or has expired. Request a new link to try again.';

function hashToken(token) {
  return createHash('sha256').update(token).digest('hex');
}

function createPasswordResetHandlers({ sql, mail, clientUrl, production = false }) {
  async function issueResetEmail(email, resetUrl) {
    const token = randomBytes(32).toString('hex');
    const hash = hashToken(token);
    const [user] = await sql`
      update users
      set password_reset_token_hash = ${hash},
          password_reset_expires_at = now() + interval '30 minutes'
      where email = ${email}
        and password_hash is not null
        and (password_reset_expires_at is null or password_reset_expires_at <= now() + interval '28 minutes')
      returning email
    `;
    if (!user) return;

    resetUrl.hash = new URLSearchParams({ token }).toString();
    try {
      await mail.sendPasswordResetLink(user.email, resetUrl.href);
    } catch (error) {
      await sql`
        update users
        set password_reset_token_hash = null, password_reset_expires_at = null
        where password_reset_token_hash = ${hash}
      `;
      throw error;
    }
  }

  function requestPasswordReset(req, res) {
    res.set('Cache-Control', 'no-store');
    if (checkValidation(req, res)) return;

    let resetUrl;
    try {
      resetUrl = new URL('/auth/reset-password', clientUrl);
    } catch {
      return res.status(503).json({ error: 'Password reset is temporarily unavailable.' });
    }
    if (!mail.isPasswordResetMailConfigured() || (production && resetUrl.protocol !== 'https:')) {
      return res.status(503).json({ error: 'Password reset is temporarily unavailable.' });
    }

    res.status(202).json({ message: REQUEST_ACCEPTED });
    // Do account lookup and delivery after responding, regardless of whether the account exists.
    issueResetEmail(req.body.email, resetUrl).catch(error => {
      console.error('[Password reset] Could not send reset link:', error.code || 'unexpected error');
    });
  }

  async function resetPassword(req, res, next) {
    res.set('Cache-Control', 'no-store');
    if (checkValidation(req, res)) return;

    try {
      const hash = hashToken(req.body.token);
      const [candidate] = await sql`
        select id from users
        where password_reset_token_hash = ${hash} and password_reset_expires_at > now()
      `;
      if (!candidate) {
        const [pending] = await sql`select digest from signup_tokens where digest=${hash} and expires>now()`;
        if (!pending) return res.status(400).json({error:INVALID_LINK});
        const password = await bcrypt.hash(req.body.password,12);
        const [created] = await sql`with proof as (
          delete from signup_tokens where digest=${hash} and expires>now() returning email,username
        ) insert into users(email,username,password_hash,role,email_verified_at)
          select email,username,${password},'student',now() from proof
          on conflict do nothing returning id`;
        if (!created) return res.status(409).json({error:'Link used or username taken. Sign in or restart signup.'});
        return res.json({message:'Email verified. Sign in with your new password.'});
      }

      const passwordHash = await bcrypt.hash(req.body.password, 12);
      const [updated] = await sql`
        update users
        set password_hash = ${passwordHash},
            password_version = password_version + 1,
            password_reset_token_hash = null,
            password_reset_expires_at = null
        where id = ${candidate.id}
          and password_reset_token_hash = ${hash}
          and password_reset_expires_at > now()
        returning email
      `;
      if (!updated) return res.status(400).json({ error: INVALID_LINK });

      res.json({ message: 'Password updated. Sign in with your new password.' });
      if (mail.isPasswordResetMailConfigured()) {
        mail.sendPasswordChangedNotice(updated.email).catch(error => {
          console.error('[Password reset] Could not send password change notice:', error.code || 'unexpected error');
        });
      }
    } catch (error) {
      next(error);
    }
  }

  return { requestPasswordReset, resetPassword };
}

module.exports = { createPasswordResetHandlers };
