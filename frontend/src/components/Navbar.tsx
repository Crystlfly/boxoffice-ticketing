import { LogOut, Ticket } from 'lucide-react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `h-16 inline-flex items-center px-1 text-sm font-medium transition-colors border-b-2 ${
      isActive
        ? 'border-[#D4AF37] text-[#FAFAFA]'
        : 'border-transparent text-[#A1A1AA] hover:text-[#FAFAFA]'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#09090B]/95 backdrop-blur-sm border-b border-[#27272A]">
      <div className="max-w-[1240px] mx-auto px-8 sm:px-12 lg:px-20 h-16 flex items-center justify-between gap-4">
        {/* Left: BOXOFFICE wordmark */}
        <NavLink to="/events" className="flex items-center gap-2.5 text-[#FAFAFA] shrink-0">
          <Ticket className="w-5 h-5 text-[#D4AF37]" />
          <span className="font-serif font-semibold tracking-wider text-lg uppercase">
            BOXOFFICE
          </span>
        </NavLink>

        {/* Center: Minimal horizontal links */}
        <nav className="flex items-center gap-6 sm:gap-8">
          <NavLink to="/events" className={linkClass}>
            Events
          </NavLink>
          <NavLink to="/bookings" className={linkClass}>
            My Bookings
          </NavLink>
          {user.role === 'ADMIN' && (
            <NavLink to="/admin" className={linkClass}>
              Admin
            </NavLink>
          )}
        </nav>

        {/* Right: User pill + Logout */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full border border-[#27272A] bg-[#111114] text-xs">
            <span className="text-[#FAFAFA] font-medium">{user.name}</span>
            {user.role === 'ADMIN' && (
              <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-[#D4AF37]/15 text-[#D4AF37] border border-[#D4AF37]/30">
                ADMIN
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium border border-[#27272A] bg-[#111114] text-[#A1A1AA] hover:text-[#FAFAFA] hover:border-[#3F3F46] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
