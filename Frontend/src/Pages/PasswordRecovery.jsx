import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { authService } from '../services/auth.service';
import { ParticleHero } from '../components/ui/particle-hero';

const fieldClass = 'w-full rounded-xl border border-n-6 bg-n-8 px-3.5 py-3 text-sm text-n-1 focus:border-color-1 focus:outline-none focus:ring-1 focus:ring-color-1 disabled:opacity-60';
const linkClass = 'text-sm font-medium text-color-1 hover:underline';

export default function PasswordRecovery({ reset = false }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState(location.state?.email || '');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [pending, setPending] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [expired, setExpired] = useState(false);

  const token = new URLSearchParams(location.hash.slice(1)).get('token') || '';
  const invalidLink = reset && (expired || !/^[a-f0-9]{64}$/.test(token));
  const loginState = location.state?.from ? { from: location.state.from } : undefined;

  async function handleSubmit(event) {
    event.preventDefault();
    if (pending) return;
    setError('');

    if (reset && password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    if (reset && new TextEncoder().encode(password).length > 72) {
      setError('That password is too long. Choose a shorter one.');
      return;
    }

    setPending(true);
    try {
      if (!reset) {
        const response = await authService.requestPasswordReset({ email: email.trim() });
        setMessage(response.message);
        return;
      }
      await authService.resetPassword({ token, password });
      navigate('/login', { replace: true, state: { passwordReset: true } });
    } catch (err) {
      if (reset && err.status === 400) {
        setExpired(true);
      } else {
        setError(err.message || 'Something went wrong. Try again.');
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <ParticleHero>
      <section aria-labelledby="password-recovery-title" className="mx-auto w-full max-w-md px-4">
        <div className="rounded-3xl border border-color-1/20 bg-n-8/90 p-6 shadow-2xl backdrop-blur sm:p-9">
          <h1 id="password-recovery-title" className="mb-2 text-2xl font-bold text-n-1">
            {reset ? 'Set a new password' : message ? 'Check your email' : 'Forgot your password?'}
          </h1>

          {error && <p role="alert" className="mb-4 rounded-lg border border-red-500/25 bg-red-500/10 p-3 text-sm text-red-300">{error}</p>}

          {invalidLink ? (
            <div className="space-y-3">
              <p role="alert" className="text-sm text-n-3">This password reset link is invalid or has expired.</p>
              <Link to="/auth/forgot-password" replace className={linkClass}>Request a new reset link</Link>
            </div>
          ) : message ? (
            <p role="status" className="text-sm text-n-3">{message}</p>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {reset ? (
                <>
                  <label className="block text-sm font-medium text-n-2">
                    New password
                    <input
                      className={`${fieldClass} mt-1.5`}
                      type="password"
                      autoComplete="new-password"
                      aria-describedby="password-recovery-hint"
                      minLength={8}
                      value={password}
                      onChange={event => setPassword(event.target.value)}
                      disabled={pending}
                      required
                    />
                  </label>
                  <p id="password-recovery-hint" className="text-xs text-n-3">Use at least 8 characters, including an uppercase letter and a number.</p>
                  <label className="block text-sm font-medium text-n-2">
                    Confirm new password
                    <input
                      className={`${fieldClass} mt-1.5`}
                      type="password"
                      autoComplete="new-password"
                      value={confirmation}
                      onChange={event => setConfirmation(event.target.value)}
                      disabled={pending}
                      required
                    />
                  </label>
                </>
              ) : (
                <label className="block text-sm font-medium text-n-2">
                  Email address
                  <input
                    className={`${fieldClass} mt-1.5`}
                    type="email"
                    autoComplete="email"
                    maxLength={254}
                    value={email}
                    onChange={event => setEmail(event.target.value)}
                    disabled={pending}
                    required
                  />
                </label>
              )}
              <button type="submit" disabled={pending} className="w-full rounded-xl bg-color-1 px-4 py-3 text-sm font-semibold text-n-8 hover:brightness-110 disabled:opacity-60">
                {reset ? (pending ? 'Updating…' : 'Update password') : (pending ? 'Sending…' : 'Send reset link')}
              </button>
            </form>
          )}

          <Link to="/login" replace state={loginState} className={`${linkClass} mt-5 inline-block`}>Back to sign in</Link>
        </div>
      </section>
    </ParticleHero>
  );
}
