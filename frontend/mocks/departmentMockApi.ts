
import type { Department, DepartmentMembership } from '@/types/department'

// ── Mock departments ─────────────────────────────────────────────

export const mockDepartments: Department[] = [
  {
    id: '11111111-1111-1111-1111-111111111111',
    name: 'Development',
    code: 'DEV',
    description: 'Responsible for software development, backend, frontend, and application maintenance.',
    is_active: true,
    archived_at: null,
    active_member_count: 3,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '22222222-2222-2222-2222-222222222222',
    name: 'UI/UX',
    code: 'UIUX',
    description: 'Designs user-friendly interfaces and improves user experience across digital products.',
    is_active: true,
    archived_at: null,
    active_member_count: 2,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '33333333-3333-3333-3333-333333333333',
    name: 'SEO',
    code: 'SEO',
    description: 'Improves website visibility, search engine rankings, and organic traffic.',
    is_active: true,
    archived_at: null,
    active_member_count: 2,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: '44444444-4444-4444-4444-444444444444',
    name: 'Content Creation',
    code: 'CONTENT',
    description: 'Creates engaging content for websites, social media, blogs, and marketing campaigns.',
    is_active: true,
    archived_at: null,
    active_member_count: 2,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
]

// ── Mock memberships ─────────────────────────────────────────────
// Development department members

export const mockMemberships: DepartmentMembership[] = [
  {
    id: 'aaaaaaa1-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    department_id: '11111111-1111-1111-1111-111111111111',
    user: {
      id: '10000000-0000-0000-0000-000000000001',
      email: 'sneha.gurung@pocomat.com',
      employee_id: 'EMP0001',
      role: 'employee',
      is_active: true,
      first_name: 'Sneha',
      last_name: 'Gurung',
    },
    is_manager: false,
    start_date: '2026-01-01',
    end_date: null,
    is_open: true,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'aaaaaaa2-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    department_id: '11111111-1111-1111-1111-111111111111',
    user: {
      id: '10000000-0000-0000-0000-000000000002',
      email: 'mamta.thapa@pocomat.com',
      employee_id: 'EMP0002',
      role: 'employee',
      is_active: true,
      first_name: 'Mamta',
      last_name: 'Thapa',
    },
    is_manager: false,
    start_date: '2026-01-05',
    end_date: null,
    is_open: true,
    created_at: '2026-01-05T00:00:00Z',
    updated_at: '2026-01-05T00:00:00Z',
  },
  {
    id: 'aaaaaaa3-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
    department_id: '11111111-1111-1111-1111-111111111111',
    user: {
      id: '10000000-0000-0000-0000-000000000003',
      email: 'muna.gurung@pocomat.com',
      employee_id: 'EMP0003',
      role: 'employee',
      is_active: true,
      first_name: 'Muna',
      last_name: 'Gurung',
    },
    is_manager: false,
    start_date: '2026-01-10',
    end_date: null,
    is_open: true,
    created_at: '2026-01-10T00:00:00Z',
    updated_at: '2026-01-10T00:00:00Z',
  },

  // UI/UX department members

  {
    id: 'bbbbbbb1-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    department_id: '22222222-2222-2222-2222-222222222222',
    user: {
      id: '20000000-0000-0000-0000-000000000001',
      email: 'priya.sharma@pocomat.com',
      employee_id: 'EMP0004',
      role: 'employee',
      is_active: true,
      first_name: 'Priya',
      last_name: 'Sharma',
    },
    is_manager: false,
    start_date: '2026-01-03',
    end_date: null,
    is_open: true,
    created_at: '2026-01-03T00:00:00Z',
    updated_at: '2026-01-03T00:00:00Z',
  },
  {
    id: 'bbbbbbb2-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
    department_id: '22222222-2222-2222-2222-222222222222',
    user: {
      id: '20000000-0000-0000-0000-000000000002',
      email: 'rohan.adhikari@pocomat.com',
      employee_id: 'EMP0005',
      role: 'employee',
      is_active: true,
      first_name: 'Rohan',
      last_name: 'Adhikari',
    },
    is_manager: false,
    start_date: '2026-01-08',
    end_date: null,
    is_open: true,
    created_at: '2026-01-08T00:00:00Z',
    updated_at: '2026-01-08T00:00:00Z',
  },

  // SEO department members

  {
    id: 'ccccccc1-cccc-cccc-cccc-cccccccccccc',
    department_id: '33333333-3333-3333-3333-333333333333',
    user: {
      id: '30000000-0000-0000-0000-000000000001',
      email: 'anisha.rai@pocomat.com',
      employee_id: 'EMP0006',
      role: 'employee',
      is_active: true,
      first_name: 'Anisha',
      last_name: 'Rai',
    },
    is_manager: false,
    start_date: '2026-01-04',
    end_date: null,
    is_open: true,
    created_at: '2026-01-04T00:00:00Z',
    updated_at: '2026-01-04T00:00:00Z',
  },
  {
    id: 'ccccccc2-cccc-cccc-cccc-cccccccccccc',
    department_id: '33333333-3333-3333-3333-333333333333',
    user: {
      id: '30000000-0000-0000-0000-000000000002',
      email: 'suman.karki@pocomat.com',
      employee_id: 'EMP0007',
      role: 'employee',
      is_active: true,
      first_name: 'Suman',
      last_name: 'Karki',
    },
    is_manager: false,
    start_date: '2026-01-09',
    end_date: null,
    is_open: true,
    created_at: '2026-01-09T00:00:00Z',
    updated_at: '2026-01-09T00:00:00Z',
  },

  // Content Creation department members

  {
    id: 'ddddddd1-dddd-dddd-dddd-dddddddddddd',
    department_id: '44444444-4444-4444-4444-444444444444',
    user: {
      id: '40000000-0000-0000-0000-000000000001',
      email: 'kriti.poudel@pocomat.com',
      employee_id: 'EMP0008',
      role: 'employee',
      is_active: true,
      first_name: 'Kriti',
      last_name: 'Poudel',
    },
    is_manager: false,
    start_date: '2026-01-06',
    end_date: null,
    is_open: true,
    created_at: '2026-01-06T00:00:00Z',
    updated_at: '2026-01-06T00:00:00Z',
  },
  {
    id: 'ddddddd2-dddd-dddd-dddd-dddddddddddd',
    department_id: '44444444-4444-4444-4444-444444444444',
    user: {
      id: '40000000-0000-0000-0000-000000000002',
      email: 'nabin.bista@pocomat.com',
      employee_id: 'EMP0009',
      role: 'employee',
      is_active: true,
      first_name: 'Nabin',
      last_name: 'Bista',
    },
    is_manager: false,
    start_date: '2026-01-11',
    end_date: null,
    is_open: true,
    created_at: '2026-01-11T00:00:00Z',
    updated_at: '2026-01-11T00:00:00Z',
  },
]

// ── Paginated wrappers ───────────────────────────────────────────

export const mockDepartmentsPage = {
  count: mockDepartments.length,
  next: null,
  previous: null,
  results: mockDepartments,
}

export const mockMembershipsPage = {
  count: mockMemberships.length,
  next: null,
  previous: null,
  results: mockMemberships,
}
