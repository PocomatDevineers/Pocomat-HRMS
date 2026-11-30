// Mock API for performance reviews
// Replace with real backend when available

import type {
  PerformanceReview,
  PaginatedReviews,
  ReviewCycle,
  PaginatedReviewCycles,
  ReviewTemplate,
  SubmitSelfReviewPayload,
  SubmitManagerReviewPayload,
  CreateReviewCyclePayload,
  UpdateReviewCyclePayload,
  ReviewFilterParams,
  ReviewCycleFilterParams,
  ReviewAnalytics,
} from "@/types/performance";

// Mock data
const mockCycles: ReviewCycle[] = [
  {
    id: "cycle-1",
    name: "2024 Annual Performance Review",
    description: "Annual performance evaluation for all employees",
    start_date: "2024-11-01",
    end_date: "2024-12-31",
    self_review_deadline: "2024-12-10",
    manager_review_deadline: "2024-12-20",
    status: "active",
    created_by: {
      id: "admin-1",
      email: "admin@company.com",
      employee_id: "EMP001",
      first_name: "Admin",
      last_name: "User",
      role: "admin",
    },
    total_reviews: 25,
    completed_reviews: 8,
    created_at: "2024-10-15T10:00:00Z",
    updated_at: "2024-11-25T14:30:00Z",
  },
  {
    id: "cycle-2",
    name: "2024 Q3 Performance Review",
    description: "Quarterly review for Q3",
    start_date: "2024-07-01",
    end_date: "2024-09-30",
    self_review_deadline: "2024-09-20",
    manager_review_deadline: "2024-09-28",
    status: "closed",
    created_by: {
      id: "admin-1",
      email: "admin@company.com",
      employee_id: "EMP001",
      first_name: "Admin",
      last_name: "User",
      role: "admin",
    },
    total_reviews: 25,
    completed_reviews: 25,
    created_at: "2024-06-15T10:00:00Z",
    updated_at: "2024-09-30T18:00:00Z",
  },
];

const mockTemplate: ReviewTemplate = {
  id: "template-1",
  name: "Standard Performance Review",
  description: "Standard template for annual and quarterly reviews",
  questions: [
    {
      id: "q1",
      question: "What were your key accomplishments this period?",
      type: "textarea",
      required: true,
      order: 1,
    },
    {
      id: "q2",
      question: "What challenges did you face?",
      type: "textarea",
      required: true,
      order: 2,
    },
    {
      id: "q3",
      question: "Rate your technical skills",
      type: "rating",
      required: true,
      order: 3,
    },
    {
      id: "q4",
      question: "Rate your communication and teamwork",
      type: "rating",
      required: true,
      order: 4,
    },
    {
      id: "q5",
      question: "What are your goals for the next period?",
      type: "textarea",
      required: true,
      order: 5,
    },
  ],
  is_active: true,
  created_at: "2024-01-01T00:00:00Z",
  updated_at: "2024-01-01T00:00:00Z",
};

