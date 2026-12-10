import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Ticket } from 'lucide-react';
import { getErrorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';

export function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await register(name.trim(), email.trim(), password);
      navigate('/events');
    } catch (err) {
      setError(getErrorMessage(err, 'Registration failed'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5F0] flex items-center justify-center px-4 py-12">
      <div className="w-full max-w-md bg-[#FFFFFF] border border-[#E2DDD5]">
        <div className="p-6 sm:p-8 border-b border-dashed border-[#E2DDD5]">
          <div className="flex items-center gap-2.5 mb-3">
            <span className="inline-flex items-center justify-center w-8 h-8 bg-[#141413] text-[#F7F5F0]">
              <Ticket className="w-4 h-4" />
            </span>
            <span className="font-bold tracking-tight text-lg uppercase text-[#141413]">
              BoxOffice
            </span>
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#141413]">Create account</h1>
          <p className="text-sm text-[#57534E] mt-1">
            Register to browse events and reserve numbered tickets.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-4">
          {error && (
            <div className="p-3 bg-[#FEF2F2] border border-[#FCA5A5] text-[#991B1B] text-sm">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="name" className="block text-xs font-mono uppercase tracking-wider text-[#57534E] mb-1.5">
              Full Name
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="w-full px-3 py-2 bg-[#FFFFFF] border border-[#E2DDD5] text-[#141413] text-sm focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-xs font-mono uppercase tracking-wider text-[#57534E] mb-1.5">
              Email Address
            </label>
            <input
              id="email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full px-3 py-2 bg-[#FFFFFF] border border-[#E2DDD5] text-[#141413] text-sm focus:outline-none focus:border-[#141413]"
            />
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-mono uppercase tracking-wider text-[#57534E] mb-1.5">
              Password
            </label>
            <input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3 py-2 bg-[#FFFFFF] border border-[#E2DDD5] text-[#141413] text-sm focus:outline-none focus:border-[#141413]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 bg-[#E04F33] hover:bg-[#C63E24] disabled:opacity-60 text-[#FFFFFF] font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>

          <p className="text-sm text-center text-[#57534E] pt-2">
            Already have an account?{' '}
            <Link to="/login" className="text-[#E04F33] font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
