# Pocomat HRMS Frontend

A modern, type-safe Human Resource Management System built with Next.js 16, TypeScript, and Tailwind CSS.

## 🚀 Tech Stack

- **Framework:** Next.js 16.4.6 (App Router)
- **Language:** TypeScript (strict mode)
- **Styling:** Tailwind CSS + shadcn/ui components
- **State Management:** React hooks + SWR-inspired patterns
- **Form Validation:** Zod schemas
- **Date Handling:** date-fns
- **HTTP Client:** Fetch API with custom wrapper
- **Build Tool:** Turbopack

## 📁 Project Structure

```
frontend/
├── app/                      # Next.js App Router pages
│   ├── admin/               # Admin-only routes
│   │   ├── leave/          # Leave management (admin view)
│   │   └── department/     # Department management
│   ├── employee/           # Employee routes
│   │   ├── leave/         # Leave management (employee view)
│   │   └── department/    # Department browsing
│   └── page.tsx           # Dashboard/home
│
├── components/             # React components
│   ├── leave/            # Leave-specific components
│   ├── department/       # Department components
│   ├── shared/          # Reusable components
│   ├── layout/          # Layout components (AppShell, navigation)
│   └── ui/              # shadcn/ui base components
│
├── hooks/                # Custom React hooks
│   ├── useMyRequests.ts
│   ├── useAdminRequests.ts
│   ├── useMyBalance.ts
│   └── useAsync.ts
│
├── services/            # API service layer
│   ├── leaveService.ts
│   ├── leaveMappers.ts
│   └── departmentService.ts
│
├── lib/                 # Utility libraries
│   ├── api.ts          # HTTP client wrapper
│   ├── auth.ts         # Authentication helpers
│   ├── access.ts       # Authorization/permissions
│   ├── navigation.ts   # Dynamic navigation builder
│   └── dates.ts        # Date utilities
│
├── types/              # TypeScript type definitions
│   ├── leave.ts
│   ├── auth.ts
│   └── department.ts
│
├── schemas/            # Zod validation schemas
│   ├── leaveSchema.ts
│   └── departmentSchema.ts
│
└── mocks/              # Mock data for development
    ├── leaveMockApi.ts
    └── departmentMockApi.ts
```

## 🛣️ Route Structure

### Employee Routes

#### Leave Management (`/employee/leave`)

| Route | Purpose | Features |
|-------|---------|----------|
| `/employee/leave` | Leave overview dashboard | Balance cards, stats, recent requests, upcoming holidays |
| `/employee/leave/apply` | Submit new leave request | Multi-step form with validation, balance checking |
| `/employee/leave/history` | View all leave requests | Filterable table, pagination, status filtering |
| `/employee/leave/history/[id]` | View single request details | Full request info, timeline, cancel option |
| `/employee/leave/calendar` | Calendar view of leave | Visual calendar with approved/pending leave |

#### Department (`/employee/department`)

| Route | Purpose | Features |
|-------|---------|----------|
| `/employee/department` | Browse all departments | Department cards with member count |
| `/employee/department/[id]` | View department details | Department info, description, statistics |
| `/employee/department/[id]/members` | View department members | Member list with roles |
| `/employee/department/[id]/members/[memberId]` | View member profile | Individual member details |

### Admin Routes

#### Leave Management (`/admin/leave`)

| Route | Purpose | Access Control |
|-------|---------|---------------|
| `/admin/leave` | Admin leave dashboard | Managers, HR Admins |
| `/admin/leave/requests` | Review all team requests | Managers (filtered by department), HR Admins (all) |
| `/admin/leave/requests/[id]` | Review single request | Approvers for that request |
| `/admin/leave/calendar` | Team calendar view | Managers, HR Admins |
| `/admin/leave/analytics` | Leave analytics & reports | Managers, HR Admins |
| `/admin/leave/holidays` | Manage public holidays | HR Admins only |

#### Department Management (`/admin/department`)

| Route | Purpose | Access Control |
|-------|---------|---------------|
| `/admin/department` | Manage all departments | HR Admins |
| `/admin/department/create` | Create new department | HR Admins |
| `/admin/department/[id]` | View department details | HR Admins |
| `/admin/department/edit/[id]` | Edit department | HR Admins |

## 🔐 Authentication & Authorization