const mockReviews: PerformanceReview[] = [
  {
    id: "review-1",
    cycle: {
      id: "cycle-1",
      name: "2024 Annual Performance Review",
      end_date: "2024-12-31",
    },
    employee: {
      id: "emp-1",
      email: "john.doe@company.com",
      employee_id: "EMP100",
      first_name: "John",
      last_name: "Doe",
      role: "employee",
    },
    manager: {
      id: "mgr-1",
      email: "manager@company.com",
      employee_id: "EMP010",
      first_name: "Jane",
      last_name: "Manager",
      role: "manager",
    },
    template: {
      id: "template-1",
      name: "Standard Performance Review",
    },
    status: "self_review_submitted",
    self_rating: 4,
    self_comments: "I've successfully delivered all assigned projects on time and contributed to team initiatives.",
    self_assessment: [
      { question_id: "q1", answer: "Completed 3 major projects, mentored 2 junior developers" },
      { question_id: "q2", answer: "Tight deadlines on Q4 release" },
      { question_id: "q3", answer: 4 },
      { question_id: "q4", answer: 5 },
      { question_id: "q5", answer: "Learn cloud architecture, lead a project" },
    ],
    self_submitted_at: "2024-12-05T15:30:00Z",
    manager_rating: null,
    manager_comments: "",
    manager_assessment: [],
    manager_submitted_at: null,
    final_rating: null,
    created_at: "2024-11-01T10:00:00Z",
    updated_at: "2024-12-05T15:30:00Z",
  },
  {
    id: "review-2",
    cycle: {
      id: "cycle-1",
      name: "2024 Annual Performance Review",
      end_date: "2024-12-31",
    },
    employee: {
      id: "emp-2",
      email: "sarah.smith@company.com",
      employee_id: "EMP101",
      first_name: "Sarah",
      last_name: "Smith",
      role: "employee",
    },
    manager: {
      id: "mgr-1",
      email: "manager@company.com",
      employee_id: "EMP010",
      first_name: "Jane",
      last_name: "Manager",
      role: "manager",
    },
    template: {
      id: "template-1",
      name: "Standard Performance Review",
    },
    status: "completed",
    self_rating: 4,
    self_comments: "Focused on improving code quality and team collaboration.",
    self_assessment: [
      { question_id: "q1", answer: "Implemented automated testing, reduced bugs by 40%" },
      { question_id: "q2", answer: "Learning new tech stack" },
      { question_id: "q3", answer: 4 },
      { question_id: "q4", answer: 4 },
      { question_id: "q5", answer: "Become tech lead, improve CI/CD pipeline" },
    ],
    self_submitted_at: "2024-12-03T10:00:00Z",
    manager_rating: 5,
    manager_comments: "Excellent performance. Sarah has shown great initiative and technical leadership.",
    manager_assessment: [
      { question_id: "q1", answer: "Outstanding contributions to quality initiatives" },
      { question_id: "q2", answer: "Handled complexity well" },
      { question_id: "q3", answer: 5 },
      { question_id: "q4", answer: 5 },
      { question_id: "q5", answer: "Ready for tech lead role" },
    ],
    manager_submitted_at: "2024-12-08T16:00:00Z",
    final_rating: 5,
    created_at: "2024-11-01T10:00:00Z",
    updated_at: "2024-12-08T16:00:00Z",
  },
  {
    id: "review-3",
    cycle: {
      id: "cycle-1",
      name: "2024 Annual Performance Review",
      end_date: "2024-12-31",
    },
    employee: {
      id: "emp-3",
      email: "mike.johnson@company.com",
      employee_id: "EMP102",
      first_name: "Mike",
      last_name: "Johnson",
      role: "employee",
    },
    manager: {
      id: "mgr-1",
      email: "manager@company.com",
      employee_id: "EMP010",
      first_name: "Jane",
      last_name: "Manager",
      role: "manager",
    },
    template: {
      id: "template-1",
      name: "Standard Performance Review",
    },
    status: "self_review_pending",
    self_rating: null,
    self_comments: "",
    self_assessment: [],
    self_submitted_at: null,
    manager_rating: null,
    manager_comments: "",
    manager_assessment: [],
    manager_submitted_at: null,
    final_rating: null,
    created_at: "2024-11-01T10:00:00Z",
    updated_at: "2024-11-01T10:00:00Z",
  },
];

