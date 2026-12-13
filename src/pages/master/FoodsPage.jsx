import { useMemo, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Pencil, Plus, RotateCcw, Save, Search, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { formatNumber } from '../../lib/utils'
import { PAGE_SIZE } from '../../lib/constants'
import { Badge, Card, ConfirmDialog, Modal, PageHeader, StatCard } from '../../components/ui'
import { CommonButton, DataTable, InputField } from '../../components/common'

export function FoodsPage() {
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [showArchived, setShowArchived] = useState(false)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(PAGE_SIZE)

  // Add / Edit modal
  const [modalOpen, setModalOpen] = useState(false)
  const [editTarget, setEditTarget] = useState(null)
  const [form, setForm] = useState({ name: '', unit: '' })
  const [saving, setSaving] = useState(false)

  // Archive / Restore dialog
  const [archiveTarget, setArchiveTarget] = useState(null)
  const [processing, setProcessing] = useState(false)

  const { data: foods = [], isLoading, isFetching, error } = useQuery({
    queryKey: ['foods_all'],
    queryFn: async () => {
      const { data, error } = await supabase.from('foods').select('*').order('name')
      if (error) throw error
      return data ?? []
    },
  })

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    return foods.filter((f) => {
      const activeMatch = showArchived ? f.is_active === false : f.is_active !== false
      const searchMatch = !q || f.name.toLowerCase().includes(q) || f.unit.toLowerCase().includes(q)
      return activeMatch && searchMatch
    })
  }, [foods, search, showArchived])

  const paginated = useMemo(() => {
    const start = (page - 1) * pageSize
    return filtered.slice(start, start + pageSize)
  }, [filtered, page, pageSize])

  const activeCount = useMemo(() => foods.filter((f) => f.is_active !== false).length, [foods])
  const lowStockCount = useMemo(
    () => foods.filter((f) => f.is_active !== false && Number(f.stock) < 50).length,
    [foods]
  )

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ['foods_all'] })
    queryClient.invalidateQueries({ queryKey: ['foods'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const openAdd = () => {
    setEditTarget(null)
    setForm({ name: '', unit: '' })
    setModalOpen(true)
  }

  const openEdit = (row) => {
    setEditTarget(row)
    setForm({ name: row.name, unit: row.unit })
    setModalOpen(true)
  }

  const handleSave = async (e) => {
    e.preventDefault()
    const cleanName = form.name.trim().toUpperCase()
    const cleanUnit = form.unit.trim().toUpperCase()
    if (!cleanName || !cleanUnit) {
      toast.error('Please enter both food name and unit.')
      return
    }
    setSaving(true)
    try {
      if (editTarget) {
        const { error } = await supabase
          .from('foods')
          .update({ name: cleanName, unit: cleanUnit })
          .eq('id', editTarget.id)
        if (error) {
          toast.error(error.code === '23505' ? `Food "${cleanName}" already exists.` : error.message)
          return
        }
        toast.success(`Updated food "${cleanName}"`)
      } else {
        const { error } = await supabase
          .from('foods')
          .insert({ name: cleanName, unit: cleanUnit, stock: 0, is_active: true })
        if (error) {
          toast.error(error.code === '23505' ? `Food "${cleanName}" already exists.` : error.message)
          return
        }
        toast.success(`Added food "${cleanName}"`)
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
        .from('foods')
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
    {
      key: 'name',
      label: 'Food Name',
      className: 'font-bold text-slate-900',
    },
    {
      key: 'unit',
      label: 'Unit',
      render: (r) => <Badge tone="sky">{r.unit}</Badge>,
    },
    {
      key: 'stock',
      label: 'Current Stock',
      align: 'right',
      className: 'font-semibold text-slate-900',
      render: (r) => `${formatNumber(r.stock)} ${r.unit}`,
    },
    {
      key: 'status',
      label: 'Stock Status',
      align: 'center',
      render: (r) => {
        if (r.is_active === false) return <Badge tone="slate">Removed</Badge>
        const s = Number(r.stock)
        return s <= 0 ? (
          <Badge tone="rose">Out</Badge>
        ) : s < 50 ? (
          <Badge tone="amber">Low</Badge>
        ) : (
          <Badge tone="emerald">In Stock</Badge>
        )
      },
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
            title="Edit food"
            onClick={() => openEdit(r)}
          />
          {r.is_active === false ? (
            <CommonButton
              variant="iconBrand"
              size="icon"
              icon={RotateCcw}
              title="Restore food"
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
        title="Foods Master"
        subtitle="Manage feed items • Removed items hide from dropdowns while keeping past history safe"
        action={
          <CommonButton icon={Plus} onClick={openAdd}>
            Add Food
          </CommonButton>
        }
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard label="Active Foods" value={String(activeCount)} tone="brand" />
        <StatCard label="Low / Out of Stock" value={String(lowStockCount)} tone="amber" />
        <StatCard
          label="Removed Items"
          value={String(foods.length - activeCount)}
        />
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <InputField
            className="w-full sm:max-w-xs"
            label="Search Food"
            icon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            placeholder="Search by name or unit..."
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
              Removed ({foods.length - activeCount})
            </CommonButton>
          </div>
        </div>
      </Card>

      <DataTable
        title={`${showArchived ? 'Removed' : 'Active'} Foods (${filtered.length})`}
        columns={columns}
        data={paginated}
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage={showArchived ? 'No removed food items.' : 'No food items found.'}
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
        title={editTarget ? 'Edit Food Item' : 'Add New Food Item'}
        maxWidth="max-w-sm"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <InputField
            label="Food Name"
            required
            hint="Stored in UPPERCASE automatically"
            value={form.name}
            onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
            placeholder="e.g. COTTONSEED CAKE"
            autoFocus
          />
          <InputField
            label="Unit"
            required
            hint="e.g. KG, BAG, LITER"
            value={form.unit}
            onChange={(e) => setForm((p) => ({ ...p, unit: e.target.value }))}
            placeholder="e.g. KG"
          />
          <div className="flex justify-end gap-2 pt-2">
            <CommonButton variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </CommonButton>
            <CommonButton type="submit" icon={Save} loading={saving} loadingText="Saving...">
              {editTarget ? 'Update Food' : 'Add Food'}
            </CommonButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(archiveTarget)}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => handleToggleActive(archiveTarget, false)}
        title="Remove Food Item?"
        variant="danger"
        confirmLabel="Remove"
        loading={processing}
        description={
          archiveTarget && (
            <p>
              <strong>{archiveTarget.name}</strong> will be hidden from all dropdowns.
              Existing purchase &amp; usage records will remain completely safe, and you
              can restore it anytime from the <strong>Removed</strong> tab.
            </p>
          )
        }
      />
    </div>
  )
}
