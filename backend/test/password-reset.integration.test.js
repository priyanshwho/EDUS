const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { setTimeout: sleep } = require('node:timers/promises');
const test = require('node:test');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { database } = require('./helpers/pglite');
const { migratePasswordReset } = require('../scripts/migrate-password-reset');
const { createPasswordResetHandlers } = require('../src/controllers/password-reset.controller');
const { forgotPasswordValidator, resetPasswordValidator } = require('../src/validators/auth.validator');

async function call(handler, validators, body) {
  const req = { body };
  const res = {
    statusCode: 200,
    set() {},
    status(code) { this.statusCode = code; return this; },
    json(payload) { this.payload = payload; return this; },
  };
  for (const validator of validators) await validator.run(req);
  await handler(req, res, error => { throw error; });
  return { status: res.statusCode, body: res.payload };
}

async function waitFor(predicate) {
  for (let i = 0; i < 100; i++) {
    const result = await predicate();
    if (result) return result;
    await sleep(20);
  }
  assert.fail('Expected work to finish after the response');
}

test('password recovery sends a one-time link and revokes earlier refresh credentials', async t => {
  const { db, sql, close } = await database();
  t.after(close);
  await db.exec('ALTER TABLE users ADD COLUMN email text UNIQUE, ADD COLUMN password_hash text');
  await migratePasswordReset(sql);
  await migratePasswordReset(sql);
  const originalPassword = await bcrypt.hash('Original123', 4);
  await sql`
    insert into users (id, email, password_hash) values
      (gen_random_uuid(), 'reader@gmail.com', ${originalPassword}),
      (gen_random_uuid(), 'oauth@example.com', null)
  `;
  const user = async email => (await sql`select * from users where email = ${email}`)[0];
  const secrets = { JWT_SECRET: 'isolated-test-access', JWT_REFRESH_SECRET: 'isolated-test-refresh' };
  for (const [name, value] of Object.entries(secrets)) {
    const previous = process.env[name];
    process.env[name] = value;
    t.after(() => { if (previous === undefined) delete process.env[name]; else process.env[name] = previous; });
  }
  const { hasCurrentPasswordVersion, signRefreshToken, verifyRefreshToken } = require('../src/auth/jwt.utils');
  const initial = await user('reader@gmail.com');
  const oldRefreshToken = jwt.sign({ id: initial.id }, secrets.JWT_REFRESH_SECRET);
  assert.equal(hasCurrentPasswordVersion(initial, verifyRefreshToken(oldRefreshToken)), true);

  const sent = [];
  const notices = [];
  let mailConfigured = true;
  let deliveryFails = false;
  let attempts = 0;
  const handlers = createPasswordResetHandlers({
    sql,
    clientUrl: 'https://edusphere.example',
    production: true,
    mail: {
      isPasswordResetMailConfigured: () => mailConfigured,
      async sendPasswordResetLink(email, url) {
        attempts++;
        if (deliveryFails) throw Object.assign(new Error('SMTP failed'), { code: 'ETEST' });
        sent.push({ email, url });
      },
      async sendPasswordChangedNotice(email) { notices.push(email); },
    },
  });
  const request = email => call(handlers.requestPasswordReset, forgotPasswordValidator, { email });
  const reset = (token, password) => call(handlers.resetPassword, resetPasswordValidator, { token, password });

  mailConfigured = false;
  assert.equal((await request('reader@gmail.com')).status, 503);
  mailConfigured = true;
  const accepted = await request('Reader@gmail.com');
  assert.deepEqual(await request('Reader+course@gmail.com'), accepted);
  assert.equal(accepted.status, 202);
  assert.deepEqual(await request('nonexistent@example.com'), accepted);
  assert.deepEqual(await request('oauth@example.com'), accepted);
  assert.deepEqual(await request('reader@gmail.com'), accepted);
  await waitFor(() => sent.length);
  assert.equal(attempts, 1);
  assert.equal((await user('oauth@example.com')).password_reset_token_hash, null);

  const url = new URL(sent[0].url);
  assert.equal(sent[0].email, 'reader@gmail.com');
  assert.equal(url.origin + url.pathname, 'https://edusphere.example/auth/reset-password');
  assert.equal(url.search, '');
  const token = new URLSearchParams(url.hash.slice(1)).get('token');
  assert.match(token, /^[a-f0-9]{64}$/);
  assert.equal((await user('reader@gmail.com')).password_reset_token_hash,
    createHash('sha256').update(token).digest('hex'));
  assert.equal((await reset(token, 'weak')).status, 422);
  assert.equal((await reset(token, 'Valid123' + '🔥'.repeat(17))).status, 422);
  assert.equal((await reset('0'.repeat(64), 'Replacement123')).status, 400);

  await sql`update users set password_reset_expires_at = now() - interval '1 second' where id = ${initial.id}`;
  assert.equal((await reset(token, 'Replacement123')).status, 400);
  deliveryFails = true;
  assert.deepEqual(await request('reader@gmail.com'), accepted);
  await waitFor(async () => attempts === 2 && !(await user('reader@gmail.com')).password_reset_token_hash);
  deliveryFails = false;
  assert.deepEqual(await request('reader@gmail.com'), accepted);
  await waitFor(() => sent.length === 2);
  const newToken = new URLSearchParams(new URL(sent[1].url).hash.slice(1)).get('token');
  assert.equal((await reset(token, 'Replacement123')).status, 400);

  const results = await Promise.all([reset(newToken, 'Replacement123'), reset(newToken, 'Replacement123')]);
  assert.deepEqual(results.map(result => result.status).sort(), [200, 400]);
  assert.deepEqual(notices, ['reader@gmail.com']);
  const updated = await user('reader@gmail.com');
  assert.equal(updated.password_reset_token_hash, null);
  assert.equal(updated.password_reset_expires_at, null);
  assert.equal(updated.password_version, 1);
  assert.equal(await bcrypt.compare('Replacement123', updated.password_hash), true);
  assert.equal(await bcrypt.compare('Original123', updated.password_hash), false);
  assert.equal(hasCurrentPasswordVersion(updated, verifyRefreshToken(oldRefreshToken)), false);
  const newRefreshToken = signRefreshToken({ id: updated.id }, updated.password_version);
  assert.equal(hasCurrentPasswordVersion(updated, verifyRefreshToken(newRefreshToken)), true);
});
