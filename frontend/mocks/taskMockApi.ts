/**
 * ⚠️ MOCK ONLY - Task Management Mock API
 * 
 * Backend has NO task app yet. This provides full task functionality
 * with localStorage persistence until backend is built.
 * 
 * Tasks are saved in localStorage and linked to mock projects.
 */

import type {
  CreateTaskPayload,
  PaginatedTasks,
  Task,
  TaskFilterParams,
  TaskPriority,
  TaskStatus,
  TaskUserSummary,
  UpdateTaskPayload,
} from "@/types/task";
import { mockAdmin, mockEmployee, mockColleague, mockManager, mockProjects } from "./projectMockApi";

const STORAGE_KEY_TASKS = "mock-tasks";

// ── Initial Mock Tasks ────────────────────────────────────────────────────────

const makeTask = (
  id: string,
  title: string,
  description: string,
  projectId: string,
  assignedTo: TaskUserSummary,
  assignedBy: TaskUserSummary,
  status: TaskStatus,
  priority: TaskPriority,
  assignedDate: string,
  dueDate: string | null,
  progress: number,
): Task => {
  const project = mockProjects.find((p) => p.id === projectId);
  return {
    id,
    title,
    description,
    project: project
      ? { id: project.id, name: project.name, status: project.status }
      : { id: projectId, name: "Unknown Project", status: "active" },
    assigned_to: assignedTo,
    assigned_by: assignedBy,
    status,
    priority,
    assigned_date: assignedDate,
    due_date: dueDate,
    completed_date: status === "completed" ? new Date().toISOString().split("T")[0] : null,
    progress,
    estimated_hours: priority === "high" || priority === "urgent" ? 8 : 4,
    actual_hours: status === "completed" ? 6 : null,
    created_at: `${assignedDate}T09:00:00Z`,
    updated_at: new Date().toISOString(),
  };
};

const today = new Date().toISOString().split("T")[0];
const yesterday = new Date(Date.now() - 86400000).toISOString().split("T")[0];
const tomorrow = new Date(Date.now() + 86400000).toISOString().split("T")[0];
const nextWeek = new Date(Date.now() + 7 * 86400000).toISOString().split("T")[0];
const lastWeek = new Date(Date.now() - 7 * 86400000).toISOString().split("T")[0];

export let mockTasks: Task[] = [
  // For mockEmployee (Sneha)
  makeTask(
    "task-0001",
    "Implement project dashboard",
    "Create the main project dashboard with charts showing project status, team activity, and upcoming deadlines.",
    "20000000-0000-0000-0000-000000000001", // Pocomat HRMS
    mockEmployee,
    mockManager,
    "in_progress",
    "high",
    lastWeek,
    tomorrow,
    60,
  ),
  makeTask(
    "task-0002",
    "Fix login redirect bug",
    "Users are being redirected to wrong page after login. Need to fix the routing logic.",
    "20000000-0000-0000-0000-000000000001", // Pocomat HRMS
    mockEmployee,
    mockManager,
    "todo",
    "urgent",
    yesterday,
    today,
    0,
  ),
  makeTask(
    "task-0003",
    "Update user profile UI",
    "Modernize the user profile page with new design system components.",
    "20000000-0000-0000-0000-000000000002", // Client Portal
    mockEmployee,
    mockEmployee, // Self-assigned (project lead)
    "completed",
    "medium",
    lastWeek,
    yesterday,
    100,
  ),
  makeTask(
    "task-0004",
    "Write API documentation",
    "Document all project management endpoints with request/response examples.",
    "20000000-0000-0000-0000-000000000001", // Pocomat HRMS
    mockEmployee,
    mockManager,
    "in_progress",
    "medium",
    "2026-11-20",
    nextWeek,
    30,
  ),
  makeTask(
    "task-0005",
    "Setup mobile app repo",
    "Initialize React Native project with TypeScript and navigation.",
    "20000000-0000-0000-0000-000000000003", // Mobile App
    mockEmployee,
    mockColleague,
    "todo",
    "high",
    today,
    nextWeek,
    0,
  ),

  // For mockColleague (Anish)
  makeTask(
    "task-0006",
    "Design mobile app wireframes",
    "Create wireframes for all major screens in the mobile app.",
    "20000000-0000-0000-0000-000000000003", // Mobile App
    mockColleague,
    mockColleague, // Self-assigned (project lead)
    "in_progress",
    "high",
    "2026-11-18",
    "2026-11-28",
    75,
  ),
  makeTask(
    "task-0007",
    "Optimize database queries",
    "Review and optimize slow queries in the reports module.",
    "20000000-0000-0000-0000-000000000001", // Pocomat HRMS
    mockColleague,
    mockManager,
    "blocked",
    "medium",
    "2026-11-15",
    "2026-11-25",
    40,
  ),
];

// ── localStorage Helpers ──────────────────────────────────────────────────────

