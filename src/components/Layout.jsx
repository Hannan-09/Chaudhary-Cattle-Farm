import { useState } from 'react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Milk,
  ShoppingCart,
  Wheat,
  Stethoscope,
  Receipt,
  FileText,
  Wallet,
  ScrollText,
  BarChart3,
  PieChart,
  LogOut,
  Menu,
  X,
  CalendarDays,
  PackagePlus,
  Users,
  PawPrint,
  HeartPulse,
  Banknote,
  Settings,
} from 'lucide-react'
import { toast } from 'sonner'
import { useAuth } from '../contexts/AuthContext'
import { cn } from '../lib/utils'

const navGroups = [
  {
    title: 'Overview',
    items: [{ to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    title: 'Farm Management',
    items: [
      { to: '/farm/milk', label: 'Milk Entry', icon: Milk },
      { to: '/farm/animals', label: 'Animal Entry', icon: PawPrint },
      { to: '/farm/animal-care', label: 'Animal Care & AI', icon: HeartPulse },
      { to: '/farm/food-usage', label: 'Food Usage', icon: Wheat },
      { to: '/farm/medicine', label: 'Medicine Entry', icon: Stethoscope },
      { to: '/farm/food-purchase', label: 'Food Purchase', icon: ShoppingCart },
      { to: '/farm/expenses', label: 'General Expenses', icon: Banknote },
    ],
  },
  {
    title: 'Suppliers',
    items: [
      { to: '/suppliers/purchases', label: 'Purchase Records', icon: Receipt },
      { to: '/suppliers/medical', label: 'Medical Records', icon: FileText },
      { to: '/suppliers/repayments', label: 'Repayment Entry', icon: Wallet },
      {
        to: '/suppliers/repayment-statement',
        label: 'Repayment Statement',
        icon: ScrollText,
      },
    ],
  },
  {
    title: 'Master Data',
    items: [
      { to: '/master/foods', label: 'Add Food', icon: PackagePlus },
      { to: '/master/suppliers', label: 'Add Supplier', icon: Users },
      { to: '/master/settings', label: 'Settings & Backup', icon: Settings },
    ],
  },
  {
    title: 'Reports',
    items: [
      { to: '/reports/milk', label: 'Milk Report', icon: BarChart3 },
      { to: '/reports/usage', label: 'Usage Report', icon: PieChart },
    ],
  },
]

export function Layout() {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const todayLabel = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })

  const userInitial = (user?.email?.[0] || 'A').toUpperCase()

  const handleSignOut = async () => {
    try {
      await signOut()
      navigate('/login')
    } catch {
      toast.error('Failed to sign out.')
    }
  }

  const renderNav = (onSelect) => (
    <div className="brand-gradient relative flex h-full flex-col overflow-hidden text-white">
      {/* Subtle decorative glow */}
      <div className="pointer-events-none absolute -right-12 -top-12 h-36 w-36 rounded-full bg-[#FFE119]/15 blur-2xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-16 h-44 w-44 rounded-full bg-white/10 blur-3xl" />

      {/* Brand Logo Area */}
      <div className="relative flex items-center justify-between border-b border-white/15 px-4 py-3">
        <div className="flex w-full items-center justify-center">
          <img
            src="/chaudhary_logo_new.png"
            alt="Chaudhary Cattle Farm"
            className="h-20 w-auto max-w-full object-contain drop-shadow-[0_2px_10px_rgba(255,255,255,0.45)]"
          />
        </div>
        <button
          type="button"
          className="absolute right-2 top-2 rounded-lg p-1.5 text-white/85 hover:bg-white/15 lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Navigation */}
      <nav className="relative flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {navGroups.map((group) => (
          <div key={group.title}>
            <p className="mb-1.5 px-3 text-[10px] font-bold uppercase tracking-widest text-[#FFE119]/90">
              {group.title}
            </p>
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={onSelect}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-sm font-semibold transition-all',
                        isActive
                          ? 'bg-white text-[#006da6] shadow-md shadow-[#00446b]/20'
                          : 'text-white/90 hover:bg-white/15 hover:text-white'
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {isActive && (
                          <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-[#FFE119]" />
                        )}
                        <Icon
                          className={cn(
                            'h-4 w-4 shrink-0 transition-transform group-hover:scale-105',
                            isActive ? 'text-[#0099DB]' : 'text-white/85'
                          )}
                        />
                        <span className="truncate">{item.label}</span>
                      </>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Bottom User Area */}
      <div className="relative border-t border-white/15 bg-black/10 p-3 backdrop-blur-xs">
        <div className="mb-2 flex items-center gap-2.5 rounded-xl bg-white/10 px-2.5 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#FFE119] text-xs font-extrabold text-[#005f93]">
            {userInitial}
          </div>
          <div className="min-w-0 leading-tight">
            <p className="truncate text-xs font-bold text-white">Admin</p>
            <p className="truncate text-[10px] text-white/75">
              {user?.email ?? 'Farm Portal'}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white transition-colors hover:bg-white hover:text-[#006da6]"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  )

  return (
    <div className="flex min-h-screen bg-[#F3F8FC]">
      {/* Desktop Sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 shadow-lg shadow-[#005f93]/15 lg:block">
        {renderNav()}
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/55 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 w-68 max-w-[85vw] shadow-2xl">
            {renderNav(() => setSidebarOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top Bar (Desktop & Mobile) */}
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-[#dcebf5] bg-white/90 px-4 py-2.5 backdrop-blur-md sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-xl border border-[#cfe3f0] bg-[#f4f9fd] p-2 text-[#005f93] hover:bg-[#e0f4fd] lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="flex h-9 w-24 items-center justify-center overflow-hidden lg:hidden">
              <img
                src="/chaudhary_logo.png"
                alt="Chaudhary Cattle Farm"
                className="h-14 w-auto max-w-none object-contain"
              />
            </div>
            <div className="hidden items-center gap-2 lg:flex">
              <span className="inline-flex items-center rounded-full bg-[#fef9c3] px-2.5 py-0.5 text-[11px] font-bold text-[#005f93] ring-1 ring-[#facc15]/60">
                SINCE 1985
              </span>
              <span className="text-sm font-semibold text-slate-500">
                Chaudhary Cattle Farm Management
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden items-center gap-1.5 rounded-xl bg-[#f0f7fc] px-3 py-1.5 text-xs font-semibold text-[#005f93] ring-1 ring-[#d7e9f5] sm:flex">
              <CalendarDays className="h-3.5 w-3.5 text-[#0099DB]" />
              {todayLabel}
            </div>
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#0099DB] to-[#005f93] text-xs font-extrabold text-white shadow-xs">
              {userInitial}
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
