import { useEffect, useRef, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { cn } from '../../lib/utils'

function isoToDisplay(iso) {
  if (!iso || typeof iso !== 'string') return ''
  const [y, m, d] = iso.split('-')
  if (!y || !m || !d) return ''
  return `${d.padStart(2, '0')}-${m.padStart(2, '0')}-${y}`
}

function displayToIso(display) {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(display)
  if (!match) return null
  const day = Number(match[1])
  const month = Number(match[2])
  const year = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31 || year < 1900 || year > 2100) {
    return null
  }
  const dt = new Date(year, month - 1, day)
  if (
    dt.getFullYear() !== year ||
    dt.getMonth() !== month - 1 ||
    dt.getDate() !== day
  ) {
    return null
  }
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

/**
 * Custom date input that ALWAYS displays and accepts DD-MM-YYYY
 * regardless of the user's browser/OS locale, while keeping
 * value / onChange in standard ISO YYYY-MM-DD format.
 */
export function DateField({
  label,
  required = false,
  hint,
  error,
  value = '',
  onChange,
  disabled = false,
  readOnly = false,
  className,
  inputClassName,
  name,
  id,
  min,
  max,
}) {
  const [text, setText] = useState(() => isoToDisplay(value))
  const hiddenPickerRef = useRef(null)

  useEffect(() => {
    setText(isoToDisplay(value))
  }, [value])

  const emitIso = (iso) => {
    if (!onChange) return
    onChange({ target: { value: iso, name, id } })
  }

  const handleTextChange = (e) => {
    const digits = e.target.value.replace(/\D/g, '').slice(0, 8)
    let formatted = digits
    if (digits.length > 4) {
      formatted = `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`
    } else if (digits.length > 2) {
      formatted = `${digits.slice(0, 2)}-${digits.slice(2)}`
    }
    setText(formatted)

    if (formatted.length === 10) {
      const iso = displayToIso(formatted)
      if (iso) {
        emitIso(iso)
      }
    } else if (formatted.length === 0) {
      emitIso('')
    }
  }

  const handleBlur = () => {
    if (!text) return
    const iso = displayToIso(text)
    if (!iso) {
      // Revert to last valid ISO date on blur
      setText(isoToDisplay(value))
    }
  }

  const openPicker = () => {
    if (disabled || readOnly) return
    const el = hiddenPickerRef.current
    if (!el) return
    if (typeof el.showPicker === 'function') {
      try {
        el.showPicker()
      } catch {
        el.click()
      }
    } else {
      el.focus()
      el.click()
    }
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
        <input
          type="text"
          inputMode="numeric"
          id={id}
          name={name}
          value={text}
          onChange={handleTextChange}
          onBlur={handleBlur}
          placeholder="DD-MM-YYYY"
          disabled={disabled}
          readOnly={readOnly}
          maxLength={10}
          className={cn(
            'tabular-nums h-11 w-full rounded-xl border border-[#cfe3f0] bg-white pl-3.5 pr-10 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-[#0099DB] focus:ring-3 focus:ring-[#0099DB]/15 disabled:bg-slate-100/80 disabled:text-slate-500',
            error && 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15',
            inputClassName
          )}
        />
        <button
          type="button"
          onClick={openPicker}
          disabled={disabled || readOnly}
          aria-label="Open calendar"
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-[#0077b6] transition hover:bg-[#e8f4fb] disabled:opacity-40"
        >
          <CalendarDays className="h-4 w-4" />
        </button>
        {/* Hidden native date picker anchored for showPicker() */}
        <input
          ref={hiddenPickerRef}
          type="date"
          tabIndex={-1}
          aria-hidden="true"
          value={value || ''}
          min={min}
          max={max}
          onChange={(e) => {
            if (e.target.value) {
              setText(isoToDisplay(e.target.value))
              emitIso(e.target.value)
            }
          }}
          className="pointer-events-none absolute inset-0 h-0 w-0 opacity-0"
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
