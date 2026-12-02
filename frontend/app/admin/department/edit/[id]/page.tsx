import Link from 'next/link'
import { notFound } from 'next/navigation'
import DepartmentForm from '@/components/department/DepartmentForm'
import { mockDepartments } from '@/mocks/departmentMockApi'

export const instant = false

export default async function EditDepartmentPage(
  props: PageProps<'/admin/department/edit/[id]'>,
) {
  const { id } = await props.params

  // TODO: replace with getDepartmentById(token, id) when auth is wired
  const dept = mockDepartments.find((d) => d.id === id)
  if (!dept) notFound()

  const token = '' // TODO: get from session/cookies

  return (
    <div className="p-6 md:p-8 max-w-2xl">
      <Link
        href="/admin/department"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary mb-6 transition-colors"
      >
        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
          <path d="M19 12H5M12 5l-7 7 7 7" />
        </svg>
        Back to Departments
      </Link>

      <div className="bg-card border border-border rounded-2xl shadow-sm p-6">
        <div className="mb-6">
          <h1 className="text-xl font-bold text-foreground">Edit Department</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Update information for <span className="font-semibold text-foreground">{dept.name}</span>
          </p>
        </div>
        <DepartmentForm token={token} existing={dept} />
      </div>
    </div>
  )
}
