from datetime import date
from decimal import Decimal
from itertools import count

from django.utils import timezone

from accounts.models import User, UserRole
from core.models import PolicySetting
from leave_request.models import Holiday, LeaveBalance, LeaveType
from organization.models import Department, DepartmentMembership, EmployeeProfile
from projects.models import Project, ProjectMember, ProjectMemberRole, ProjectStatus
from reports.models import DailyReport, ReportReview, ReportReviewStatus, ReportStatus

_user_seq = count(1)
_dept_seq = count(1)
_proj_seq = count(1)
_lt_seq = count(1)


def create_user(
    *,
    email: str | None = None,
    employee_id: str | None = None,
    password: str = "TestPassword!123",
    role: str = UserRole.EMPLOYEE,
    is_active: bool = True,
    must_change_password: bool = False,
    first_name: str = "Test",
    last_name: str | None = None,
    designation: str = "Engineer",
    phone: str = "",
    join_date: date | None = None,
    with_profile: bool = True,
) -> User:
    seq = next(_user_seq)
    resolved_emp_id = employee_id or f"EMP-{seq:04d}"
    resolved_email = email or f"user{seq}@pocomat.com"
    resolved_last = last_name or f"User{seq}"

    user = User.objects.create_user(
        email=resolved_email,
        employee_id=resolved_emp_id,
        password=password,
        role=role,
        is_active=is_active,
        must_change_password=must_change_password,
    )
    if with_profile:
        EmployeeProfile.objects.create(
            user=user,
            first_name=first_name,
            last_name=resolved_last,
            designation=designation,
            phone=phone,
            join_date=join_date or date(2026, 1, 1),
        )
    return user


def create_admin(**kwargs) -> User:
    kwargs.setdefault("role", UserRole.ADMIN)
    kwargs.setdefault("first_name", "Admin")
    return create_user(**kwargs)


def create_department(
    *,
    name: str | None = None,
    code: str | None = None,
    description: str = "",
    is_active: bool = True,
) -> Department:
    seq = next(_dept_seq)
    return Department.objects.create(
        name=name or f"Department {seq}",
        code=code or f"DEP{seq}",
        description=description,
        is_active=is_active,
    )


def create_membership(
    *,
    user: User,
    department: Department,
    is_manager: bool = False,
    start_date: date | None = None,
    end_date: date | None = None,
) -> DepartmentMembership:
    return DepartmentMembership.objects.create(
        user=user,
        department=department,
        is_manager=is_manager,
        start_date=start_date or date(2026, 1, 1),
        end_date=end_date,
    )


def create_policy(
    *,
    key: str,
    value,
    effective_from: date,
    created_by: User | None = None,
) -> PolicySetting:
    return PolicySetting.objects.create(
        key=key,
        value=value,
        effective_from=effective_from,
        created_by=created_by,
    )


def create_project(
    *,
    created_by: User,
    name: str | None = None,
    description: str = "",
    status: str = ProjectStatus.ACTIVE,
    start_date: date | None = None,
    end_date: date | None = None,
    department: Department | None = None,
) -> Project:
    seq = next(_proj_seq)
    return Project.objects.create(
        name=name or f"Project {seq}",
        description=description,
        status=status,
        start_date=start_date or date(2026, 1, 1),
        end_date=end_date,
        department=department,
        created_by=created_by,
    )


def create_project_member(
    *,
    project: Project,
    user: User,
    role_in_project: str = ProjectMemberRole.MEMBER,
    joined_at=None,
    left_at=None,
) -> ProjectMember:
    return ProjectMember.objects.create(
        project=project,
        user=user,
        role_in_project=role_in_project,
        joined_at=joined_at or timezone.now(),
        left_at=left_at,
    )


def create_daily_report(
    *,
    author: User,
    report_date: date,
    content: str = "Completed assigned tasks for the day.",
    project: Project | None = None,
    status: str = ReportStatus.DRAFT,
    submitted_at=None,
) -> DailyReport:
    if status == ReportStatus.SUBMITTED and submitted_at is None:
        submitted_at = timezone.now()
    return DailyReport.objects.create(
        author=author,
        report_date=report_date,
        content=content,
        project=project,
        status=status,
        submitted_at=submitted_at,
    )


def create_report_review(
    *,
    report: DailyReport,
    reviewer: User,
    status: str = ReportReviewStatus.APPROVED,
    comment: str = "",
    reviewed_at=None,
) -> ReportReview:
    return ReportReview.objects.create(
        report=report,
        reviewer=reviewer,
        status=status,
        comment=comment,
        reviewed_at=reviewed_at or timezone.now(),
    )


def create_leave_type(
    *,
    name: str | None = None,
    code: str | None = None,
    is_paid: bool = True,
    tracks_balance: bool = True,
    requires_approval: bool = True,
    monthly_allowance: Decimal = Decimal("1.0"),
    carries_over: bool = False,
    carry_over_max_days: Decimal = Decimal("0.0"),
    is_active: bool = True,
) -> LeaveType:
    seq = next(_lt_seq)
    return LeaveType.objects.create(
        name=name or f"Leave Type {seq}",
        code=code or f"LT{seq}",
        is_paid=is_paid,
        tracks_balance=tracks_balance,
        requires_approval=requires_approval,
        monthly_allowance=monthly_allowance,
        carries_over=carries_over,
        carry_over_max_days=carry_over_max_days,
        is_active=is_active,
    )


def create_leave_balance(
    *,
    user: User,
    leave_type: LeaveType,
    period_start: date,
    carried_in_days: Decimal = Decimal("0.0"),
    allocated_days: Decimal = Decimal("1.0"),
    used_days: Decimal = Decimal("0.0"),
) -> LeaveBalance:
    return LeaveBalance.objects.create(
        user=user,
        leave_type=leave_type,
        period_start=period_start.replace(day=1),
        carried_in_days=carried_in_days,
        allocated_days=allocated_days,
        used_days=used_days,
    )


def create_holiday(*, holiday_date: date, name: str = "Public Holiday") -> Holiday:
    return Holiday.objects.create(date=holiday_date, name=name)
