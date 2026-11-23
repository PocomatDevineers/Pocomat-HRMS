from django.db.models import Q, QuerySet

from accounts.models import User, UserRole
from organization.models import DepartmentMembership


def get_managed_department_ids(user: User) -> QuerySet:
    """Return a queryset of active Department UUIDs managed by `user`.

    A user manages a department iff they have an open (`end_date IS NULL`)
    membership with `is_manager=True` in an active department.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return DepartmentMembership.objects.none().values_list("department_id", flat=True)

    return (
        DepartmentMembership.objects.filter(
            user=user,
            is_manager=True,
            end_date__isnull=True,
            department__is_active=True,
        )
        .values_list("department_id", flat=True)
        .distinct()
    )


def get_visible_user_ids(user: User) -> QuerySet:
    """Return a queryset of User UUIDs visible to `user`.

    - Admin: all users.
    - Manager: active members of departments they manage (plus self).
    - Employee / Intern / Student: self only.
    """
    if user is None or not getattr(user, "is_authenticated", False) or not user.is_active:
        return User.objects.none().values_list("id", flat=True)

    if user.role == UserRole.ADMIN:
        return User.objects.values_list("id", flat=True)

    managed_dept_ids = get_managed_department_ids(user)
    if managed_dept_ids.exists():
        return (
            User.objects.filter(
                Q(id=user.id)
                | Q(
                    department_memberships__department_id__in=managed_dept_ids,
                    department_memberships__end_date__isnull=True,
                )
            )
            .values_list("id", flat=True)
            .distinct()
        )

    return User.objects.filter(id=user.id).values_list("id", flat=True)


def can_manage_user(actor: User, target: User) -> bool:
    """Return True if `actor` has management authority over `target`.

    - Admin: True for any target.
    - Manager: True if `target` has an open membership in any active department
      managed by `actor`.
    - Employee / Intern / Student: False.
    """
    if actor is None or not getattr(actor, "is_authenticated", False) or not actor.is_active:
        return False

    if actor.role == UserRole.ADMIN:
        return True

    managed_dept_ids = get_managed_department_ids(actor)
    return DepartmentMembership.objects.filter(
        user=target,
        department_id__in=managed_dept_ids,
        end_date__isnull=True,
    ).exists()
