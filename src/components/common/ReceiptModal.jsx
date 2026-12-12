import { CheckCircle2, X } from 'lucide-react'
import { cn } from '../../lib/utils'
import { CommonButton } from './CommonButton'

export function ReceiptModal({
  open,
  onClose,
  onConfirm,
  slipType = 'RECEIPT SLIP',
  title = 'Confirm Entry',
  subtitle,
  badge,
  metaRows = [],
  detailRows = [],
  totalLabel = 'Total Amount',
  totalValue,
  totalTone = 'brand',
  confirmLabel = 'Confirm & Save',
  loading = false,
}) {
  if (!open) return null

  const totalToneClasses = {
    brand: 'bg-[#eef7fc] border-[#0099DB] text-[#005f93]',
    emerald: 'bg-emerald-50 border-emerald-500 text-emerald-800',
    amber: 'bg-[#fef9c3]/70 border-[#facc15] text-slate-900',
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-[2px]">
      <div className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-white shadow-2xl shadow-[#00446b]/30">
        {/* Branded Receipt Header */}
        <div className="brand-gradient relative px-6 pb-5 pt-5 text-center text-white">
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="absolute right-3.5 top-3.5 rounded-full bg-white/15 p-1.5 text-white/90 transition hover:bg-white/25 disabled:opacity-50"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>

          <img
            src="/chaudhary_logo_new.png"
            alt="Chaudhary Cattle Farm"
            className="mx-auto h-14 w-auto object-contain drop-shadow-[0_2px_8px_rgba(255,255,255,0.45)]"
          />

          <div className="mt-2 flex items-center justify-center gap-2">
            <span className="inline-flex items-center rounded-full bg-[#FFE119] px-2.5 py-0.5 text-[10px] font-extrabold tracking-widest text-[#005f93]">
              {slipType}
            </span>
          </div>

          <h3 className="mt-2 text-lg font-extrabold tracking-tight">{title}</h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-white/80">{subtitle}</p>
          )}
        </div>

        {/* Receipt Body */}
        <div className="relative bg-white px-6 pb-6 pt-5">
          {/* Meta Info (Code / Date / Shift) */}
          {(metaRows.length > 0 || badge) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pb-4">
              <div className="space-y-1 text-xs">
                {metaRows.map((row) => (
                  <p key={row.label} className="text-slate-500">
                    {row.label}:{' '}
                    <span className="font-bold text-slate-900">{row.value}</span>
                  </p>
                ))}
              </div>
              {badge && <div>{badge}</div>}
            </div>
          )}

          {/* Perforated Ticket Divider with Side Notches */}
          <div className="relative -mx-6 my-1 flex items-center">
            <span className="h-5 w-2.5 rounded-r-full bg-slate-900/15" />
            <div className="flex-1 border-t-2 border-dashed border-[#cfe3f0]" />
            <span className="h-5 w-2.5 rounded-l-full bg-slate-900/15" />
          </div>

          {/* Line Items */}
          <div className="space-y-2.5 py-4">
            {detailRows.map((row) => (
              <div
                key={row.label}
                className="flex items-center justify-between text-sm"
              >
                <span className="font-medium text-slate-500">{row.label}</span>
                <span
                  className={cn(
                    'tabular-nums font-bold text-slate-900',
                    row.valueClassName
                  )}
                >
                  {row.value}
                </span>
              </div>
            ))}
          </div>

          {/* Highlighted Total Box */}
          <div
            className={cn(
              'flex items-center justify-between rounded-2xl border-l-4 px-4 py-3.5',
              totalToneClasses[totalTone] || totalToneClasses.brand
            )}
          >
            <span className="text-xs font-extrabold uppercase tracking-wider opacity-80">
              {totalLabel}
            </span>
            <span className="tabular-nums text-xl font-extrabold">
              {totalValue}
            </span>
          </div>

          {/* Action Buttons */}
          <div className="mt-5 grid grid-cols-2 gap-2.5">
            <CommonButton
              variant="secondary"
              onClick={onClose}
              disabled={loading}
              className="w-full"
            >
              Cancel
            </CommonButton>
            <CommonButton
              onClick={onConfirm}
              loading={loading}
              loadingText="Saving..."
              icon={CheckCircle2}
              className="w-full font-bold"
            >
              {confirmLabel}
            </CommonButton>
          </div>
        </div>
      </div>
    </div>
  )
}
