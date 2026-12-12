import { cn } from '../../lib/utils'

const variants = {
  primary:
    'brand-btn-gradient text-white shadow-sm shadow-[#0088c8]/25 active:scale-[0.98]',
  secondary:
    'border border-[#cfe3f0] bg-white text-[#005f93] hover:bg-[#f0f7fc] hover:border-[#9ecbe6]',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 shadow-sm shadow-rose-600/20',
  ghost:
    'text-slate-600 hover:bg-[#e8f4fb] hover:text-[#005f93]',
  iconBrand:
    'rounded-lg text-[#0099DB] hover:bg-[#e0f4fd] hover:text-[#006da6]',
  iconDanger:
    'rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600',
}

const sizes = {
  sm: 'h-8 px-3 text-xs',
  md: 'h-11 px-4 text-sm',
  lg: 'h-12 px-5 text-sm',
  icon: 'h-8 w-8 p-0',
}

export function CommonButton({
  children,
  variant = 'primary',
  size = 'md',
  icon: Icon,
  loading = false,
  loadingText = 'Please wait...',
  className,
  disabled,
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-2 rounded-xl font-semibold transition-all disabled:opacity-50',
        variants[variant] || variants.primary,
        sizes[size] || sizes.md,
        className
      )}
      {...props}
    >
      {Icon && <Icon className={size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} />}
      {loading ? loadingText : children}
    </button>
  )
}

/**
 * Wraps a form submit button so it ALWAYS aligns horizontally
 * with sibling InputField / SelectField boxes — even if another
 * field in the same row has a hint message below it.
 */
export function FormButtonSlot({ children, className }) {
  return (
    <div className={cn('flex flex-col', className)}>
      <span className="mb-1.5 hidden text-xs leading-4 sm:block" aria-hidden="true">
        &nbsp;
      </span>
      {children}
    </div>
  )
}
