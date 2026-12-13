import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { formatCurrency } from '../../lib/utils'
import { PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, ConfirmDialog, Modal, PageHeader, StatCard } from '../../components/ui'
import { CommonButton, DataTable, InputField } from '../../components/common'

export function SuppliersPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState({ name: '', contact: '' })
  const [saving, setSaving] = useState(false)

  // Archive dialog
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [processing, setProcessing] = useState(false)

  const { data: suppliers = [], isLoading, isFetching, error } = useQuery({
    queryKey: ['suppliers_all'],
    queryFn: async () => {
      const { data, error } = await supabase.from('suppliers').select('*').order('name')
      if (error) throw error
      return data ?? []
    },
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return suppliers.filter((s) => {
      const activeMatch = showArchived ? s.is_active === false : s.is_active !== false
      const searchMatch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        (s.contact ?? '').toLowerCase().includes(q)
      return activeMatch && searchMatch
    })
  }, [suppliers, search, showArchived])

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, page, pageSize])

  const activeCount = useMemo(
    () => suppliers.filter((s) => s.is_active !== false).length,
    [suppliers]
  )
  const totalBalance = useMemo(
    () => suppliers.reduce((acc, s) => acc + Number(s.balance), 0),
    [suppliers]
  )

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['suppliers_all'] })
    queryClient.invalidateQueries({ queryKey: ['suppliers'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const openAdd = () => {
    setEditTarget(null)
    setForm({ name: '', contact: '' })
    setModalOpen(true)
  }

  const openEdit = (row) => {
    setEditTarget(row)
    setForm({ name: row.name, contact: row.contact })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const cleanName = form.name.trim().toUpperCase()
    const cleanContact = form.contact.trim()
    if (!cleanName || !cleanContact) {
      toast.error('Please enter supplier name and contact number.')
      return
    }
    setSaving(true)
    try {
      if (editTarget) {
        const { error } = await supabase
          .from('suppliers')
          .update({ name: cleanName, contact: cleanContact })
          .eq('id', editTarget.id)
        if (error) {
          toast.error(
            error.code === '23505' ? `Supplier "${cleanName}" already exists.` : error.message
          )
          return
        }
        toast.success(`Updated supplier "${cleanName}"`)
      } else {
        const { error } = await supabase
          .from('suppliers')
          .insert({ name: cleanName, contact: cleanContact, balance: 0, is_active: true })
        if (error) {
          toast.error(
            error.code === '23505' ? `Supplier "${cleanName}" already exists.` : error.message
          )
          return
        }
        toast.success(`Added supplier "${cleanName}"`)
      }
      setModalOpen(false)
      invalidateAll()
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (row, nextActive) => {
    setProcessing(true)
    try {
      const { error } = await supabase
        .from('suppliers')
        .update({ is_active: nextActive })
        .eq('id', row.id)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success(
        nextActive
          ? `Restored "${row.name}" — now visible in dropdowns.`
          : `Removed "${row.name}" from dropdowns (past records preserved).`
      )
      setArchiveTarget(null)
      invalidateAll()
    } finally {
      setProcessing(false)
    }
  }

  const columns = [
    { key: 'name', label: 'Supplier Name', className: 'font-bold text-slate-900' },
    { key: 'contact', label: 'Contact', className: 'text-slate-600' },
    {
      key: 'balance',
      label: 'Pending Balance',
      align: 'right',
      className: 'font-bold text-slate-900',
      render: (r) => formatCurrency(Number(r.balance)),
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (r) =>
        r.is_active === false ? (
          <Badge tone="slate">Removed</Badge>
        ) : (
          <Badge tone="emerald">Active</Badge>
        ),
    },
    {
      key: 'action',
      label: 'Action',
      align: 'right',
      render: (r) => (
        <div className="inline-flex items-center gap-1">
          <CommonButton
            variant="iconBrand"
            size="icon"
            icon={Pencil}
            title="Edit supplier"
            onClick={() => openEdit(r)}
          />
          {r.is_active === false ? (
            <CommonButton
              variant="iconBrand"
              size="icon"
              icon={RotateCcw}
              title="Restore supplier"
              onClick={() => handleToggleActive(r, true)}
            />
          ) : (
            <CommonButton
              variant="iconDanger"
              size="icon"
              icon={Trash2}
              title="Remove from dropdowns"
              onClick={() => setArchiveTarget(r)}
            />
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers Master"
        subtitle="Manage suppliers • Removed suppliers hide from dropdowns while keeping past history safe"
        action={
          <CommonButton icon={Plus} onClick={openAdd}>
            Add Supplier
          </CommonButton>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Active Suppliers" value={String(activeCount)} tone="brand" />
        <StatCard label="Total Pending Payable" value={formatCurrency(totalBalance)} tone="amber" />
        <StatCard label="Removed Suppliers" value={String(suppliers.length - activeCount)} />
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <InputField
            className="w-full sm:max-w-xs"
            label="Search Supplier"
            icon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search by name or contact..."
          />
          <div className="flex items-center gap-2">
            <CommonButton
              variant={!showArchived ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setShowArchived(false)
                setPage(1)
              }}
            >
              Active ({activeCount})
            </CommonButton>
            <CommonButton
              variant={showArchived ? 'primary' : 'secondary'}
              size="sm"
              onClick={() => {
                setShowArchived(true)
                setPage(1)
              }}
            >
              Removed ({suppliers.length - activeCount})
            </CommonButton>
          </div>
        </div>
      </Card>

      <DataTable
        title={`${showArchived ? 'Removed' : 'Active'} Suppliers (${filtered.length})`}
        columns={columns}
        data={paginated}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage={showArchived ? 'No removed suppliers.' : 'No suppliers found.'}
        page={page}
        totalCount={filtered.length}
        pageSize={pageSize}
        onPageChange={setPage}
        onPageSizeChange={(next) => {
          setPageSize(next)
          setPage(1)
        }}
      />

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editTarget ? 'Edit Supplier' : 'Add New Supplier'}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <InputField
            label="Supplier Name"
            required
            hint="Stored in UPPERCASE automatically"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. PATEL AGRO"
            autoFocus
          />
          <InputField
            label="Contact Number"
            required
            value={form.contact}
            onChange={(e) => setForm((p) => ({ ...p, contact: e.target.value }))}
            placeholder="e.g. 9876543210"
          />
          <div className="flex justify-end gap-2 pt-2">
            <CommonButton variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </CommonButton>
            <CommonButton type="submit" icon={Save} loading={saving} loadingText="Saving...">
              {editTarget ? 'Update Supplier' : 'Add Supplier'}
            </CommonButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => handleToggleActive(archiveTarget, false)}
        title="Remove Supplier?"
        variant="danger"
        confirmLabel="Remove"
        loading={processing}
        description={
          archiveTarget && (
            <p>
              <strong>{archiveTarget.name}</strong> will be hidden from all dropdowns.
              Existing purchase, medical &amp; repayment records remain completely safe,
              and you can restore it anytime from the <strong>Removed</strong> tab.
            </p>
          )
        }
      />
    </div>
  )
}
