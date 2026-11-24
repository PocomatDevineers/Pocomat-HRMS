import DepartmentListClient from './DepartmentListClient'

export default function EmployeeDepartmentsPage() {
  return (
    <div className="p-6 md:p-8 max-w-4xl">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">Departments</h1>
        <p className="text-sm text-muted-foreground mt-1">
          Explore different departments in our organization
        </p>
      </div>

      <DepartmentListClient />
    </div>
  )
}
