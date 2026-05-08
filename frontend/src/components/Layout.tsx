import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const nav = [
  { to: '/', label: 'Dashboard' },
  { to: '/invoices', label: 'Invoices' },
  { to: '/customers', label: 'Customers' },
  { to: '/products', label: 'Products' },
  { to: '/inventory', label: 'Inventory' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <aside className="w-full md:w-56 border-b md:border-b-0 md:border-r border-surface-200 bg-white shrink-0">
        <div className="p-4 border-b border-surface-200">
          <h1 className="text-lg font-semibold text-nexus-600 tracking-tight">CashFlow Nexus</h1>
          <p className="text-xs text-surface-500 mt-0.5">SME Business Suite</p>
        </div>
        <nav className="p-2 flex flex-row md:flex-col gap-1 overflow-x-auto md:overflow-visible">
          {nav.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end={to === '/'}
              className={({ isActive }) =>
                `px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                  isActive ? 'bg-nexus-50 text-nexus-700' : 'text-surface-600 hover:bg-surface-100'
                }`
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="p-3 mt-auto border-t border-surface-200">
          <p className="text-xs text-surface-500 truncate" title={user?.email}>{user?.name}</p>
          <p className="text-xs text-surface-400 capitalize">{user?.role}</p>
          <button
            type="button"
            onClick={handleLogout}
            className="mt-2 text-xs text-nexus-600 hover:text-nexus-700 font-medium"
          >
            Sign out
          </button>
        </div>
      </aside>
      <main className="flex-1 p-4 md:p-6 lg:p-8 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
