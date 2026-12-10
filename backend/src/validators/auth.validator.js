const { body } = require('express-validator');

function accountEmail() {
  return body('email')
    .isString().withMessage('Email is required').bail()
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Invalid email address')
    .normalizeEmail();
}

function accountPassword() {
  return body('password')
    .isString().withMessage('Password is required').bail()
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[A-Z]/).withMessage('Password must contain at least one uppercase letter')
    .matches(/[0-9]/).withMessage('Password must contain at least one number');
}

const signupValidator = [
  body('username')
    .trim()
    .notEmpty().withMessage('Username is required')
    .isLength({ min: 3, max: 30 }).withMessage('Username must be 3–30 characters')
    .matches(/^[a-zA-Z0-9_.-]+$/).withMessage('Username can only contain letters, numbers, underscores, dots, and hyphens'),

  accountEmail(),

  accountPassword(),
];

const loginValidator = [
  accountEmail(),

  body('password')
    .notEmpty().withMessage('Password is required'),
];

const pinValidator = [
  body('pin')
    .notEmpty().withMessage('PIN is required')
    .isLength({ min: 4, max: 10 }).withMessage('PIN must be 4–10 characters'),
];

const forgotPasswordValidator = [accountEmail()];

const resetPasswordValidator = [
  body('token').isString().withMessage('Invalid password reset link').bail()
    .matches(/^[a-f0-9]{64}$/).withMessage('Invalid password reset link'),
  accountPassword().bail()
    .custom(password => Buffer.byteLength(password, 'utf8') <= 72)
    .withMessage('Password must be at most 72 bytes'),
];

module.exports = { signupValidator, loginValidator, pinValidator, forgotPasswordValidator, resetPasswordValidator };
