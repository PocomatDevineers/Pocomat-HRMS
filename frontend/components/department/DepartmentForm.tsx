'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import {
  validateCreateDepartment,
  type CreateDepartmentFormValues,
} from '@/schemas/departmentSchema'
import type { Department } from '@/types/department'

// Department head options — in production these come from
// GET /api/departments/:id/members?is_manager=true or GET /api/users
const HEAD_OPTIONS = [
  { id: 'u001', name: 'Rajesh Kumar',  initials: 'RK', color: 'bg-blue-500' },
  { id: 'u002', name: 'Priya Mehta',   initials: 'PM', color: 'bg-purple-500' },
  { id: 'u003', name: 'Amit Sharma',   initials: 'AS', color: 'bg-green-600' },
  { id: 'u004', name: 'Neha Verma',    initials: 'NV', color: 'bg-orange-500' },
  { id: 'u005', name: 'Suresh Nair',   initials: 'SN', color: 'bg-teal-500' },
  { id: 'u006', name: 'Kiran Rao',     initials: 'KR', color: 'bg-red-500' },
]

interface Props {
  token: string
  existing?: Department
  onSuccess?: (dept: Department) => void
}

export default function DepartmentForm({ token, existing, onSuccess }: Props) {
  const router = useRouter()
  const isEdit = !!existing

  const [form, setForm] = useState<CreateDepartmentFormValues>({
    name: existing?.name ?? '',
    code: existing?.code ?? '',
    description: existing?.description ?? '',
  })
  const [headId, setHeadId] = useState(HEAD_OPTIONS[0].id)
  const [status, setStatus] = useState(existing ? existing.is_active : true)
  const [errors, setErrors] = useState<Partial<CreateDepartmentFormValues>>({})
  const [loading, setLoading] = useState(false)
  const [apiError, setApiError] = useState<string | null>(null)

  const selectedHead = HEAD_OPTIONS.find(h => h.id === headId) ?? HEAD_OPTIONS[0]

  function update(key: keyof CreateDepartmentFormValues, value: string) {
    setForm(prev => ({ ...prev, [key]: key === 'code' ? value.toUpperCase() : value }))
    setErrors(prev => ({ ...prev, [key]: undefined }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const errs = validateCreateDepartment(form)
    if (Object.keys(errs).length) { setErrors(errs); return }

    setLoading(true)
    setApiError(null)

    try {
      if (token) {
        // Real API call when auth token is available
        const { createDepartment, updateDepartment } = await import('@/services/departmentService')
        const payload = { name: form.name, code: form.code, description: form.description }
        const dept = isEdit && existing
          ? await updateDepartment(token, existing.id, payload)
          : await createDepartment(token, payload)
        onSuccess?.(dept)
      } else {
        // No token yet — simulate success so the form works during development
        await new Promise(r => setTimeout(r, 400))
      }
      router.push('/admin/department')
    } catch (err: unknown) {
      setApiError(err instanceof Error ? err.message : 'Something went wrong.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {apiError && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {apiError}
        </div>
      )}

      {/* Name + Code */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">
            Department Name <span className="text-red-500">*</span>
          </label>
          <input
            required
            value={form.name}
            onChange={e => update('name', e.target.value)}
            placeholder="e.g. Product Management"
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
          />
          {errors.name && <p className="mt-1 text-xs text-red-500">{errors.name}</p>}
        </div>
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">
            Department Code <span className="text-red-500">*</span>
          </label>
          <input
            required
            value={form.code}
            onChange={e => update('code', e.target.value)}
            placeholder="e.g. PM"
            maxLength={6}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition"
          />
          {errors.code && <p className="mt-1 text-xs text-red-500">{errors.code}</p>}
        </div>
      </div>

      {/* Description */}
      <div>
        <label className="block text-xs font-semibold text-foreground mb-1.5">Description</label>
        <textarea
          rows={3}
          value={form.description}
          onChange={e => update('description', e.target.value)}
          placeholder="Brief description of this department's responsibilities…"
          className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-card text-sm text-foreground placeholder-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition resize-none"
        />
      </div>

      {/* Head + Status */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
        {/* Department Head — real select, not a static display */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">
            Department Head <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            {/* Avatar preview */}
            <div className={`absolute left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full ${selectedHead.color} flex items-center justify-center text-white text-[10px] font-bold pointer-events-none z-10`}>
              {selectedHead.initials}
            </div>
            <select
              required
              value={headId}
              onChange={e => setHeadId(e.target.value)}
              className="w-full pl-11 pr-4 py-2.5 rounded-xl border border-border bg-card text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition appearance-none"
            >
              {HEAD_OPTIONS.map(h => (
                <option key={h.id} value={h.id}>{h.name}</option>
              ))}
            </select>
            <svg className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path d="M6 9l6 6 6-6" />
            </svg>
          </div>
        </div>

        {/* Status toggle */}
        <div>
          <label className="block text-xs font-semibold text-foreground mb-1.5">Status</label>
          <div className="flex items-center gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={status}
              onClick={() => setStatus(!status)}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full transition-colors duration-200 focus:outline-none ${
                status ? 'bg-primary' : 'bg-muted-foreground/40'
              }`}
            >
              <span className={`inline-block h-5 w-5 rounded-full bg-white shadow transform transition-transform duration-200 mt-0.5 ${
                status ? 'translate-x-5' : 'translate-x-0.5'
              }`} />
            </button>
            <span className={`text-sm font-medium ${status ? 'text-primary' : 'text-muted-foreground'}`}>
              {status ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-3 pt-2">
        <button
          type="submit"
          disabled={loading}
          className="px-5 py-2.5 bg-primary hover:bg-primary/90 disabled:opacity-60 text-primary-foreground text-sm font-semibold rounded-xl transition-colors shadow-sm"
        >
          {loading ? 'Saving…' : isEdit ? 'Update Department' : 'Create Department'}
        </button>
        <button
          type="button"
          onClick={() => router.push('/admin/department')}
          className="px-5 py-2.5 rounded-xl border border-border text-sm font-medium text-foreground hover:bg-muted/50 transition-colors"
        >
          Cancel
        </button>
      </div>
    </form>
  )
}
