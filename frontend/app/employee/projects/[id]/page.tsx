"use client";

import { use, Suspense, useMemo, useState } from "react";
import { useProjectById } from "@/hooks/useProjectById";
import { useProjectMembers } from "@/hooks/useProjectMembers";
import { useMyTasks } from "@/hooks/useMyTasks";
import { PageHeader } from "@/components/shared/pageHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { ErrorState } from "@/components/shared/ErrorState";
import { ProjectForm } from "@/components/projects/ProjectForm";
import { ProjectStatusBadge } from "@/components/projects/ProjectStatusBadge";
import { ProjectMemberBadge } from "@/components/projects/ProjectMemberBadge";
import { ProjectProgress } from "@/components/projects/ProjectProgress";
import { TeamManagementPanel } from "@/components/projects/TeamManagementPanel";
import { TaskAssignmentPanel } from "@/components/tasks/TaskAssignmentPanel";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Calendar, Building2, Users, User, Loader2, ArrowLeft, CheckCircle2, Pencil, X } from "lucide-react";
import { format } from "date-fns";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getCurrentUser } from "@/lib/auth";
import { canEditProject, canManageProjectMembers } from "@/lib/projectAccess";
import { projectService } from "@/services/projectService";
import { taskService } from "@/services/taskService";
import { getErrorMessage } from "@/lib/errorHelpers";
import type { ProjectMemberRole, UpdateProjectPayload } from "@/types/project";
import type { CreateTaskPayload, UpdateTaskPayload } from "@/types/task";

