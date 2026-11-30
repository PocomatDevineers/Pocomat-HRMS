// Mock API for goal management
// Replace with real backend when available

import type {
  Goal,
  GoalDetail,
  PaginatedGoals,
  GoalMilestone,
  GoalUpdate,
  CreateGoalPayload,
  UpdateGoalPayload,
  CreateMilestonePayload,
  UpdateMilestonePayload,
  CreateGoalUpdatePayload,
  GoalFilterParams,
  GoalAnalytics,
} from "@/types/goal";

// Mock data
const mockGoals: GoalDetail[] = [
  {
    id: "goal-1",
    employee: {
      id: "emp-1",
      email: "john.doe@company.com",
      employee_id: "EMP100",
      first_name: "John",
      last_name: "Doe",
    },
    manager: {
      id: "mgr-1",
      email: "manager@company.com",
      employee_id: "EMP010",
      first_name: "Jane",
      last_name: "Manager",
    },
    title: "Master Cloud Architecture",
    description: "Complete AWS Solutions Architect certification and implement 2 cloud migration projects",
    category: "individual",
    project: {
      id: "proj-1",
      name: "Cloud Migration Initiative",
      status: "active",
    },
    parent_goal: null,
    status: "active",
    progress: 60,
    start_date: "2024-01-01",
    target_date: "2024-12-31",
    completed_at: null,
    milestones_count: 3,
    updates_count: 5,
    created_at: "2024-01-01T10:00:00Z",
    updated_at: "2024-11-20T15:30:00Z",
    milestones: [
      {
        id: "m1",
        goal_id: "goal-1",
        title: "Complete AWS certification course",
        description: "Finish all course modules and practice exams",
        due_date: "2024-06-30",
        is_completed: true,
        completed_at: "2024-06-15T10:00:00Z",
        order: 1,
        created_at: "2024-01-01T10:00:00Z",
      },
      {
        id: "m2",
        goal_id: "goal-1",
        title: "Pass AWS certification exam",
        description: "Score at least 80% on the exam",
        due_date: "2024-08-31",
        is_completed: true,
        completed_at: "2024-08-20T14:00:00Z",
        order: 2,
        created_at: "2024-01-01T10:00:00Z",
      },
      {
        id: "m3",
        goal_id: "goal-1",
        title: "Lead cloud migration projects",
        description: "Successfully migrate 2 services to AWS",
        due_date: "2024-12-31",
        is_completed: false,
        completed_at: null,
        order: 3,
        created_at: "2024-01-01T10:00:00Z",
      },
    ],
    updates: [
      {
        id: "u1",
        goal_id: "goal-1",
        author: {
          id: "emp-1",
          email: "john.doe@company.com",
          employee_id: "EMP100",
          first_name: "John",
          last_name: "Doe",
        },
        update_text: "Passed the AWS Solutions Architect exam with 85%!",
        progress_percent: 60,
        created_at: "2024-08-20T16:00:00Z",
      },
      {
        id: "u2",
        goal_id: "goal-1",
        author: {
          id: "emp-1",
          email: "john.doe@company.com",
          employee_id: "EMP100",
          first_name: "John",
          last_name: "Doe",
        },
        update_text: "Started first cloud migration project - Database service",
        progress_percent: 70,
        created_at: "2024-09-15T10:00:00Z",
      },
    ],
  },
  {
    id: "goal-2",
    employee: {
      id: "emp-1",
      email: "john.doe@company.com",
      employee_id: "EMP100",
      first_name: "John",
      last_name: "Doe",
    },
    manager: {
      id: "mgr-1",
      email: "manager@company.com",
      employee_id: "EMP010",
      first_name: "Jane",
      last_name: "Manager",
    },
    title: "Mentor Junior Developers",
    description: "Provide mentorship to 2 junior team members throughout the year",
    category: "team",
    project: null,
    parent_goal: null,
    status: "active",
    progress: 75,
    start_date: "2024-01-01",
    target_date: "2024-12-31",
    completed_at: null,
    milestones_count: 2,
    updates_count: 4,
    created_at: "2024-01-05T10:00:00Z",
    updated_at: "2024-11-18T12:00:00Z",
    milestones: [
      {
        id: "m4",
        goal_id: "goal-2",
        title: "Q1-Q2 Mentoring Sessions",
        description: "Bi-weekly 1-on-1 sessions",
        due_date: "2024-06-30",
        is_completed: true,
        completed_at: "2024-06-30T10:00:00Z",
        order: 1,
        created_at: "2024-01-05T10:00:00Z",
      },
      {
        id: "m5",
        goal_id: "goal-2",
        title: "Q3-Q4 Mentoring Sessions",
        description: "Continue bi-weekly sessions",
        due_date: "2024-12-31",
        is_completed: false,
        completed_at: null,
        order: 2,
        created_at: "2024-01-05T10:00:00Z",
      },
    ],
    updates: [
      {
        id: "u3",
        goal_id: "goal-2",
        author: {
          id: "emp-1",
          email: "john.doe@company.com",
          employee_id: "EMP100",
          first_name: "John",
          last_name: "Doe",
        },
        update_text: "Great progress with both mentees. They've shipped their first features!",
        progress_percent: 75,
        created_at: "2024-11-18T12:00:00Z",
      },
    ],
  },
  {
    id: "goal-3",
    employee: {
      id: "emp-2",
      email: "sarah.smith@company.com",
      employee_id: "EMP101",
      first_name: "Sarah",
      last_name: "Smith",
    },
    manager: {
      id: "mgr-1",
      email: "manager@company.com",
      employee_id: "EMP010",
      first_name: "Jane",
      last_name: "Manager",
    },
    title: "Implement Automated Testing Framework",
    description: "Set up and maintain comprehensive test automation for the team",
    category: "team",
    project: {
      id: "proj-2",
      name: "Quality Initiative",
      status: "active",
    },
    parent_goal: null,
    status: "completed",
    progress: 100,
    start_date: "2024-01-01",
    target_date: "2024-06-30",
    completed_at: "2024-06-25T16:00:00Z",
    milestones_count: 3,
    updates_count: 6,
    created_at: "2024-01-01T10:00:00Z",
    updated_at: "2024-06-25T16:00:00Z",
    milestones: [
      {
        id: "m6",
        goal_id: "goal-3",
        title: "Research and select testing framework",
        description: "",
        due_date: "2024-02-28",
        is_completed: true,
        completed_at: "2024-02-15T10:00:00Z",
        order: 1,
        created_at: "2024-01-01T10:00:00Z",
      },
      {
        id: "m7",
        goal_id: "goal-3",
        title: "Set up initial test suite",
        description: "Cover critical paths",
        due_date: "2024-04-30",
        is_completed: true,
        completed_at: "2024-04-20T10:00:00Z",
        order: 2,
        created_at: "2024-01-01T10:00:00Z",
      },
      {
        id: "m8",
        goal_id: "goal-3",
        title: "Achieve 80% code coverage",
        description: "",
        due_date: "2024-06-30",
        is_completed: true,
        completed_at: "2024-06-25T16:00:00Z",
        order: 3,
        created_at: "2024-01-01T10:00:00Z",
      },
    ],
    updates: [],
  },
  {
    id: "goal-4",
    employee: {
      id: "emp-3",
      email: "mike.johnson@company.com",
      employee_id: "EMP102",
      first_name: "Mike",
      last_name: "Johnson",
    },
    manager: {
      id: "mgr-1",
      email: "manager@company.com",
      employee_id: "EMP010",
      first_name: "Jane",
      last_name: "Manager",
    },
    title: "Learn React and TypeScript",
    description: "Build proficiency in modern frontend development",
    category: "individual",
    project: null,
    parent_goal: null,
    status: "active",
    progress: 30,
    start_date: "2024-09-01",
    target_date: "2025-03-31",
    completed_at: null,
    milestones_count: 4,
    updates_count: 2,
    created_at: "2024-09-01T10:00:00Z",
    updated_at: "2024-11-15T10:00:00Z",
    milestones: [
      {
        id: "m9",
        goal_id: "goal-4",
        title: "Complete React fundamentals course",
        description: "",
        due_date: "2024-11-30",
        is_completed: true,
        completed_at: "2024-11-10T10:00:00Z",
        order: 1,
        created_at: "2024-09-01T10:00:00Z",
      },
      {
        id: "m10",
        goal_id: "goal-4",
        title: "Complete TypeScript course",
        description: "",
        due_date: "2024-12-31",
        is_completed: false,
        completed_at: null,
        order: 2,
        created_at: "2024-09-01T10:00:00Z",
      },
      {
        id: "m11",
        goal_id: "goal-4",
        title: "Build 2 practice projects",
        description: "",
        due_date: "2025-02-28",
        is_completed: false,
        completed_at: null,
        order: 3,
        created_at: "2024-09-01T10:00:00Z",
      },
      {
        id: "m12",
        goal_id: "goal-4",
        title: "Contribute to production frontend",
        description: "",
        due_date: "2025-03-31",
        is_completed: false,
        completed_at: null,
        order: 4,
        created_at: "2024-09-01T10:00:00Z",
      },
    ],
    updates: [
      {
        id: "u4",
        goal_id: "goal-4",
        author: {
          id: "emp-3",
          email: "mike.johnson@company.com",
          employee_id: "EMP102",
          first_name: "Mike",
          last_name: "Johnson",
        },
        update_text: "Finished React fundamentals! Starting TypeScript next.",
        progress_percent: 30,
        created_at: "2024-11-15T10:00:00Z",
      },
    ],
  },
];

