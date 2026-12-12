import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/events');
    } catch (err) {
      setError(getErrorMessage(err, 'Invalid email or password'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleDemoLogin = async (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
    setSubmitting(true);
    try {
      await login(demoEmail, demoPassword);
      navigate('/events');
    } catch (err) {
      setError(
        getErrorMessage(
          err,
          'Demo login failed. Please ensure `npm run seed` has been executed.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#111114] border border-[#27272A] rounded-lg p-8">
        <div className="mb-8">
          <div className="flex items-center gap-2.5 mb-5">
            <Ticket className="w-5 h-5 text-[#D4AF37]" />
            <span className="font-serif font-semibold tracking-wider text-base uppercase text-[#FAFAFA]">
              BOXOFFICE
            </span>
          </div>
          <h1 className="font-serif text-3xl font-semibold tracking-tight text-[#FAFAFA]">
            Sign in
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1.5">
            Access the season playbill, reservations, and your pass ledger.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {error && (
            <div className="p-3 rounded-md bg-red-950/40 border border-red-900/60 text-red-300 text-sm">
              {error}
            </div>
          )}

          <div>
            <label
              htmlFor="email"
              className="block text-xs font-mono uppercase tracking-wider text-[#A1A1AA] mb-1.5"
            >
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-[#FAFAFA] placeholder-[#52525B] text-sm focus:outline-none focus:border-[#D4AF37] transition-colors"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-xs font-mono uppercase tracking-wider text-[#A1A1AA] mb-1.5"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-[#FAFAFA] placeholder-[#52525B] text-sm focus:outline-none focus:border-[#D4AF37] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-md bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#09090B] font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting ? 'Signing in...' : 'Sign In'}
          </button>

          <div className="pt-4 border-t border-[#27272A]">
            <p className="text-[11px] font-mono uppercase tracking-widest text-center text-[#71717A] mb-3">
              QUICK DEMO ACCESS
            </p>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('admin@example.com', 'Admin@123')}
                className="py-2 px-3 rounded-md border border-[#D4AF37]/40 bg-[#09090B] text-[#D4AF37] hover:bg-[#D4AF37]/10 disabled:opacity-60 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer"
              >
                Login as Admin
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleDemoLogin('user@example.com', 'User@123')}
                className="py-2 px-3 rounded-md border border-[#27272A] bg-[#09090B] text-[#FAFAFA] hover:border-[#3F3F46] hover:bg-[#18181B] disabled:opacity-60 text-xs font-mono uppercase tracking-wider transition-colors cursor-pointer"
              >
                Login as User
              </button>
            </div>
          </div>

          <p className="text-sm text-center text-[#A1A1AA] pt-2">
            New to BoxOffice?{' '}
            <Link to="/register" className="text-[#D4AF37] font-medium hover:underline">
              Create an account
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