// Helper to filter and paginate
function filterReviews(reviews: PerformanceReview[], filters: ReviewFilterParams = {}) {
  let filtered = [...reviews];

  if (filters.cycle_id) {
    filtered = filtered.filter((r) => r.cycle.id === filters.cycle_id);
  }
  if (filters.status) {
    filtered = filtered.filter((r) => r.status === filters.status);
  }
  if (filters.employee_id) {
    filtered = filtered.filter((r) => r.employee.id === filters.employee_id);
  }
  if (filters.manager_id) {
    filtered = filtered.filter((r) => r.manager.id === filters.manager_id);
  }
  if (filters.search) {
    const search = filters.search.toLowerCase();
    filtered = filtered.filter(
      (r) =>
        r.employee.first_name.toLowerCase().includes(search) ||
        r.employee.last_name.toLowerCase().includes(search) ||
        r.employee.email.toLowerCase().includes(search)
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

function filterCycles(cycles: ReviewCycle[], filters: ReviewCycleFilterParams = {}) {
  let filtered = [...cycles];

  if (filters.status) {
    filtered = filtered.filter((c) => c.status === filters.status);
  }
  if (filters.search) {
    const search = filters.search.toLowerCase();
    filtered = filtered.filter(
      (c) =>
        c.name.toLowerCase().includes(search) ||
        c.description.toLowerCase().includes(search)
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

export const performanceMockApi = {
  // ── Employee Reviews ─────────────────────────────────────────────────────────

  async getMyReviews(filters?: ReviewFilterParams): Promise<PaginatedReviews> {
    await delay(300);
    // In real app, would filter by current user
    return filterReviews(mockReviews, filters);
  },

  async getMyReview(id: string): Promise<PerformanceReview> {
    await delay(200);
    const review = mockReviews.find((r) => r.id === id);
    if (!review) throw new Error("Review not found");
    return review;
  },

  async submitSelfReview(id: string, payload: SubmitSelfReviewPayload): Promise<PerformanceReview> {
    await delay(400);
    const review = mockReviews.find((r) => r.id === id);
    if (!review) throw new Error("Review not found");

    return {
      ...review,
      self_rating: payload.self_rating,
      self_comments: payload.self_comments,
      self_assessment: payload.self_assessment,
      self_submitted_at: new Date().toISOString(),
      status: "self_review_submitted",
      updated_at: new Date().toISOString(),
    };
  },

  // ── Manager Reviews ──────────────────────────────────────────────────────────

  async getTeamReviews(filters?: ReviewFilterParams): Promise<PaginatedReviews> {
    await delay(300);
    // In real app, would filter by manager's team
    return filterReviews(mockReviews, filters);
  },

  async getTeamReview(id: string): Promise<PerformanceReview> {
    await delay(200);
    const review = mockReviews.find((r) => r.id === id);
    if (!review) throw new Error("Review not found");
    return review;
  },

  async submitManagerReview(
    id: string,
    payload: SubmitManagerReviewPayload
  ): Promise<PerformanceReview> {
    await delay(400);
    const review = mockReviews.find((r) => r.id === id);
    if (!review) throw new Error("Review not found");

    return {
      ...review,
      manager_rating: payload.manager_rating,
      manager_comments: payload.manager_comments,
      manager_assessment: payload.manager_assessment,
      manager_submitted_at: new Date().toISOString(),
      final_rating: payload.final_rating || payload.manager_rating,
      status: "completed",
      updated_at: new Date().toISOString(),
    };
  },

  // ── Admin Review Cycles ──────────────────────────────────────────────────────

  async getReviewCycles(filters?: ReviewCycleFilterParams): Promise<PaginatedReviewCycles> {
    await delay(300);
    return filterCycles(mockCycles, filters);
  },

  async getReviewCycle(id: string): Promise<ReviewCycle> {
    await delay(200);
    const cycle = mockCycles.find((c) => c.id === id);
    if (!cycle) throw new Error("Cycle not found");
    return cycle;
  },

  async createReviewCycle(payload: CreateReviewCyclePayload): Promise<ReviewCycle> {
    await delay(400);
    const newCycle: ReviewCycle = {
      id: `cycle-${Date.now()}`,
      ...payload,
      description: payload.description || "",
      status: payload.status || "draft",
      created_by: {
        id: "admin-1",
        email: "admin@company.com",
        employee_id: "EMP001",
        first_name: "Admin",
        last_name: "User",
        role: "admin",
      },
      total_reviews: 0,
      completed_reviews: 0,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };
    return newCycle;
  },

  async updateReviewCycle(id: string, payload: UpdateReviewCyclePayload): Promise<ReviewCycle> {
    await delay(400);
    const cycle = mockCycles.find((c) => c.id === id);
    if (!cycle) throw new Error("Cycle not found");
    return {
      ...cycle,
      ...payload,
      updated_at: new Date().toISOString(),
    };
  },

  // ── Admin Reviews ────────────────────────────────────────────────────────────

  async getAllReviews(filters?: ReviewFilterParams): Promise<PaginatedReviews> {
    await delay(300);
    return filterReviews(mockReviews, filters);
  },

  async getReviewTemplate(id: string): Promise<ReviewTemplate> {
    await delay(200);
    return mockTemplate;
  },

  // ── Analytics ────────────────────────────────────────────────────────────────

  async getReviewAnalytics(cycleId: string): Promise<ReviewAnalytics> {
    await delay(400);
    const cycle = mockCycles.find((c) => c.id === cycleId);
    if (!cycle) throw new Error("Cycle not found");

    const cycleReviews = mockReviews.filter((r) => r.cycle.id === cycleId);
    const completedReviews = cycleReviews.filter((r) => r.status === "completed");
    const ratings = completedReviews.map((r) => r.final_rating).filter((r) => r !== null) as number[];
    const avgRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;

    const ratingCounts: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    ratings.forEach((r) => ratingCounts[r]++);

    return {
      cycle_id: cycleId,
      cycle_name: cycle.name,
      total_reviews: cycle.total_reviews,
      completed_reviews: cycle.completed_reviews,
      pending_self_reviews: cycleReviews.filter((r) => r.status === "self_review_pending").length,
      pending_manager_reviews: cycleReviews.filter((r) => r.status === "manager_review_pending" || r.status === "self_review_submitted").length,
      completion_rate: (cycle.completed_reviews / cycle.total_reviews) * 100,
      average_rating: avgRating,
      rating_distribution: [1, 2, 3, 4, 5].map((rating) => ({
        rating: rating as any,
        count: ratingCounts[rating],
        percentage: ratings.length > 0 ? (ratingCounts[rating] / ratings.length) * 100 : 0,
      })),
    };
  },
};
