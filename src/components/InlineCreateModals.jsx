import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { supabase } from '../lib/supabase'
import { Modal } from './ui'
import { CommonButton, InputField } from './common'

export function AddFoodModal({ open, onClose, onCreated }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [unit, setUnit] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanName = name.trim().toUpperCase()
    const cleanUnit = unit.trim().toUpperCase()
    if (!cleanName || !cleanUnit) {
      toast.error('Please enter both food name and unit.')
      return
    }
    setSaving(true)
    try {
      const { data, error } = await supabase
        .from('foods')
        .insert({ name: cleanName, unit: cleanUnit, stock: 0 })
        .select('id')
        .single()
      if (error) {
        if (error.code === '23505') {
          toast.error(`Food "${cleanName}" already exists.`)
        } else {
          toast.error(error.message)
        }
        return
      }
      toast.success(`Added food "${cleanName}"`)
      queryClient.invalidateQueries({ queryKey: ['foods'] })
      setName('')
      setUnit('')
      onCreated?.(data.id)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add New Food Item" maxWidth="max-w-sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <InputField
          label="Food Name"
          required
          hint="Stored in UPPERCASE automatically"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. COTTONSEED CAKE"
          autoFocus
        />
        <InputField
          label="Unit"
          required
          hint="e.g. KG, BAG, LITER"
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          placeholder="e.g. KG"
        />
        <div className="flex justify-end gap-2 pt-2">
          <CommonButton variant="secondary" onClick={onClose}>
            Cancel
          </CommonButton>
          <CommonButton type="submit" loading={saving} loadingText="Saving...">
            Add Food
          </CommonButton>
        </div>
      </form>
    </Modal>
  )
}

export function AddSupplierModal({ open, onClose, onCreated }) {
  const queryClient = useQueryClient()
  const [name, setName] = useState('')
  const [contact, setContact] = useState('')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    const cleanName = name.trim().toUpperCase()
    const cleanContact = contact.trim()
    if (!cleanName || !cleanContact) {
      toast.error('Please enter supplier name and contact.')
      return
    }
    setSaving(true)
    try {
      const { data, error } = await supabase
        .from('suppliers')
        .insert({ name: cleanName, contact: cleanContact, balance: 0 })
        .select('id')
        .single()
      if (error) {
        if (error.code === '23505') {
          toast.error(`Supplier "${cleanName}" already exists.`)
        } else {
          toast.error(error.message)
        }
        return
      }
      toast.success(`Added supplier "${cleanName}"`)
      queryClient.invalidateQueries({ queryKey: ['suppliers'] })
      setName('')
      setContact('')
      onCreated?.(data.id)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title="Add New Supplier" maxWidth="max-w-sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        <InputField
          label="Supplier Name"
          required
          hint="Stored in UPPERCASE automatically"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. PATEL AGRO"
          autoFocus
        />
        <InputField
          label="Contact Number"
          required
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="e.g. 9876543210"
        />
        <div className="flex justify-end gap-2 pt-2">
          <CommonButton variant="secondary" onClick={onClose}>
            Cancel
          </CommonButton>
          <CommonButton type="submit" loading={saving} loadingText="Saving...">
            Add Supplier
          </CommonButton>
        </div>
      </form>
    </Modal>
  )
}