// Helper to filter and paginate
function filterGoals(goals: GoalDetail[], filters: GoalFilterParams = {}) {
  let filtered = [...goals];

  if (filters.status) {
    filtered = filtered.filter((g) => g.status === filters.status);
  }
  if (filters.category) {
    filtered = filtered.filter((g) => g.category === filters.category);
  }
  if (filters.project_id) {
    filtered = filtered.filter((g) => g.project?.id === filters.project_id);
  }
  if (filters.employee_id) {
    filtered = filtered.filter((g) => g.employee.id === filters.employee_id);
  }
  if (filters.search) {
    const search = filters.search.toLowerCase();
    filtered = filtered.filter(
      (g) =>
        g.title.toLowerCase().includes(search) ||
        g.description.toLowerCase().includes(search)
    );
  }

  const page = filters.page || 1;
  const pageSize = filters.page_size || 20;
  const start = (page - 1) * pageSize;
  const end = start + pageSize;

  return {
    count: filtered.length,
    next: end < filtered.length ? `?page=${page + 1}` : null,
    previous: page > 1 ? `?page=${page - 1}` : null,
    results: filtered.slice(start, end),
  };
}

// Mock delay
const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export const goalMockApi = {
  // ── Employee Goals ───────────────────────────────────────────────────────────

  async getMyGoals(filters?: GoalFilterParams): Promise<PaginatedGoals> {
    await delay(300);
    // In real app, would filter by current user
    return filterGoals(mockGoals, filters);
  },

  async getMyGoal(id: string): Promise<GoalDetail> {
    await delay(200);
    const goal = mockGoals.find((g) => g.id === id);
    if (!goal) throw new Error("Goal not found");
    return goal;
  },

  async createGoal(payload: CreateGoalPayload): Promise<Goal> {
    await delay(400);
    const newGoal: Goal = {
      id: `goal-${Date.now()}`,
      employee: {
        id: "emp-1",
        email: "john.doe@company.com",
        employee_id: "EMP100",
        first_name: "John",
        last_name: "Doe",
      },
      manager: {
        id: "mgr-1",
        email: "manager@company.com",
        employee_id: "EMP010",
        first_name: "Jane",
        last_name: "Manager",
      },
      ...payload,
      project: payload.project_id ? { id: payload.project_id, name: "Project", status: "active" } : null,
      parent_goal: null,
      status: payload.status || "draft",
      progress: 0,
      completed_at: null,
      milestones_count: 0,
      updates_count: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    return newGoal;
  },

  async updateGoal(id: string, payload: UpdateGoalPayload): Promise<Goal> {
    await delay(400);
    const goal = mockGoals.find((g) => g.id === id);
    if (!goal) throw new Error("Goal not found");
    
    return {
      ...goal,
      ...payload,
      updated_at: new Date().toISOString(),
    };
  },

  async deleteGoal(id: string): Promise<void> {
    await delay(300);
    const index = mockGoals.findIndex((g) => g.id === id);
    if (index === -1) throw new Error("Goal not found");
    // In real app would delete
  },

  // ── Milestones ───────────────────────────────────────────────────────────────

  async createMilestone(goalId: string, payload: CreateMilestonePayload): Promise<GoalMilestone> {
    await delay(400);
    const goal = mockGoals.find((g) => g.id === goalId);
    if (!goal) throw new Error("Goal not found");

    const newMilestone: GoalMilestone = {
      id: `m-${Date.now()}`,
      goal_id: goalId,
      ...payload,
      description: payload.description || "",
      is_completed: false,
      completed_at: null,
      order: goal.milestones.length + 1,
      created_at: new Date().toISOString(),
    };
    return newMilestone;
  },

  async updateMilestone(id: string, payload: UpdateMilestonePayload): Promise<GoalMilestone> {
    await delay(400);
    // Find milestone in all goals
    for (const goal of mockGoals) {
      const milestone = goal.milestones.find((m) => m.id === id);
      if (milestone) {
        return {
          ...milestone,
          ...payload,
          completed_at: payload.is_completed ? new Date().toISOString() : milestone.completed_at,
        };
      }
    }
    throw new Error("Milestone not found");
  },

  // ── Updates ──────────────────────────────────────────────────────────────────

  async createGoalUpdate(goalId: string, payload: CreateGoalUpdatePayload): Promise<GoalUpdate> {
    await delay(400);
    const goal = mockGoals.find((g) => g.id === goalId);
    if (!goal) throw new Error("Goal not found");

    const newUpdate: GoalUpdate = {
      id: `u-${Date.now()}`,
      goal_id: goalId,
      author: goal.employee,
      ...payload,
      created_at: new Date().toISOString(),
    };
    return newUpdate;
  },

  // ── Team Goals (Manager view) ────────────────────────────────────────────────

  async getTeamGoals(filters?: GoalFilterParams): Promise<PaginatedGoals> {
    await delay(300);
    // In real app, would filter by manager's team
    return filterGoals(mockGoals, filters);
  },

  async getTeamGoal(id: string): Promise<GoalDetail> {
    await delay(200);
    const goal = mockGoals.find((g) => g.id === id);
    if (!goal) throw new Error("Goal not found");
    return goal;
  },

  // ── Analytics ────────────────────────────────────────────────────────────────

  async getGoalAnalytics(filters?: GoalFilterParams): Promise<GoalAnalytics> {
    await delay(400);
    const filtered = filterGoals(mockGoals, filters).results;

    const now = new Date();
    const activeGoals = filtered.filter((g) => g.status === "active");
    const completedGoals = filtered.filter((g) => g.status === "completed");
    const cancelledGoals = filtered.filter((g) => g.status === "cancelled");

    const totalProgress = filtered.reduce((sum, g) => sum + g.progress, 0);
    const avgProgress = filtered.length > 0 ? totalProgress / filtered.length : 0;

    const onTrack = activeGoals.filter((g) => {
      const daysToTarget = Math.ceil((new Date(g.target_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return daysToTarget > 0 || g.progress >= 90;
    }).length;

    const atRisk = activeGoals.filter((g) => {
      const daysToTarget = Math.ceil((new Date(g.target_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return daysToTarget <= 30 && daysToTarget > 0 && g.progress < 70;
    }).length;

    const overdue = activeGoals.filter((g) => {
      const daysToTarget = Math.ceil((new Date(g.target_date).getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
      return daysToTarget < 0;
    }).length;

    const categories: Array<"individual" | "team" | "department" | "company"> = ["individual", "team", "department", "company"];
    const byCategory = categories.map((category) => {
      const categoryGoals = filtered.filter((g) => g.category === category);
      const categoryCompleted = categoryGoals.filter((g) => g.status === "completed");
      const categoryProgress = categoryGoals.reduce((sum, g) => sum + g.progress, 0);
      
      return {
        category,
        count: categoryGoals.length,
        completed: categoryCompleted.length,
        average_progress: categoryGoals.length > 0 ? categoryProgress / categoryGoals.length : 0,
      };
    });

    return {
      total_goals: filtered.length,
      active_goals: activeGoals.length,
      completed_goals: completedGoals.length,
      cancelled_goals: cancelledGoals.length,
      average_progress: avgProgress,
      completion_rate: filtered.length > 0 ? (completedGoals.length / filtered.length) * 100 : 0,
      on_track_count: onTrack,
      at_risk_count: atRisk,
      overdue_count: overdue,
      by_category: byCategory,
    };
  },
};
