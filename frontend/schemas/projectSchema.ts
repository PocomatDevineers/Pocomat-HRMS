// Validation schemas for project forms

import type { ProjectMemberRole, ProjectStatus } from "@/types/project";

// ── Create Project Form ───────────────────────────────────────────────────────

export interface CreateProjectFormValues {
  name: string;
  description: string;
  status: ProjectStatus;
  start_date: string; // YYYY-MM-DD
  end_date: string;
  department_id: string;
}

export const createProjectDefaults: CreateProjectFormValues = {
  name: "",
  description: "",
  status: "planning",
  start_date: "",
  end_date: "",
  department_id: "",
};

export function validateCreateProject(values: CreateProjectFormValues) {
  const errors: Partial<Record<keyof CreateProjectFormValues, string>> = {};

  if (!values.name.trim()) {
    errors.name = "Project name is required.";
  } else if (values.name.trim().length > 160) {
    errors.name = "Name must be 160 characters or fewer.";
  }

  if (values.start_date && values.end_date) {
    if (new Date(values.end_date) < new Date(values.start_date)) {
      errors.end_date = "End date cannot be earlier than start date.";
    }
  }

  return errors;
}

// ── Update Project Form ───────────────────────────────────────────────────────

export interface UpdateProjectFormValues {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  start_date?: string;
  end_date?: string | null;
  department_id?: string | null;
}

export function validateUpdateProject(values: UpdateProjectFormValues) {
  const errors: Partial<Record<keyof UpdateProjectFormValues, string>> = {};

  if (values.name !== undefined) {
    if (!values.name.trim()) {
      errors.name = "Name cannot be blank.";
    } else if (values.name.trim().length > 160) {
      errors.name = "Name must be 160 characters or fewer.";
    }
  }

  if (values.start_date && values.end_date) {
    if (new Date(values.end_date) < new Date(values.start_date)) {
      errors.end_date = "End date cannot be earlier than start date.";
    }
  }

  return errors;
}

// ── Add Project Member Form ───────────────────────────────────────────────────

export interface AddProjectMemberFormValues {
  user_id: string;
  role_in_project: ProjectMemberRole;
}

export const addProjectMemberDefaults: AddProjectMemberFormValues = {
  user_id: "",
  role_in_project: "member",
};

export function validateAddProjectMember(values: AddProjectMemberFormValues) {
  const errors: Partial<Record<keyof AddProjectMemberFormValues, string>> = {};

  if (!values.user_id) {
    errors.user_id = "Please select a user.";
  }

  return errors;
}
