from datetime import date
from itertools import count

from accounts.models import User, UserRole
from core.models import PolicySetting
from organization.models import Department, DepartmentMembership, EmployeeProfile

_user_seq = count(1)
_dept_seq = count(1)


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
