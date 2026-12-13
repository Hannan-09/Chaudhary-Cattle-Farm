import { AlertCircle, Loader2 } from 'lucide-react'
import { cn } from '../../lib/utils'
import { Card, EmptyState, Pagination } from '../ui'

export function DataTable({
  title,
  columns,
  data = [],
  rowKey = 'id',
  loading = false,
  fetching = false,
  error = null,
  emptyMessage = 'No records found.',
  page,
  totalCount,
  pageSize,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions,
  headerRight,
  footerRow,
  maxHeightClass,
  skeletonRows = 5,
  className,
}) {
  const showPagination =
    typeof page === 'number' &&
    typeof totalCount === 'number' &&
    typeof pageSize === 'number' &&
    typeof onPageChange === 'function'

  const showRefetchOverlay = fetching && !loading && data.length > 0

  return (
    <Card className={cn('relative overflow-hidden', className)}>
      {(title || headerRight || fetching) && (
        <div className="flex items-center justify-between gap-2 border-b border-[#e4f0f7] px-5 py-3.5">
          <div className="flex items-center gap-2">
            {title && (
              <h2 className="text-sm font-bold text-slate-900">{title}</h2>
            )}
            {(loading || fetching) && (
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0099DB]" />
            )}
          </div>
          {headerRight}
        </div>
      )}

      <div
        className={cn(
          'relative overflow-x-auto',
          maxHeightClass && 'overflow-y-auto',
          maxHeightClass
        )}
      >
        {/* Soft overlay spinner when paginating/filtering existing rows */}
        {showRefetchOverlay && (
          <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-white/60 backdrop-blur-[1px]">
            <div className="flex items-center gap-2 rounded-full border border-[#cfe3f0] bg-white px-4 py-1.5 text-xs font-semibold text-[#005f93] shadow-sm">
              <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0099DB]" />
              Updating...
            </div>
          </div>
        )}

        <table className="w-full text-left text-sm">
          <thead
            className={cn(
              maxHeightClass && 'sticky top-0 z-10',
              'brand-btn-gradient text-xs font-bold uppercase tracking-wider text-white'
            )}
          >
            <tr>
              {columns.map((col) => (
                <th
                  key={col.key}
                  className={cn(
                    'whitespace-nowrap px-4 py-3',
                    col.align === 'right' && 'text-right',
                    col.align === 'center' && 'text-center',
                    col.headerClassName
                  )}
                >
                  {col.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#edf4f9]">
            {loading ? (
              Array.from({ length: skeletonRows }).map((_, rIdx) => (
                <tr key={`skeleton-${rIdx}`} className="animate-pulse">
                  {columns.map((col, cIdx) => (
                    <td
                      key={`${col.key}-${cIdx}`}
                      className={cn(
                        'px-4 py-3',
                        col.align === 'right' && 'text-right',
                        col.align === 'center' && 'text-center'
                      )}
                    >
                      <div
                        className={cn(
                          'h-3.5 rounded-md bg-slate-200/80',
                          col.align === 'right' && 'ml-auto',
                          col.align === 'center' && 'mx-auto',
                          cIdx % 3 === 0 ? 'w-20' : cIdx % 3 === 1 ? 'w-28' : 'w-14'
                        )}
                      />
                    </td>
                  ))}
                </tr>
              ))
            ) : error ? (
              <tr>
                <td colSpan={columns.length} className="px-4 py-10 text-center">
                  <div className="inline-flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                    <AlertCircle className="h-4 w-4 shrink-0" />
                    {error instanceof Error ? error.message : String(error)}
                  </div>
                </td>
              </tr>
            ) : data.length === 0 ? (
              <tr>
                <td colSpan={columns.length}>
                  <EmptyState message={emptyMessage} />
                </td>
              </tr>
            ) : (
              data.map((row, idx) => {
                const key =
                  typeof rowKey === 'function'
                    ? rowKey(row, idx)
                    : row[rowKey] ?? idx
                return (
                  <tr
                    key={key}
                    className="transition-colors hover:bg-[#f4f9fd]"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-2.5',
                          col.align === 'right' && 'text-right',
                          col.align === 'center' && 'text-center',
                          col.className
                        )}
                      >
                        {col.render ? col.render(row, idx) : row[col.key]}
                      </td>
                    ))}
                  </tr>
                )
              })
            )}
            {footerRow && !loading && !error && data.length > 0 && footerRow}
          </tbody>
        </table>
      </div>

      {showPagination && (
        <Pagination
          page={page}
          totalCount={totalCount}
          pageSize={pageSize}
          onPageChange={onPageChange}
          onPageSizeChange={onPageSizeChange}
          pageSizeOptions={pageSizeOptions}
        />
      )}
    </Card>
  )
}