### User Roles

- **EMPLOYEE** - Standard employee with basic access
- **ADMIN** - HR administrator with full system access

### Role Hierarchy

```typescript
// lib/access.ts
export function canUseApproverArea(user: SessionUser): boolean
export function isHrAdmin(user: SessionUser): boolean
export function canApprove(user: SessionUser, request: LeaveRequest): boolean
```

### Access Control Patterns

1. **Route-level protection** - Conditional rendering based on role
2. **Component-level guards** - `canUseApproverArea()`, `isHrAdmin()`
3. **Backend validation** - All API calls validate permissions server-side

### Current Auth Implementation

**⚠️ Note:** The current authentication is a development stub. Replace with production auth:

```typescript
// lib/auth.ts - TODO: Replace with real auth (NextAuth, Clerk, etc.)
export function getCurrentUser(): SessionUser {
  // Returns mock user for development
}
```

## 🎨 Component Architecture

### Leave Components

| Component | Purpose | Location |
|-----------|---------|----------|
| `LeaveRequestForm` | Multi-step leave application form | `components/leave/` |
| `LeaveRequestTable` | Sortable/filterable leave table | `components/leave/` |
| `LeaveDetailsDialog` | Full request details modal | `components/leave/` |
| `LeaveTimeline` | Request history timeline | `components/leave/` |
| `LeaveCalendar` | Calendar view with leave dates | `components/leave/` |
| `LeaveBalanceGrid` | Current leave balances | `components/leave/` |
| `LeaveStatsCards` | Statistics overview | `components/leave/` |
| `ReviewPanel` | Approve/reject interface | `components/leave/` |
| `HolidayManager` | Public holiday CRUD | `components/leave/holidays/` |
| `AnalyticsDashboard` | Leave analytics & charts | `components/leave/analytics/` |

### Shared Components

| Component | Purpose |
|-----------|---------|
| `PageHeader` | Consistent page headers with actions |
| `EmptyState` | Styled empty state placeholders |
| `ErrorState` | Error display with retry |
| `ConfirmDialog` | Confirmation modals |
| `DataPagination` | Pagination controls |
| `AppShell` | Main layout with sidebar navigation |

## 🔗 API Integration

### Service Layer Pattern

All API calls go through service files for consistency and type safety:

```typescript
// services/leaveService.ts
export const leaveService = {
  getMyRequests: (params: LeaveListParams) => Promise<Paginated<LeaveRequest>>
  getTeamRequests: (params: LeaveListParams) => Promise<Paginated<LeaveRequest>>
  createRequest: (data: CreateLeaveRequest) => Promise<LeaveRequest>
  approveRequest: (id: string) => Promise<LeaveRequest>
  // ... more methods
}
```

### HTTP Client

```typescript
// lib/api.ts
export async function apiRequest<T>(
  path: string, 
  options?: RequestInit
): Promise<T>
```

**Features:**
- Automatic JSON handling
- Cookie-based session management
- Structured error responses
- Type-safe request/response

### Backend Integration

**Base URL:** `http://localhost:8000/api/v1/`

**Key Endpoints:**
- `/leave/my-requests/` - Employee's own requests
- `/leave/team-requests/` - Requests user can approve
- `/leave/my-balances/` - Employee leave balances
- `/leave/holidays/` - Public holidays
- `/departments/` - Department CRUD

## 📊 State Management

### Custom Hooks Pattern

```typescript
// hooks/useMyRequests.ts
export function useMyRequests(params: LeaveListParams) {
  return useAsync(() => leaveService.getMyRequests(params))
}
```

### useAsync Hook

Provides consistent async state management:

```typescript
interface AsyncState<T> {
  data: T | null
  loading: boolean
  error: Error | null
  reload: () => void
}
```

## 🎯 Key Features

### Leave Management

- ✅ Apply for leave with balance validation
- ✅ View personal leave history with filters
- ✅ Track leave balances by type
- ✅ Calendar visualization
- ✅ Request approval workflow
- ✅ Leave type configuration
- ✅ Public holiday management (HR)
- ✅ Analytics dashboard (managers)

### Department Management

- ✅ Browse all departments
- ✅ View department structure
- ✅ Department member listing
- ⚠️ CRUD operations (admin) - Scaffolded, needs backend integration

