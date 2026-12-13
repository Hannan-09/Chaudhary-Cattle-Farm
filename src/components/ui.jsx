import { ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react'
import { PAGE_SIZE_OPTIONS } from '../lib/constants'
import { cn } from '../lib/utils'

export function Card({ children, className }) {
  return (
    <div className={cn('card-elevated rounded-2xl', className)}>
      {children}
    </div>
  )
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div>
        <div className="flex items-center gap-2.5">
          <span className="h-6 w-1.5 rounded-full bg-gradient-to-b from-[#0099DB] to-[#FFE119]" />
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            {title}
          </h1>
        </div>
        {subtitle && (
          <p className="mt-1 pl-4 text-sm text-slate-500">{subtitle}</p>
        )}
      </div>
      {action && (
        <div className="flex flex-wrap items-center gap-2">{action}</div>
      )}
    </div>
  )
}

export function StatCard({ label, value, subtext, icon, tone = 'default' }) {
  const toneClasses = {
    default: 'bg-slate-100 text-slate-600 ring-slate-200/70',
    brand: 'bg-[#e0f4fd] text-[#0082bc] ring-[#bae6fd]',
    success: 'bg-emerald-50 text-emerald-600 ring-emerald-200/70',
    danger: 'bg-rose-50 text-rose-600 ring-rose-200/70',
    amber: 'bg-[#fef9c3] text-amber-700 ring-[#fde047]/60',
  }

  const barClasses = {
    default: 'from-slate-300 to-slate-200',
    brand: 'from-[#0099DB] to-[#38bdf8]',
    success: 'from-emerald-500 to-teal-400',
    danger: 'from-rose-500 to-pink-400',
    amber: 'from-[#facc15] to-[#ffe119]',
  }

  return (
    <Card className="relative overflow-hidden p-4 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div
        className={cn(
          'absolute inset-x-0 top-0 h-1 bg-gradient-to-r',
          barClasses[tone]
        )}
      />
      <div className="flex items-start justify-between gap-3 pt-1">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
            {label}
          </p>
          <p className="tabular-nums mt-1.5 truncate text-xl font-extrabold text-slate-900">
            {value}
          </p>
          {subtext && (
            <p className="mt-1 text-xs text-slate-500">{subtext}</p>
          )}
        </div>
        {icon && (
          <div
            className={cn(
              'shrink-0 rounded-xl p-2.5 ring-1',
              toneClasses[tone]
            )}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  )
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  className,
  ...props
}) {
  const variants = {
    primary:
      'brand-btn-gradient text-white shadow-sm shadow-[#0088c8]/25 active:scale-[0.98]',
    secondary:
      'border border-[#cfe3f0] bg-white text-[#005f93] hover:bg-[#f0f7fc] hover:border-[#9ecbe6]',
    danger:
      'bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-600/20',
    ghost: 'text-slate-600 hover:bg-[#e8f4fb] hover:text-[#005f93]',
  }
  const sizes = {
    sm: 'px-3 py-1.5 text-xs',
    md: 'px-4 py-2.5 text-sm',
  }

  return (
    <button
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-all disabled:opacity-50',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {children}
    </button>
  )
}

export function Field({ label, required, children, hint }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-bold tracking-wide text-slate-700">
        {label}
        {required && <span className="ml-0.5 text-rose-500">*</span>}
      </span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400">{hint}</span>}
    </label>
  )
}

export const inputClass =
  'w-full rounded-xl border border-[#cfe3f0] bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0099DB] focus:ring-3 focus:ring-[#0099DB]/15 disabled:bg-slate-100/80 disabled:text-slate-500'

export function Modal({ open, onClose, title, children, maxWidth = 'max-w-md' }) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[2px]">
      <div
        className={cn(
          'w-full overflow-hidden rounded-2xl border border-[#dcebf5] bg-white shadow-2xl',
          maxWidth
        )}
      >
        <div className="flex items-center justify-between border-b border-[#e4f0f7] bg-[#f4f9fd] px-5 py-3.5">
          <h3 className="text-base font-bold text-slate-900">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-white hover:text-slate-700"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  variant = 'primary',
  loading = false,
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-sm">
      <div className="text-sm text-slate-600">{description}</div>
      <div className="mt-5 flex justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button variant={variant} onClick={onConfirm} disabled={loading}>
          {loading ? 'Please wait...' : confirmLabel}
        </Button>
      </div>
    </Modal>
  )
}

export function Pagination({
  page,
  totalCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = PAGE_SIZE_OPTIONS,
}) {
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))
  if (totalCount === 0) return null

  return (
    <div className="flex flex-col items-center justify-between gap-2.5 border-t border-[#e4f0f7] bg-[#f9fcfe] px-4 py-3 text-xs text-slate-500 sm:flex-row">
      <span>
        Showing{' '}
        <strong className="text-slate-800">
          {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, totalCount)}
        </strong>{' '}
        of <strong className="text-slate-800">{totalCount}</strong>
      </span>
      <div className="flex flex-wrap items-center justify-end gap-2">
        {onPageSizeChange && (
          <div className="flex items-center gap-1.5">
            <span className="font-medium text-slate-500">Rows:</span>
            <div className="relative">
              <select
                value={pageSize}
                onChange={(e) => onPageSizeChange(Number(e.target.value))}
                aria-label="Rows per page"
                className="h-8 appearance-none rounded-lg border border-[#cfe3f0] bg-white pl-2.5 pr-7 text-xs font-bold text-[#005f93] outline-none transition focus:border-[#0099DB] focus:ring-2 focus:ring-[#0099DB]/15"
              >
                {pageSizeOptions.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#0077b6]" />
            </div>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
          >
            <ChevronLeft className="h-3.5 w-3.5" /> Prev
          </Button>
          <span className="rounded-lg bg-white px-2.5 py-1 font-bold text-[#005f93] ring-1 ring-[#cfe3f0]">
            {page} / {totalPages}
          </span>
          <Button
            variant="secondary"
            size="sm"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
          >
            Next <ChevronRight className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>
    </div>
  )
}

export function Badge({ children, tone = 'slate' }) {
  const classes = {
    slate: 'bg-slate-100 text-slate-700',
    sky: 'bg-[#e0f4fd] text-[#006da6]',
    emerald: 'bg-emerald-100 text-emerald-800',
    amber: 'bg-[#fef9c3] text-amber-800',
    rose: 'bg-rose-100 text-rose-800',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-wide',
        classes[tone]
      )}
    >
      {children}
    </span>
  )
}

export function EmptyState({ message }) {
  return (
    <div className="px-4 py-10 text-center text-sm font-medium text-slate-400">
      {message}
    </div>
  )
}
