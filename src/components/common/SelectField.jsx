import { ChevronDown } from 'lucide-react'
import { cn } from '../../lib/utils'

export function SelectField({
  label,
  required = false,
  hint,
  error,
  options,
  placeholder,
  children,
  className,
  selectClassName,
  ...props
}) {
  return (
    <div className={cn('flex flex-col', className)}>
      {label && (
        <label className="mb-1.5 text-xs font-bold leading-4 tracking-wide text-slate-700">
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      <div className="relative">
        <select
          className={cn(
            'h-11 w-full appearance-none rounded-xl border border-[#cfe3f0] bg-white pl-3.5 pr-9 text-sm text-slate-900 outline-none transition focus:border-[#0099DB] focus:ring-3 focus:ring-[#0099DB]/15 disabled:bg-slate-100/80 disabled:text-slate-500',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15',
            selectClassName
          )}
          {...props}
        >
          {placeholder && <option value="">{placeholder}</option>}
          {options
            ? options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))
            : children}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#0077b6]" />
      </div>
      {error ? (
        <span className="mt-1 text-[11px] font-medium text-rose-600">{error}</span>
      ) : hint ? (
        <span className="mt-1 text-[11px] text-slate-400">{hint}</span>
      ) : null}
    </div>
  )
}