## 🚧 Development Status

### ✅ Completed

- Leave management (employee & admin)
- Department browsing (employee)
- Authentication scaffolding
- UI component library
- Route structure
- Build pipeline

### ⚠️ TODO

1. **Authentication System**
   - Replace mock auth with real authentication
   - Implement JWT token handling
   - Add logout functionality
   - Session management

2. **Backend Integration**
   - Confirm API endpoint parameter names
   - Add department field to leave analytics
   - Test all API integrations end-to-end

3. **Department Management**
   - Complete CRUD operations for admins
   - Department statistics implementation
   - Member management features

4. **Testing**
   - Unit tests for components
   - Integration tests for workflows
   - E2E tests for critical paths

## 🛠️ Development

### Prerequisites

- Node.js 18+ or Bun
- Backend API running on `http://localhost:8000`

### Environment Setup

Create `.env` file:

```bash
NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1
```

### Install Dependencies

```bash
bun install
# or
npm install
```

### Development Server

```bash
bun dev
# or
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

### Build for Production

```bash
bun run build
# or
npm run build
```

### Type Checking

```bash
bun run type-check
# or
npm run type-check
```

### Linting

```bash
bun run lint
# or
npm run lint
```

## 🏗️ Build Output

Production build generates 23 routes:

```
Route (app)
├ ○ /                                    # Dashboard
├ ○ /admin/department                    # Department management
├ ○ /admin/leave                         # Leave management (admin)
├ ○ /admin/leave/analytics              # Analytics dashboard
├ ○ /admin/leave/calendar               # Team calendar
├ ○ /admin/leave/holidays               # Holiday management
├ ○ /admin/leave/requests               # All requests
├ ○ /employee/department                # Department browsing
├ ○ /employee/leave                     # Leave overview
├ ○ /employee/leave/apply               # Apply for leave
├ ○ /employee/leave/calendar            # Leave calendar
└ ○ /employee/leave/history             # Leave history

○  Static - Prerendered as static content
◐  Partial Prerender - Dynamic with static shell
```

## 📝 Code Conventions

### File Naming

- **Components:** PascalCase (`LeaveRequestForm.tsx`)
- **Hooks:** camelCase with `use` prefix (`useMyRequests.ts`)
- **Services:** camelCase with service suffix (`leaveService.ts`)
- **Types:** PascalCase (`LeaveRequest`)
- **Utilities:** camelCase (`dates.ts`)

### Component Structure

```typescript
"use client" // If client component

import statements...

interface ComponentProps {
  // Props with JSDoc comments
}

export function ComponentName({ props }: ComponentProps) {
  // 1. Hooks
  // 2. State
  // 3. Effects
  // 4. Handlers
  // 5. Render helpers
  // 6. Return JSX
}
```

### TypeScript Guidelines

- Strict mode enabled
- Explicit return types for exported functions
- Interface over type for object shapes
- Avoid `any` - use `unknown` and type guards
- Use Zod for runtime validation

## 🐛 Common Issues

### Build Errors

**Issue:** `new Date()` prerender error  
**Solution:** Wrap date initialization in `useEffect`

```typescript
const [currentYear, setCurrentYear] = useState<number | null>(null)

useEffect(() => {
  setCurrentYear(new Date().getFullYear())
}, [])
```

**Issue:** `Type 'unknown' is not assignable to type 'ReactNode'`  
**Solution:** Use ternary operators instead of `&&` for conditional rendering

```typescript
// ❌ Bad
{condition && <Component />}

// ✅ Good
{condition ? <Component /> : null}
```

### API Integration

**Issue:** CORS errors  
**Solution:** Configure Django CORS headers in backend

**Issue:** Authentication errors  
**Solution:** Verify backend session/JWT configuration

## 📚 Additional Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs/)
- [Tailwind CSS](https://tailwindcss.com/docs)
- [shadcn/ui](https://ui.shadcn.com/)
- [Zod Documentation](https://zod.dev/)

## 🤝 Contributing

1. Create a feature branch
2. Make changes following code conventions
3. Test thoroughly
4. Create pull request with clear description

## 📄 License

[Your License Here]

---

**Last Updated:** November 2026  
**Version:** 1.0.0  
**Maintainer:** Pocomat HRMS Team
