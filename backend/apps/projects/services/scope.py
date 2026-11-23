from django.db.models import Q, QuerySet

from accounts.models import User, UserRole
from organization.models import Department
from organization.services import get_managed_department_ids
from projects.models import Project, ProjectMember, ProjectMemberRole


def is_active_project_member(user: User, project: Project) -> bool:
    """Return True if `user` is currently an active member (`left_at IS NULL`) of `project`."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return False
    return ProjectMember.objects.filter(
        project=project,
        user=user,
        left_at__isnull=True,
    ).exists()


def is_project_lead(user: User, project: Project) -> bool:
    """Return True if `user` is currently an active lead of `project`."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return False
    return ProjectMember.objects.filter(
        project=project,
        user=user,
        role_in_project=ProjectMemberRole.LEAD,
        left_at__isnull=True,
    ).exists()


def can_create_project(user: User, department: Department | None = None) -> bool:
    """Return True if `user` may create a project (optionally scoped to `department`).

    - Admin: may create any project (with or without a department).
    - Active department manager: may create projects for departments they manage.
    - Others: False.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return False
    if user.role == UserRole.ADMIN:
        return True
    if department is None:
        return False
    return get_managed_department_ids(user).filter(department_id=department.id).exists()


def can_archive_project(user: User, project: Project) -> bool:
    """Return True if `user` may archive `project` (Admin or manager of the project's department)."""
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return False
    if user.role == UserRole.ADMIN:
        return True
    if project.department_id is None:
        return False
    return get_managed_department_ids(user).filter(department_id=project.department_id).exists()


def can_manage_project(user: User, project: Project) -> bool:
    """Return True if `user` may edit `project` details and manage its members.

    - Admin: True.
    - Manager of `project.department`: True.
    - Active `lead` of `project` (any role): True.
    """
    if can_archive_project(user, project):
        return True
    return is_project_lead(user, project)


def get_visible_projects_queryset(user: User) -> QuerySet[Project]:
    """Return a queryset of `Project` rows visible to `user`.

    - Admin: all projects.
    - Active department manager: projects in managed departments OR active memberships.
    - Employee / Intern / Student: only projects where `user` is an active member.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return Project.objects.none()

    if user.role == UserRole.ADMIN:
        return Project.objects.all()

    managed_dept_ids = get_managed_department_ids(user)
    active_member_q = Q(members__user=user, members__left_at__isnull=True)
    if managed_dept_ids.exists():
        return Project.objects.filter(
            Q(department_id__in=managed_dept_ids) | active_member_q
        ).distinct()

    return Project.objects.filter(active_member_q).distinct()
