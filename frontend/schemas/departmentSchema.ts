// Validation schema for department forms
// Create department form (defines the fields to be included in create department form)
export interface CreateDepartmentFormValues {
  name: string        // max 120 chars, unique (case-insensitive)
  code: string        // max 32 chars, unique (case-insensitive), uppercased 
  description: string // optional, defaults to ""
}

export const createDepartmentDefaults: CreateDepartmentFormValues = {
  name: '',
  code: '',
  description: '',
}

//helps receive information entered by user and checks error
export function validateCreateDepartment(values: CreateDepartmentFormValues) {
  const errors: Partial<Record<keyof CreateDepartmentFormValues, string>> = {}

  if (!values.name.trim()) {
    errors.name = 'Department name is required.'
  } else if (values.name.trim().length > 120) {
    errors.name = 'Name must be 120 characters or fewer.'
  }

  if (!values.code.trim()) {
    errors.code = 'Department code is required.'
  } else if (values.code.trim().length > 32) {
    errors.code = 'Code must be 32 characters or fewer.'
  }

  return errors
}

// Update department form 
export interface UpdateDepartmentFormValues {
  name?: string
  code?: string
  description?: string
}

//validates values of update forms
export function validateUpdateDepartment(values: UpdateDepartmentFormValues) {
  const errors: Partial<Record<keyof UpdateDepartmentFormValues, string>> = {}

  if (values.name !== undefined) {
    if (!values.name.trim()) errors.name = 'Name cannot be blank.'
    else if (values.name.trim().length > 120) errors.name = 'Name must be 120 characters or fewer.'
  }

  if (values.code !== undefined) {
    if (!values.code.trim()) errors.code = 'Code cannot be blank.'
    else if (values.code.trim().length > 32) errors.code = 'Code must be 32 characters or fewer.'
  }

  return errors
}

// Add member form 
//for assignment of departments to employees
export interface AddMemberFormValues {
  user_id: string
  is_manager: boolean
  start_date: string   // ISO date string YYYY-MM-DD
  reason: string
}

export const addMemberDefaults: AddMemberFormValues = {
  user_id: '',
  is_manager: false,
  start_date: '',
  reason: '',
}

export function validateAddMember(values: AddMemberFormValues) {
  const errors: Partial<Record<keyof AddMemberFormValues, string>> = {}

  if (!values.user_id) {
    errors.user_id = 'Please select a user.'
  }

  if (values.start_date) {
    const d = new Date(values.start_date)
    if (isNaN(d.getTime())) errors.start_date = 'Invalid date.'
  }

  return errors
}

// Close membership form
//to remove/transfer employee from the department
export interface CloseMembershipFormValues {
  end_date: string
  reason: string
}

export const closeMembershipDefaults: CloseMembershipFormValues = {
  end_date: '',
  reason: '',
}

export function validateCloseMembership(values: CloseMembershipFormValues) {
  const errors: Partial<Record<keyof CloseMembershipFormValues, string>> = {}

  if (values.end_date) {
    const d = new Date(values.end_date)
    if (isNaN(d.getTime())) errors.end_date = 'Invalid date.'
  }

  return errors
}
