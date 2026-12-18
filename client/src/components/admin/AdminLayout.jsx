import React, { useState, useEffect, useRef } from 'react'
import { NavLink, Link, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  ClipboardList,
  UtensilsCrossed,
  Grid3X3,
  Zap,
  BookOpen,
  QrCode,
  Printer,
  Users,
  Settings,
  User,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Menu,
  MoreHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useAuth } from '../../context/AuthContext'
import { useSocket } from '../../context/SocketContext'
import { isSoundEnabled, setSoundEnabled, playOrderChime } from '../../utils/audioAlert'
import BottomSheet from '../ui/BottomSheet'

export default function AdminLayout() {
  const { user, logout } = useAuth()
  const { isConnected } = useSocket()
  const location = useLocation()
  const navigate = useNavigate()

  // Collapsible sidebar state (persisted in localStorage)
  const [collapsed, setCollapsed] = useState(() => {
    return localStorage.getItem('tabletap_admin_sidebar_collapsed') === 'true'
  })

  // Mobile "More" sheet
  const [showMobileMore, setShowMobileMore] = useState(false)

  // User menu dropdown
  const [showUserMenu, setShowUserMenu] = useState(false)
  const userMenuRef = useRef(null)

  // Sound toggle state
  const [soundOn, setSoundOn] = useState(() => isSoundEnabled())

  const handleToggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setSoundEnabled(next)
    if (next) {
      playOrderChime()
    }
  }

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev
      localStorage.setItem('tabletap_admin_sidebar_collapsed', String(next))
      return next
    })
  }

  // Close dropdown on outside click
  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setShowUserMenu(false)
      }
    }
    document.addEventListener('mousedown', handleOutsideClick)
    return () => document.removeEventListener('mousedown', handleOutsideClick)
  }, [])

  const role = user?.role || 'staff'
  const isManagerial = ['owner', 'manager', 'reception'].includes(role)
  const isOwnerOrManager = ['owner', 'manager'].includes(role)
  const isOwner = role === 'owner'

  // Navigation Items
  const overviewItems = [
    ...(isOwnerOrManager
      ? [
          {
            path: '/admin/home',
            label: 'Home',
            icon: LayoutDashboard,
            desc: 'Today overview & charts',
          },
        ]
      : []),
  ]

  const operationsItems = [
    ...(isManagerial
      ? [
          {
            path: '/admin/orders',
            label: 'Orders',
            icon: ClipboardList,
            desc: 'Live orders counter',
          },
        ]
      : []),
    {
      path: '/admin/service',
      label: 'Service',
      icon: UtensilsCrossed,
      desc: 'Kitchen & staff dispatch',
    },
    ...(isManagerial
      ? [
          {
            path: '/admin/tables',
            label: 'Tables',
            icon: Grid3X3,
            desc: 'Table floor & bills',
          },
        ]
      : []),
    {
      path: '/admin/availability',
      label: 'Availability',
      icon: Zap,
      desc: 'Live menu toggles',
    },
  ]

  const setupItems = [
    ...(isOwnerOrManager
      ? [
          {
            path: '/admin/menu',
            label: 'Menu',
            icon: BookOpen,
            desc: 'Dishes & photos',
          },
          {
            path: '/admin/setup/tables',
            label: 'Tables Setup',
            icon: QrCode,
            desc: 'Manage tables & QR',
          },
          {
            path: '/admin/setup/qr-print',
            label: 'Print QR',
            icon: Printer,
            desc: 'QR cards & PDF print',
          },
        ]
      : []),
    ...(isOwner
      ? [
          {
            path: '/admin/staff',
            label: 'Staff',
            icon: Users,
            desc: 'Staff accounts & roles',
          },
          {
            path: '/admin/settings',
            label: 'Settings',
            icon: Settings,
            desc: 'Restaurant profile & taxes',
          },
        ]
      : []),
  ]

  const personalItems = [
    {
      path: '/admin/account',
      label: 'My Account',
      icon: User,
      desc: 'Profile & security',
    },
  ]

  // Page titles by path
  const getPageTitle = (pathname) => {
    if (pathname.includes('/admin/home')) return 'Home Overview'
    if (pathname.includes('/admin/orders')) return 'Live Orders Counter'
    if (pathname.includes('/admin/service')) return 'Kitchen & Service Dispatch'
    if (pathname.includes('/admin/tables')) return 'Tables & Live Billing'
    if (pathname.includes('/admin/availability')) return 'Menu Availability Toggles'
    if (pathname.includes('/admin/menu')) return 'Menu & Dish Catalog'
    if (pathname.includes('/admin/setup/tables')) return 'Restaurant Tables Setup'
    if (pathname.includes('/admin/setup/qr-print')) return 'Print Table QR Cards'
    if (pathname.includes('/admin/staff')) return 'Staff & Permissions'
    if (pathname.includes('/admin/settings')) return 'Restaurant Settings'
    if (pathname.includes('/admin/account')) return 'My Account & Security'
    return 'Admin Dashboard'
  }

  // Mobile Bottom Navigation: up to 4 items + More button
  const mobileNavItems = [
    ...(isOwnerOrManager ? [{ path: '/admin/home', label: 'Home', icon: LayoutDashboard }] : []),
    ...(isManagerial ? [{ path: '/admin/orders', label: 'Orders', icon: ClipboardList }] : []),
    { path: '/admin/service', label: 'Service', icon: UtensilsCrossed },
    ...(isManagerial ? [{ path: '/admin/tables', label: 'Tables', icon: Grid3X3 }] : []),
  ].slice(0, 4)

  const handleLogout = async () => {
    try {
      await logout()
      navigate('/admin/login')
    } catch (e) {
      navigate('/admin/login')
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F7F5] flex flex-col antialiased text-slate-900 selection:bg-orange-100 selection:text-orange-900">
      <div className="flex flex-1 relative overflow-hidden">
        {/* Desktop & Tablet Sidebar */}
        <aside
          className={`hidden md:flex flex-col bg-white border-r border-slate-200/80 transition-all duration-300 ease-in-out shrink-0 z-30 ${
            collapsed ? 'w-20' : 'w-64'
          }`}
        >
          {/* Sidebar Header: Restaurant info & toggle */}
          <div className="h-16 px-4 flex items-center justify-between border-b border-slate-100">
            <Link
              to={isOwnerOrManager ? '/admin/home' : '/admin/orders'}
              className="flex items-center gap-3 overflow-hidden"
            >
              <div className="w-9 h-9 rounded-xl bg-orange-600 text-white flex items-center justify-center font-black text-lg shrink-0 shadow-sm shadow-orange-500/20">
                T
              </div>
              {!collapsed && (
                <div className="overflow-hidden">
                  <span className="font-bold text-slate-900 text-sm tracking-tight truncate block leading-tight">
                    {user?.restaurant?.name || 'TableTap'}
                  </span>
                  <span className="text-[11px] font-semibold text-orange-600 uppercase tracking-wider block">
                    {role}
                  </span>
                </div>
              )}
            </Link>
            <button
              type="button"
              onClick={toggleCollapsed}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition shrink-0"
              title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            </button>
          </div>

          {/* Navigation Items */}
          <div className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
            {/* Overview / Home Section */}
            {overviewItems.length > 0 && (
              <div>
                {!collapsed && (
                  <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Overview
                  </p>
                )}
                <nav className="space-y-1">
                  {overviewItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `group flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                            isActive
                              ? 'bg-orange-50 text-orange-600 font-semibold shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                          } ${collapsed ? 'justify-center px-0' : ''}`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={`w-5 h-5 shrink-0 transition-colors ${
                                isActive ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'
                              }`}
                            />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </>
                        )}
                      </NavLink>
                    )
                  })}
                </nav>
              </div>
            )}

            {/* Live Operations Section */}
            {operationsItems.length > 0 && (
              <div>
                {!collapsed && (
                  <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Live Operations
                  </p>
                )}
                <nav className="space-y-1">
                  {operationsItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `group flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                            isActive
                              ? 'bg-orange-50 text-orange-600 font-semibold shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                          } ${collapsed ? 'justify-center px-0' : ''}`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={`w-5 h-5 shrink-0 transition-colors ${
                                isActive ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'
                              }`}
                            />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </>
                        )}
                      </NavLink>
                    )
                  })}
                </nav>
              </div>
            )}

            {/* Setup & Management Section */}
            {setupItems.length > 0 && (
              <div>
                {!collapsed && (
                  <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                    Setup & Config
                  </p>
                )}
                <nav className="space-y-1">
                  {setupItems.map((item) => {
                    const Icon = item.icon
                    return (
                      <NavLink
                        key={item.path}
                        to={item.path}
                        title={collapsed ? item.label : undefined}
                        className={({ isActive }) =>
                          `group flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                            isActive
                              ? 'bg-orange-50 text-orange-600 font-semibold shadow-xs'
                              : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                          } ${collapsed ? 'justify-center px-0' : ''}`
                        }
                      >
                        {({ isActive }) => (
                          <>
                            <Icon
                              className={`w-5 h-5 shrink-0 transition-colors ${
                                isActive ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'
                              }`}
                            />
                            {!collapsed && <span className="truncate">{item.label}</span>}
                          </>
                        )}
                      </NavLink>
                    )
                  })}
                </nav>
              </div>
            )}

            {/* Personal Section */}
            <div>
              {!collapsed && (
                <p className="px-3 text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-1.5">
                  Personal
                </p>
              )}
              <nav className="space-y-1">
                {personalItems.map((item) => {
                  const Icon = item.icon
                  return (
                    <NavLink
                      key={item.path}
                      to={item.path}
                      title={collapsed ? item.label : undefined}
                      className={({ isActive }) =>
                        `group flex items-center gap-3 px-3 py-2.5 rounded-xl font-medium text-sm transition-all duration-150 ${
                          isActive
                            ? 'bg-orange-50 text-orange-600 font-semibold shadow-xs'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-50'
                        } ${collapsed ? 'justify-center px-0' : ''}`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          <Icon
                            className={`w-5 h-5 shrink-0 transition-colors ${
                              isActive ? 'text-orange-600' : 'text-slate-400 group-hover:text-slate-600'
                            }`}
                          />
                          {!collapsed && <span className="truncate">{item.label}</span>}
                        </>
                      )}
                    </NavLink>
                  )
                })}
              </nav>
            </div>
          </div>

          {/* Sidebar Footer: Quick Sign Out */}
          <div className="p-3 border-t border-slate-100">
            <button
              type="button"
              onClick={handleLogout}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded-xl text-slate-500 hover:text-rose-600 hover:bg-rose-50 text-sm font-medium transition ${
                collapsed ? 'justify-center px-0' : ''
              }`}
              title="Sign out"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              {!collapsed && <span>Sign Out</span>}
            </button>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 overflow-hidden pb-16 md:pb-0">
          {/* Top Bar */}
          <header className="h-16 bg-white border-b border-slate-200/80 px-4 sm:px-6 flex items-center justify-between shrink-0 z-20">
            <div className="flex items-center gap-3">
              {/* Mobile Brand Logo */}
              <div className="md:hidden flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-orange-600 text-white flex items-center justify-center font-bold text-sm shadow-xs">
                  T
                </div>
              </div>

              {/* Page Title */}
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight truncate">
                {getPageTitle(location.pathname)}
              </h1>
            </div>

            {/* Top Right Controls */}
            <div className="flex items-center gap-2 sm:gap-3">
              {/* Live Connection Pill */}
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
                  isConnected
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
                title={isConnected ? 'Connected to live updates' : 'Reconnecting to live server...'}
              >
                <span
                  className={`w-2 h-2 rounded-full shrink-0 ${
                    isConnected ? 'bg-emerald-500 animate-pulse' : 'bg-amber-500 animate-ping'
                  }`}
                />
                <span className="hidden sm:inline">{isConnected ? 'Live' : 'Reconnecting'}</span>
              </div>

              {/* Sound Toggle (chime on new orders) */}
              <button
                type="button"
                onClick={handleToggleSound}
                className={`p-2 rounded-xl border text-slate-600 transition ${
                  soundOn
                    ? 'bg-white border-slate-200 hover:border-orange-300 hover:text-orange-600'
                    : 'bg-slate-100 border-slate-200 text-slate-400'
                }`}
                title={soundOn ? 'Order chime enabled (click to mute)' : 'Order chime muted (click to unmute)'}
                aria-label={soundOn ? 'Mute sound' : 'Unmute sound'}
              >
                {soundOn ? <Volume2 className="w-4 h-4 text-orange-600" /> : <VolumeX className="w-4 h-4" />}
              </button>

              {/* User Dropdown Menu */}
              <div className="relative" ref={userMenuRef}>
                <button
                  type="button"
                  onClick={() => setShowUserMenu(!showUserMenu)}
                  className="flex items-center gap-2 p-1.5 rounded-xl border border-slate-200 hover:border-slate-300 bg-white transition focus-visible:ring-2 focus-visible:ring-orange-500"
                  aria-expanded={showUserMenu}
                  aria-haspopup="true"
                >
                  <div className="w-7 h-7 rounded-lg bg-orange-100 text-orange-700 font-bold text-xs flex items-center justify-center uppercase">
                    {user?.name ? user.name.substring(0, 2) : 'U'}
                  </div>
                  <span className="hidden lg:inline text-xs font-semibold text-slate-700 max-w-[120px] truncate">
                    {user?.name || 'Account'}
                  </span>
                </button>

                {showUserMenu && (
                  <div className="absolute right-0 mt-2 w-56 bg-white rounded-2xl shadow-modal border border-slate-200/90 py-2 z-50 animate-scale-in">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs font-bold text-slate-900 truncate">{user?.name || 'User'}</p>
                      <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                      <span className="inline-block mt-1 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-orange-50 text-orange-700 border border-orange-200">
                        {role}
                      </span>
                    </div>

                    <div className="py-1">
                      <Link
                        to="/admin/account"
                        onClick={() => setShowUserMenu(false)}
                        className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                      >
                        <User className="w-4 h-4 text-slate-400" />
                        <span>My Account</span>
                      </Link>
                      {isOwner && (
                        <Link
                          to="/admin/settings"
                          onClick={() => setShowUserMenu(false)}
                          className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 transition"
                        >
                          <Settings className="w-4 h-4 text-slate-400" />
                          <span>Restaurant Settings</span>
                        </Link>
                      )}
                    </div>

                    <div className="border-t border-slate-100 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          setShowUserMenu(false)
                          handleLogout()
                        }}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50 transition"
                      >
                        <LogOut className="w-4 h-4 text-rose-500" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </header>

          {/* Page Body with Route Change Animation */}
          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
            <div key={location.pathname} className="animate-fade-in-up duration-200 max-w-7xl mx-auto">
              <Outlet />
            </div>
          </main>
        </div>
      </div>

      {/* Phone Bottom Navigation (max 5 items including 'More') */}
      <nav
        aria-label="Mobile Navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 h-16 bg-white/95 backdrop-blur-md border-t border-slate-200/80 z-40 flex items-center justify-around px-2"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon
          const isActive = location.pathname === item.path
          return (
            <Link
              key={item.path}
              to={item.path}
              className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-lg min-w-[56px] transition select-none ${
                isActive ? 'text-orange-600 font-bold' : 'text-slate-500 hover:text-slate-900 font-medium'
              }`}
            >
              <Icon className="w-5 h-5 shrink-0" />
              <span className="text-[10px] leading-none">{item.label}</span>
            </Link>
          )
        })}

        {/* More Button */}
        <button
          type="button"
          onClick={() => setShowMobileMore(true)}
          className={`flex flex-col items-center justify-center gap-1 py-1 px-3 rounded-lg min-w-[56px] transition select-none ${
            showMobileMore ? 'text-orange-600 font-bold' : 'text-slate-500 hover:text-slate-900 font-medium'
          }`}
          aria-label="More navigation items"
        >
          <MoreHorizontal className="w-5 h-5 shrink-0" />
          <span className="text-[10px] leading-none">More</span>
        </button>
      </nav>

      {/* Mobile "More" BottomSheet */}
      <BottomSheet
        isOpen={showMobileMore}
        onClose={() => setShowMobileMore(false)}
        title="More Sections"
        subtitle={user?.restaurant?.name || 'Restaurant Management'}
      >
        <div className="space-y-4 py-2">
          {/* Operations Extra */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Operations & Menu
            </p>
            <div className="grid grid-cols-2 gap-2">
              <Link
                to="/admin/availability"
                onClick={() => setShowMobileMore(false)}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-orange-50 hover:border-orange-200 transition"
              >
                <Zap className="w-4 h-4 text-orange-600" />
                <span className="text-xs font-semibold text-slate-800">Availability</span>
              </Link>
              {isOwnerOrManager && (
                <Link
                  to="/admin/menu"
                  onClick={() => setShowMobileMore(false)}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-orange-50 hover:border-orange-200 transition"
                >
                  <BookOpen className="w-4 h-4 text-orange-600" />
                  <span className="text-xs font-semibold text-slate-800">Dish Catalog</span>
                </Link>
              )}
            </div>
          </div>

          {/* Setup Section */}
          {isOwnerOrManager && (
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
                Setup & QR
              </p>
              <div className="grid grid-cols-2 gap-2">
                <Link
                  to="/admin/setup/tables"
                  onClick={() => setShowMobileMore(false)}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-orange-50 hover:border-orange-200 transition"
                >
                  <QrCode className="w-4 h-4 text-orange-600" />
                  <span className="text-xs font-semibold text-slate-800">Tables Setup</span>
                </Link>
                <Link
                  to="/admin/setup/qr-print"
                  onClick={() => setShowMobileMore(false)}
                  className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-orange-50 hover:border-orange-200 transition"
                >
                  <Printer className="w-4 h-4 text-orange-600" />
                  <span className="text-xs font-semibold text-slate-800">Print QR Cards</span>
                </Link>
                {isOwner && (
                  <>
                    <Link
                      to="/admin/staff"
                      onClick={() => setShowMobileMore(false)}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-orange-50 hover:border-orange-200 transition"
                    >
                      <Users className="w-4 h-4 text-orange-600" />
                      <span className="text-xs font-semibold text-slate-800">Staff Accounts</span>
                    </Link>
                    <Link
                      to="/admin/settings"
                      onClick={() => setShowMobileMore(false)}
                      className="flex items-center gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-orange-50 hover:border-orange-200 transition"
                    >
                      <Settings className="w-4 h-4 text-orange-600" />
                      <span className="text-xs font-semibold text-slate-800">Settings</span>
                    </Link>
                  </>
                )}
              </div>
            </div>
          )}

          {/* Account & Sign out */}
          <div>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-wider mb-2">
              Personal
            </p>
            <div className="space-y-2">
              <Link
                to="/admin/account"
                onClick={() => setShowMobileMore(false)}
                className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-slate-50/50 hover:bg-orange-50 transition"
              >
                <div className="flex items-center gap-2.5">
                  <User className="w-4 h-4 text-slate-600" />
                  <span className="text-xs font-semibold text-slate-800">My Account</span>
                </div>
                <ChevronRight className="w-4 h-4 text-slate-400" />
              </Link>

              <button
                type="button"
                onClick={() => {
                  setShowMobileMore(false)
                  handleLogout()
                }}
                className="w-full flex items-center justify-center gap-2 p-3 rounded-xl border border-rose-200 bg-rose-50 text-rose-700 font-semibold text-xs hover:bg-rose-100 transition"
              >
                <LogOut className="w-4 h-4 text-rose-600" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        </div>
      </BottomSheet>
    </div>
  )
}