function loadTasks() {
  if (typeof window === "undefined") return;
  try {
    const saved = localStorage.getItem(STORAGE_KEY_TASKS);
    if (saved) mockTasks = JSON.parse(saved);
  } catch {
    // Ignore unreadable storage
  }
}

function saveTasks() {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(STORAGE_KEY_TASKS, JSON.stringify(mockTasks));
  } catch {
    // Storage unavailable
  }
}

const delay = async (ms = 300) => {
  await new Promise<void>((resolve) => setTimeout(resolve, ms));
  loadTasks();
};

// ── Filter & Pagination ───────────────────────────────────────────────────────

function filterTasks(tasks: Task[], filters: TaskFilterParams = {}): Task[] {
  const { status, priority, project, assigned_to, search, overdue } = filters;

  return tasks.filter((t) => {
    if (status && t.status !== status) return false;
    if (priority && t.priority !== priority) return false;
    if (project && t.project.id !== project) return false;
    if (assigned_to && t.assigned_to.id !== assigned_to) return false;
    if (search) {
      const searchLower = search.toLowerCase();
      if (
        !t.title.toLowerCase().includes(searchLower) &&
        !t.description.toLowerCase().includes(searchLower)
      ) {
        return false;
      }
    }
    if (overdue && t.due_date) {
      const isOverdue = t.status !== "completed" && new Date(t.due_date) < new Date();
      if (!isOverdue) return false;
    }
    return true;
  });
}

function paginateTasks(tasks: Task[], filters: TaskFilterParams = {}): PaginatedTasks {
  const { page = 1, page_size = 10, ordering } = filters;

  let sorted = [...tasks];

  // Apply sorting
  if (ordering) {
    const desc = ordering.startsWith("-");
    const field = desc ? ordering.slice(1) : ordering;

    sorted.sort((a, b) => {
      let aVal: any = a[field as keyof Task];
      let bVal: any = b[field as keyof Task];

      // Handle null values
      if (aVal === null) return desc ? -1 : 1;
      if (bVal === null) return desc ? 1 : -1;

      // Priority ordering (urgent > high > medium > low)
      if (field === "priority") {
        const priorityOrder = { urgent: 4, high: 3, medium: 2, low: 1 };
        aVal = priorityOrder[aVal as TaskPriority];
        bVal = priorityOrder[bVal as TaskPriority];
      }

      if (aVal < bVal) return desc ? 1 : -1;
      if (aVal > bVal) return desc ? -1 : 1;
      return 0;
    });
  }

  const filtered = filterTasks(sorted, filters);
  const start = (page - 1) * page_size;

  return {
    count: filtered.length,
    next: null,
    previous: null,
    results: filtered.slice(start, start + page_size),
  };
}

// ── Mock API ──────────────────────────────────────────────────────────────────

export const mockTaskApi = {
  async getMyTasks(filters?: TaskFilterParams): Promise<PaginatedTasks> {
    await delay();
    // Return tasks assigned to mockEmployee
    const myTasks = mockTasks.filter((t) => t.assigned_to.id === mockEmployee.id);
    return paginateTasks(myTasks, filters);
  },

  async getTask(id: string): Promise<Task> {
    await delay();
    const task = mockTasks.find((t) => t.id === id);
    if (!task) throw new Error("Task not found");
    return task;
  },

  async createTask(payload: CreateTaskPayload): Promise<Task> {
    await delay();
    const project = mockProjects.find((p) => p.id === payload.project_id);

    const newTask: Task = {
      id: `task-${Date.now()}`,
      title: payload.title,
      description: payload.description,
      project: project
        ? { id: project.id, name: project.name, status: project.status }
        : { id: payload.project_id, name: "Unknown", status: "active" },
      assigned_to: mockEmployee, // Simplified
      assigned_by: mockManager,
      status: "todo",
      priority: payload.priority || "medium",
      assigned_date: new Date().toISOString().split("T")[0],
      due_date: payload.due_date || null,
      completed_date: null,
      progress: 0,
      estimated_hours: payload.estimated_hours || null,
      actual_hours: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    mockTasks = [newTask, ...mockTasks];
    saveTasks();
    return newTask;
  },

  async updateTask(id: string, payload: UpdateTaskPayload): Promise<Task> {
    await delay();
    const index = mockTasks.findIndex((t) => t.id === id);
    if (index === -1) throw new Error("Task not found");

    const updated: Task = {
      ...mockTasks[index],
      ...payload,
      completed_date:
        payload.status === "completed" ? new Date().toISOString().split("T")[0] : mockTasks[index].completed_date,
      updated_at: new Date().toISOString(),
    };

    mockTasks[index] = updated;
    saveTasks();
    return updated;
  },

  async deleteTask(id: string): Promise<void> {
    await delay();
    mockTasks = mockTasks.filter((t) => t.id !== id);
    saveTasks();
  },
};
