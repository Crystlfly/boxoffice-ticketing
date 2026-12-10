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
            Create account
          </h1>
          <p className="text-sm text-[#A1A1AA] mt-1.5">
            Register to browse the playbill and reserve passes.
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
              htmlFor="name"
              className="block text-xs font-mono uppercase tracking-wider text-[#A1A1AA] mb-1.5"
            >
              Full Name
            </label>
            <input
              id="name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Doe"
              className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-[#FAFAFA] placeholder-[#52525B] text-sm focus:outline-none focus:border-[#D4AF37] transition-colors"
            />
          </div>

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
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="At least 6 characters"
              className="w-full px-3.5 py-2.5 rounded-md bg-[#09090B] border border-[#27272A] text-[#FAFAFA] placeholder-[#52525B] text-sm focus:outline-none focus:border-[#D4AF37] transition-colors"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-md bg-[#D4AF37] hover:bg-[#E5C158] disabled:opacity-60 text-[#09090B] font-semibold text-sm transition-colors cursor-pointer"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>

          <p className="text-sm text-center text-[#A1A1AA] pt-2">
            Already have an account?{' '}
            <Link to="/login" className="text-[#D4AF37] font-medium hover:underline">
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
