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
    `px-3 py-1.5 text-sm font-medium transition-colors border-b-2 ${
      isActive
        ? 'border-[#E04F33] text-[#141413]'
        : 'border-transparent text-[#57534E] hover:text-[#141413]'
    }`;

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF] border-b border-[#E2DDD5]">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <NavLink to="/events" className="flex items-center gap-2.5 text-[#141413]">
            <span className="inline-flex items-center justify-center w-8 h-8 bg-[#141413] text-[#F7F5F0]">
              <Ticket className="w-4 h-4" />
            </span>
            <span className="font-bold tracking-tight text-lg uppercase">BoxOffice</span>
          </NavLink>

          <nav className="flex items-center gap-1 sm:gap-2">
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
        </div>

        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 text-sm">
            <span className="text-[#57534E]">{user.name}</span>
            <span
              className={`font-mono text-[11px] font-semibold px-2 py-0.5 border ${
                user.role === 'ADMIN'
                  ? 'bg-[#141413] text-[#F7F5F0] border-[#141413]'
                  : 'bg-[#F7F5F0] text-[#141413] border-[#E2DDD5]'
              }`}
            >
              {user.role}
            </span>
          </div>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-[#E2DDD5] bg-[#FFFFFF] text-[#141413] hover:bg-[#F7F5F0] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Logout</span>
          </button>
        </div>
      </div>
    </header>
  );
}
