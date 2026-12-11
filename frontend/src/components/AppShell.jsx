import { useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  Menu,
  PackageCheck,
  PackagePlus,
  Settings,
  Trees,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLE_LABELS } from '../lib/constants.js';
import { initials } from '../lib/format.js';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', icon: LayoutDashboard, permission: 'dashboard.view' },
    ],
  },
  {
    label: 'Records',
    items: [
      { to: '/suppliers', label: 'Suppliers', icon: Truck, permission: 'suppliers.view' },
      { to: '/lumber-types', label: 'Lumber Types', icon: Trees, permission: 'lumber.view' },
      { to: '/orders', label: 'Orders', icon: ClipboardList, permission: 'orders.view' },
      {
        to: '/deliveries',
        label: 'Delivery History',
        icon: PackageCheck,
        permission: 'deliveries.view',
      },
      {
        to: '/deliveries/new',
        label: 'Record Delivery',
        icon: PackagePlus,
        permission: 'deliveries.create',
      },
    ],
  },
  {
    label: 'Insights',
    items: [{ to: '/reports', label: 'Reports', icon: BarChart3, permission: 'reports.view' }],
  },
  {
    label: 'Administration',
    items: [
      {
        to: '/users',
        label: 'User Management',
        icon: Users,
        permission: 'users.manage',
      },
      { to: '/settings', label: 'Settings', icon: Settings, permission: null },
    ],
  },
];

function pageTitle(pathname) {
  if (pathname === '/') return 'Dashboard';
  if (pathname === '/suppliers') return 'Suppliers';
  if (pathname === '/lumber-types') return 'Lumber Types';
  if (pathname === '/orders') return 'Orders';
  if (pathname === '/orders/new') return 'Create Order';
  if (pathname.startsWith('/orders/')) return 'Order Details';
  if (pathname === '/deliveries') return 'Delivery History';
  if (pathname === '/deliveries/new') return 'Record Delivery';
  if (pathname.startsWith('/deliveries/')) return 'Delivery Details';
  if (pathname === '/reports') return 'Reports';
  if (pathname === '/users') return 'User Management';
  if (pathname === '/settings') return 'Settings';
  return 'WOODSTOCK';
}

export default function AppShell() {
  const { user, logout, hasPermission } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const isActive = (to) => {
    if (to === '/') return location.pathname === '/';
    if (to === '/deliveries') {
      return (
        location.pathname === '/deliveries' ||
        (location.pathname.startsWith('/deliveries/') &&
          location.pathname !== '/deliveries/new')
      );
    }
    if (to === '/deliveries/new') return location.pathname === '/deliveries/new';
    return (
      location.pathname === to ||
      (location.pathname.startsWith(`${to}/`) && location.pathname !== '/')
    );
  };

  return (
    <div className={`app-shell ${mobileOpen ? 'nav-open' : ''}`}>
      <div
        className="sidebar-overlay"
        onClick={() => setMobileOpen(false)}
        aria-hidden="true"
      />
      <aside className="sidebar">
        <div className="sidebar-brand">
          <Link to="/" className="brand-lockup">
            <span className="brand-mark">W</span>
            <span className="brand-lockup-text">
              <strong>WOODSTOCK</strong>
              <span>Lumberyard management</span>
            </span>
          </Link>
          <button
            type="button"
            className="icon-btn sidebar-close"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {NAV_GROUPS.map((group) => {
            const items = group.items.filter(
              (item) => item.permission === null || hasPermission(item.permission)
            );
            if (!items.length) return null;
            return (
              <div className="nav-group" key={group.label}>
                <span className="nav-group-label">{group.label}</span>
                {items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      className={`nav-item ${isActive(item.to) ? 'active' : ''}`}
                    >
                      <Icon size={19} aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <span className="sidebar-note">Core module</span>
          <span>Inventory tracking is disabled pending client confirmation.</span>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="icon-btn mobile-menu"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation"
            >
              <Menu size={21} />
            </button>
            <div>
              <h1 className="topbar-title">{pageTitle(location.pathname)}</h1>
              <span className="topbar-subtitle">Lumber inventory and delivery monitoring</span>
            </div>
          </div>

          <div className="topbar-right">
            <div className="user-chip">
              <span className="avatar">{initials(user?.fullName)}</span>
              <span className="user-chip-text">
                <strong>{user?.fullName}</strong>
                <span>{ROLE_LABELS[user?.role] || user?.role}</span>
              </span>
            </div>
            <button type="button" className="btn btn-secondary btn-sm" onClick={logout}>
              <LogOut size={17} aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </header>

        <main className="content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