function ProjectDetailsContent({ id }: { id: string }) {
  const currentUser = getCurrentUser();
  const { data: project, loading: projectLoading, error: projectError, reload: reloadProject } = useProjectById(id);
  const memberParams = useMemo(() => ({ active_only: true }), []);
const taskParams = useMemo(() => ({ project: id }), [id]);

const { data: membersData, loading: membersLoading, reload: reloadMembers } =
  useProjectMembers(id, memberParams);
const { data: tasksData, loading: tasksLoading, reload: reloadTasks } =
  useMyTasks(taskParams);

  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  if (projectError) {
    return <ErrorState error={projectError} message="Failed to load project details" />;
  }

  if (projectLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!project) {
    return <EmptyState message="Project not found" description="The project you're looking for doesn't exist." />;
  }

  const members = membersData?.results || [];
  const tasks = tasksData?.results || [];
  const progress = project.status === "completed" ? 100 : project.status === "active" ? 65 : 20;
  const isLead = members.some(
    (m) => m.user.id === currentUser.id && m.role_in_project === "lead" && m.is_active,
  );
  const canManage = canManageProjectMembers(currentUser, project) || isLead;
  const canEdit = canEditProject(currentUser, project) || isLead;

  async function handleUpdateProject(payload: UpdateProjectPayload) {
    if (!project) return;
    setActionError(null);
    try {
      await projectService.updateProject(project.id, payload);
      setNotice("Project updated successfully!");
      setEditOpen(false);
      reloadProject();
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  async function handleAddMember(userId: string, role: ProjectMemberRole) {
    if (!project) return;
    setActionError(null);
    try {
      await projectService.addProjectMember(project.id, {
        user_id: userId,
        role_in_project: role,
      });
      setNotice(`Team member added successfully!`);
      reloadMembers();
      reloadProject();
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  async function handleRemoveMember(userId: string) {
    if (!project) return;
    setActionError(null);
    try {
      await projectService.removeProjectMember(project.id, userId);
      setNotice("Team member removed successfully.");
      reloadMembers();
      reloadProject();
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  async function handleCreateTask(payload: CreateTaskPayload) {
    setActionError(null);
    try {
      await taskService.createTask(payload);
      setNotice("Task created successfully!");
      reloadTasks();
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  async function handleUpdateTask(taskId: string, updates: UpdateTaskPayload) {
    setActionError(null);
    try {
      await taskService.updateTask(taskId, updates);
      setNotice("Task updated successfully!");
      reloadTasks();
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  async function handleDeleteTask(taskId: string) {
    setActionError(null);
    try {
      await taskService.deleteTask(taskId);
      setNotice("Task deleted successfully.");
      reloadTasks();
    } catch (err) {
      setActionError(getErrorMessage(err));
      throw err;
    }
  }

  return (
    <>
      <PageHeader
        title={project.name}
        description={project.description}
        breadcrumb={
          <Link href="/employee/projects" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
            <ArrowLeft className="h-4 w-4" />
            Back to My Projects
          </Link>
        }
        actions={
          <div className="flex items-center gap-2">
            <ProjectStatusBadge status={project.status} />
            {canEdit ? (
              <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="mr-1.5 h-3.5 w-3.5" />
                Edit Project
              </Button>
            ) : null}
          </div>
        }
      />

      <Dialog open={editOpen} onOpenChange={setEditOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Project</DialogTitle>
          </DialogHeader>
          <ProjectForm
            project={project}
            onSubmit={handleUpdateProject}
            onCancel={() => setEditOpen(false)}
            submitLabel="Save Changes"
          />
        </DialogContent>
      </Dialog>

      {/* Notifications */}
      {notice && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-primary/20 bg-secondary/70 px-4 py-3 text-sm font-medium text-primary">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span className="flex-1">{notice}</span>
          <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {actionError && (
        <div className="mb-4 flex items-center gap-2 rounded-xl border border-destructive/25 bg-destructive/10 px-4 py-3 text-sm text-destructive">
          <X className="h-4 w-4 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="space-y-6">
        {/* Progress Card */}
        <Card className="p-6">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">
            Project Progress
          </h3>
          <ProjectProgress percentage={progress} />
        </Card>

        {/* Project Information */}
        <Card className="p-6">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted-foreground">Details</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            {/* Created By */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <User className="h-4 w-4" />
                <span>Created By</span>
              </div>
              <p className="text-sm font-medium">
                {project.created_by.first_name} {project.created_by.last_name}
              </p>
            </div>

            {/* Department */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Building2 className="h-4 w-4" />
                <span>Department</span>
              </div>
              <p className="text-sm font-medium">{project.department?.name || "No department"}</p>
            </div>

            {/* Start Date */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>Start Date</span>
              </div>
              <p className="text-sm font-medium">{format(new Date(project.start_date), "MMM d, yyyy")}</p>
            </div>

            {/* End Date */}
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Calendar className="h-4 w-4" />
                <span>End Date</span>
              </div>
              <p className="text-sm font-medium">
                {project.end_date ? format(new Date(project.end_date), "MMM d, yyyy") : "Not set"}
              </p>
            </div>
          </div>
        </Card>

        {/* Team Members - Use TeamManagementPanel if user can manage, else simple display */}
        {canManage ? (
          <TeamManagementPanel
            project={project}
            members={members}
            currentUser={currentUser}
            loading={membersLoading}
            onAddMember={handleAddMember}
            onRemoveMember={handleRemoveMember}
          />
        ) : (
          <Card className="p-6">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Team Members</h3>
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="h-4 w-4" />
                <span>{project.active_member_count} active</span>
              </div>
            </div>

            {membersLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
              </div>
            ) : members.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted-foreground">No team members found</p>
            ) : (
              <div className="space-y-3">
                {members.map((member) => (
                  <div key={member.id} className="flex items-center justify-between rounded-lg border p-3">
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                        {member.user.first_name[0]}
                        {member.user.last_name[0]}
                      </div>
                      <div>
                        <p className="text-sm font-medium">
                          {member.user.first_name} {member.user.last_name}
                        </p>
                        <p className="text-xs text-muted-foreground">{member.user.email}</p>
                      </div>
                    </div>
                    <ProjectMemberBadge role={member.role_in_project} />
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* Task Assignment Panel - MOCK ONLY */}
        <TaskAssignmentPanel
          project={project}
          members={members}
          tasks={tasks}
          currentUser={currentUser}
          loading={tasksLoading}
          onCreateTask={handleCreateTask}
          onUpdateTask={handleUpdateTask}
          onDeleteTask={handleDeleteTask}
        />
      </div>
    </>
  );
}

export default function EmployeeProjectDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <div className="p-4 sm:p-6 md:p-8">
      <Suspense
        fallback={
          <div className="flex items-center justify-center py-12">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
          </div>
        }
      >
        <ProjectDetailsWrapper params={params} />
      </Suspense>
    </div>
  );
}

function ProjectDetailsWrapper({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <ProjectDetailsContent id={id} />;
}
