import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Database, Download, Pencil, Plus, RotateCcw, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { supabase } from '../../lib/supabase'
import { getTodayISO } from '../../lib/utils'
import { Badge, Card, Modal, PageHeader } from '../../components/ui'
import { CommonButton, DataTable, FormButtonSlot, InputField } from '../../components/common'

export function SettingsPage() {
  const queryClient = useQueryClient()
  const [newCode, setNewCode] = useState('')
  const [newLabel, setNewLabel] = useState('')
  const [savingCode, setSavingCode] = useState(false)

  const [editTarget, setEditTarget] = useState(null)
  const [updatingCode, setUpdatingCode] = useState(false)
  const [backingUp, setBackingUp] = useState(false)

  const { data: dairyCodes = [], isLoading, isFetching, error } = useQuery({
    queryKey: ['dairy_codes_all'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('dairy_codes')
        .select('*')
        .order('code')
      if (error) throw error
      return data ?? []
    },
  })

  const invalidateCodes = () => {
    queryClient.invalidateQueries({ queryKey: ['dairy_codes_all'] })
    queryClient.invalidateQueries({ queryKey: ['dairy_codes'] })
    queryClient.invalidateQueries({ queryKey: ['dashboard'] })
  }

  const handleAddCode = async (e) => {
    e.preventDefault()
    const cleanCode = newCode.trim()
    const cleanLabel = newLabel.trim() || `Dairy ${cleanCode}`
    if (!cleanCode) {
      toast.error('Please enter dairy code.')
      return
    }
    setSavingCode(true)
    try {
      const { error } = await supabase
        .from('dairy_codes')
        .insert({ code: cleanCode, label: cleanLabel, is_active: true })
      if (error) {
        toast.error(error.code === '23505' ? `Code "${cleanCode}" already exists.` : error.message)
        return
      }
      toast.success(`Added dairy code "${cleanCode}"!`)
      setNewCode('')
      setNewLabel('')
      invalidateCodes()
    } finally {
      setSavingCode(false)
    }
  }

  const handleUpdateCode = async (e) => {
    e.preventDefault()
    if (!editTarget || !editTarget.label.trim()) return
    setUpdatingCode(true)
    try {
      const { error } = await supabase
        .from('dairy_codes')
        .update({ label: editTarget.label.trim() })
        .eq('code', editTarget.code)
      if (error) {
        toast.error(error.message)
        return
      }
      toast.success('Dairy code updated!')
      setEditTarget(null)
      invalidateCodes()
    } finally {
      setUpdatingCode(false)
    }
  }

  const toggleActiveCode = async (row, nextActive) => {
    const { error } = await supabase
      .from('dairy_codes')
      .update({ is_active: nextActive })
      .eq('code', row.code)
    if (error) {
      toast.error(error.message)
      return
    }
    toast.success(nextActive ? `Activated ${row.code}` : `Archived ${row.code}`)
    invalidateCodes()
  }

  const handleFullBackup = async () => {
    setBackingUp(true)
    try {
      const tables = [
        'dairy_codes',
        'milk',
        'foods',
        'suppliers',
        'food_purchases',
        'food_usages',
        'medical_records',
        'supplier_repayments',
        'animal_breeds',
        'lactation_states',
        'animals',
        'animal_health_events',
        'animal_breeding_events',
        'expense_categories',
        'general_expenses',
      ]

      const snapshot = {
        exported_at: new Date().toISOString(),
        app: 'Chaudhary Cattle Farm',
        tables: {},
      }

      for (const tbl of tables) {
        const { data, error } = await supabase.from(tbl).select('*')
        if (!error) {
          snapshot.tables[tbl] = data ?? []
        }
      }

      const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
        type: 'application/json;charset=utf-8;',
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.setAttribute('download', `Chaudhary-Cattle-Farm-Backup-${getTodayISO()}.json`)
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)
      toast.success('Full farm backup downloaded!')
    } finally {
      setBackingUp(false)
    }
  }

  const columns = [
    { key: 'code', label: 'Dairy Code', className: 'font-extrabold text-[#005f93]' },
    { key: 'label', label: 'Label', className: 'font-semibold text-slate-900' },
    {
      key: 'is_active',
      label: 'Status',
      render: (r) =>
        r.is_active ? <Badge tone="emerald">Active</Badge> : <Badge tone="slate">Archived</Badge>,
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
            title="Edit label"
            onClick={() => setEditTarget({ code: r.code, label: r.label })}
          />
          {r.is_active ? (
            <CommonButton
              variant="iconDanger"
              size="icon"
              icon={Trash2}
              title="Archive code"
              onClick={() => toggleActiveCode(r, false)}
            />
          ) : (
            <CommonButton
              variant="iconBrand"
              size="icon"
              icon={RotateCcw}
              title="Restore code"
              onClick={() => toggleActiveCode(r, true)}
            />
          )}
        </div>
      ),
    },
  ]

  return (
    <div className="space-y-5">
      <PageHeader
        title="Farm Settings & Backup"
        subtitle="Manage dairy collection codes and export full farm backups"
      />

      {/* 1-Click Full Backup Card */}
      <Card className="flex flex-col items-start justify-between gap-4 p-5 sm:flex-row sm:items-center">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-[#e0f4fd] p-2.5 text-[#0077b6]">
            <Database className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              1-Click Full Farm Data Backup (JSON)
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              Exports all milk slips, feed stock, suppliers, medical, repayments, animals, and expenses into one safe backup file.
            </p>
          </div>
        </div>
        <CommonButton
          icon={Download}
          onClick={handleFullBackup}
          loading={backingUp}
          loadingText="Exporting..."
        >
          Download Backup
        </CommonButton>
      </Card>

      {/* Dairy Codes Manager */}
      <Card className="p-5">
        <h2 className="mb-4 text-sm font-bold text-slate-900">Add Dairy Collection Code</h2>
        <form onSubmit={handleAddCode} className="grid grid-cols-1 items-start gap-4 sm:grid-cols-3">
          <InputField
            label="Dairy Code"
            required
            value={newCode}
            onChange={(e) => setNewCode(e.target.value)}
            placeholder="e.g. 0912"
          />
          <InputField
            label="Label / Name"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="e.g. Dairy 0912"
          />
          <FormButtonSlot>
            <CommonButton
              type="submit"
              icon={Plus}
              loading={savingCode}
              loadingText="Adding..."
              className="w-full"
            >
              Add Dairy Code
            </CommonButton>
          </FormButtonSlot>
        </form>
      </Card>

      <DataTable
        title={`Dairy Codes (${dairyCodes.length})`}
        columns={columns}
        data={dairyCodes}
        rowKey="code"
        loading={isLoading}
        fetching={isFetching}
        error={error}
        emptyMessage="No dairy codes found."
      />

      <Modal
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit Dairy Code Label"
        maxWidth="max-w-sm"
      >
        {editTarget && (
          <form onSubmit={handleUpdateCode} className="space-y-4">
            <InputField label="Dairy Code" value={editTarget.code} disabled readOnly />
            <InputField
              label="Label"
              required
              value={editTarget.label}
              onChange={(e) => setEditTarget((p) => ({ ...p, label: e.target.value }))}
            />
            <div className="flex justify-end gap-2 pt-2">
              <CommonButton variant="secondary" onClick={() => setEditTarget(null)}>
                Cancel
              </CommonButton>
              <CommonButton type="submit" icon={Save} loading={updatingCode} loadingText="Saving...">
                Save
              </CommonButton>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}
