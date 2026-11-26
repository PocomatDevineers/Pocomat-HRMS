import type { UserProfile } from '@/types/profile'

export const mockUserProfile: UserProfile = {
  id: '10000000-0000-0000-0000-000000000001',
  email: 'sneha.gurung@pocomat.com',
  employee_id: 'EMP0001',
  role: 'employee',
  is_active: true,
  must_change_password: false,
  password_changed_at: '2026-01-15T08:00:00Z',
  last_login: '2026-11-25T09:30:00Z',
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  profile: {
    first_name: 'Sneha',
    last_name: 'Gurung',
    phone: '+977-9800000001',
    designation: 'Full Stack Developer',
    join_date: '2026-01-01',
    end_date: null,
    notes: '',
  },
  departments: [
    {
      id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
      department_id: '11111111-1111-1111-1111-111111111111',
      department_name: 'Development',
      department_code: 'DEV',
      is_manager: false,
      start_date: '2026-01-01',
      end_date: null,
    },
  ],
}

export const mockAdminProfile: UserProfile = {
  id: '00000000-0000-0000-0000-000000000001',
  email: 'mamata@pocomat.com',
  employee_id: 'EMP0000',
  role: 'admin',
  is_active: true,
  must_change_password: false,
  password_changed_at: '2026-01-10T08:00:00Z',
  last_login: '2026-11-25T10:00:00Z',
  created_at: '2025-12-01T00:00:00Z',
  updated_at: '2026-11-01T00:00:00Z',
  profile: {
    first_name: 'Mamata',
    last_name: 'Thapa',
    phone: '+977-9800000000',
    designation: 'HR Administrator',
    join_date: '2025-12-01',
    end_date: null,
    notes: '',
  },
  departments: [],
}
