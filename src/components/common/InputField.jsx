import { cn } from '../../lib/utils'
import { DateField } from './DateField'

export function InputField({
  label,
  required = false,
  hint,
  error,
  icon: Icon,
  type,
  className,
  inputClassName,
  ...props
}) {
  // Always render custom DD-MM-YYYY DateField for date inputs app-wide
  if (type === 'date') {
    return (
      <DateField
        label={label}
        required={required}
        hint={hint}
        error={error}
        className={className}
        inputClassName={inputClassName}
        {...props}
      />
    )
  }

  return (
    <div className={cn('flex flex-col', className)}>
      {label && (
        <label className="mb-1.5 text-xs font-bold leading-4 tracking-wide text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      <div className="relative">
        {Icon && (
          <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0099DB]" />
        )}
        <input
          type={type}
          className={cn(
            'h-11 w-full rounded-xl border border-[#cfe3f0] bg-white px-3.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0099DB] focus:ring-3 focus:ring-[#0099DB]/15 disabled:bg-slate-100/80 disabled:text-slate-500',
            Icon && 'pl-10',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15',
            inputClassName
          )}
          {...props}
        />
      </div>
      {error ? (
        <span className="mt-1 text-[11px] font-medium text-rose-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 text-[11px] text-slate-400">{hint}</span>
      ) : null}
    </div>
  )
}
