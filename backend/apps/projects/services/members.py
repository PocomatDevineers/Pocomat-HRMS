from django.db import IntegrityError, transaction
from django.utils import timezone

from accounts.models import User
from core.api.exceptions import (
    ConflictAppError,
    NotFoundAppError,
    PermissionDeniedAppError,
    ValidationAppError,
)
from core.services import record_audit
from notifications.models import NotificationType
from notifications.services import (
    create_notification,
    render_project_member_added,
    render_project_member_removed,
)
from projects.models import Project, ProjectMember, ProjectMemberRole, ProjectStatus
from projects.services.scope import can_manage_project


@transaction.atomic
def add_project_member(
    *,
    actor: User,
    project: Project,
    user: User,
    role_in_project: str = ProjectMemberRole.MEMBER,
    ip_address: str | None = None,
) -> ProjectMember:
    """Add an active member (lead or member) to a project."""
    if not can_manage_project(actor, project):
        raise PermissionDeniedAppError(
            "You do not have permission to manage members of this project.",
            code="permission_denied",
        )

    if project.status == ProjectStatus.ARCHIVED:
        raise ValidationAppError(
            "Cannot add members to an archived project.",
            code="project_archived",
        )

    if not user.is_active:
        raise ValidationAppError(
            "Cannot add an inactive user to a project.",
            code="user_inactive",
        )

    if role_in_project not in ProjectMemberRole.values:
        raise ValidationAppError(
            "Invalid project member role.",
            code="invalid_member_role",
            details={
                "role_in_project": [f"Role must be one of: {', '.join(ProjectMemberRole.values)}."]
            },
        )

    if ProjectMember.objects.filter(project=project, user=user, left_at__isnull=True).exists():
        raise ConflictAppError(
            "User is already an active member of this project.",
            code="project_member_already_active",
        )

    try:
        membership = ProjectMember.objects.create(
            project=project,
            user=user,
            role_in_project=role_in_project,
            joined_at=timezone.now(),
            left_at=None,
        )
    except IntegrityError as exc:
        raise ConflictAppError(
            "User is already an active member of this project.",
            code="project_member_already_active",
        ) from exc

    record_audit(
        actor=actor,
        action="project_member.added",
        target_type="ProjectMember",
        target_id=membership.id,
        before=None,
        after={
            "project_id": str(project.id),
            "user_id": str(user.id),
            "role_in_project": membership.role_in_project,
        },
        ip_address=ip_address,
    )
    title, message = render_project_member_added(
        project_name=project.name,
        role_in_project=membership.role_in_project,
    )
    create_notification(
        recipient=user,
        notification_type=NotificationType.PROJECT_MEMBER_ADDED,
        title=title,
        message=message,
        actor=actor,
        related_object_type="project",
        related_object_id=project.id,
    )
    return membership


@transaction.atomic
def remove_project_member(
    *,
    actor: User,
    project: Project,
    user: User,
    ip_address: str | None = None,
) -> ProjectMember:
    """Soft-remove an active member from a project by setting `left_at`."""
    if not can_manage_project(actor, project):
        raise PermissionDeniedAppError(
            "You do not have permission to manage members of this project.",
            code="permission_denied",
        )

    membership = (
        ProjectMember.objects.select_for_update()
        .filter(project=project, user=user, left_at__isnull=True)
        .first()
    )
    if membership is None:
        raise NotFoundAppError(
            "Active project membership not found for this user.",
            code="project_member_not_found",
        )

    membership.left_at = timezone.now()
    membership.save(update_fields=["left_at", "updated_at"])

    record_audit(
        actor=actor,
        action="project_member.removed",
        target_type="ProjectMember",
        target_id=membership.id,
        before={
            "project_id": str(project.id),
            "user_id": str(user.id),
            "role_in_project": membership.role_in_project,
            "left_at": None,
        },
        after={
            "project_id": str(project.id),
            "user_id": str(user.id),
            "role_in_project": membership.role_in_project,
            "left_at": membership.left_at.isoformat(),
        },
        ip_address=ip_address,
    )
    title, message = render_project_member_removed(project_name=project.name)
    create_notification(
        recipient=user,
        notification_type=NotificationType.PROJECT_MEMBER_REMOVED,
        title=title,
        message=message,
        actor=actor,
        related_object_type="project",
        related_object_id=project.id,
    )
    return membership
