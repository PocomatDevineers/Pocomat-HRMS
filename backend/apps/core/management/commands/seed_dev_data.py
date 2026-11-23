import os
from datetime import date
from decimal import Decimal

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import User, UserRole
from leave_request.models import Holiday, LeaveBalance, LeaveType
from leave_request.services import get_leave_year
from organization.models import Department, DepartmentMembership, EmployeeProfile

DEV_DEFAULT_PASSWORD = "DevPassword!123"
ALLOWED_SETTINGS_MODULES = frozenset(
    {
        "config.settings.development",
        "config.settings.test",
    }
)


class Command(BaseCommand):
    help = "Seed development-only sample departments, users, and memberships (idempotent)."

    @transaction.atomic
    def handle(self, *args, **options):
        settings_module = os.environ.get("DJANGO_SETTINGS_MODULE", "")
        if settings_module not in ALLOWED_SETTINGS_MODULES:
            raise CommandError(
                "seed_dev_data may only run with development or test settings "
                f"(got DJANGO_SETTINGS_MODULE={settings_module!r})."
            )

        departments_spec = [
            ("Engineering", "ENG", "Software engineering, backend, and frontend teams."),
            ("Product", "PRD", "Product management and UX design."),
            ("Operations", "OPS", "People operations, finance, and administration."),
        ]
        departments: dict[str, Department] = {}
        for name, code, description in departments_spec:
            dept, _ = Department.objects.get_or_create(
                code=code,
                defaults={
                    "name": name,
                    "description": description,
                    "is_active": True,
                },
            )
            departments[code] = dept

        users_spec = [
            {
                "employee_id": "EMP-0001",
                "email": "admin@pocomat.com",
                "role": UserRole.ADMIN,
                "first_name": "Asha",
                "last_name": "Adhikari",
                "designation": "HR & Operations Admin",
                "phone": "+977-9800000001",
                "join_date": date(2024, 1, 15),
                "is_staff": True,
                "is_superuser": True,
            },
            {
                "employee_id": "EMP-0002",
                "email": "maya.manager@pocomat.com",
                "role": UserRole.EMPLOYEE,
                "first_name": "Maya",
                "last_name": "Gurung",
                "designation": "Head of Engineering & Product",
                "phone": "+977-9800000002",
                "join_date": date(2024, 3, 1),
            },
            {
                "employee_id": "EMP-0003",
                "email": "rohan.lead@pocomat.com",
                "role": UserRole.EMPLOYEE,
                "first_name": "Rohan",
                "last_name": "Shrestha",
                "designation": "Engineering Manager",
                "phone": "+977-9800000003",
                "join_date": date(2024, 5, 10),
            },
            {
                "employee_id": "EMP-0004",
                "email": "bikash.dev@pocomat.com",
                "role": UserRole.EMPLOYEE,
                "first_name": "Bikash",
                "last_name": "Thapa",
                "designation": "Senior Software Engineer",
                "phone": "+977-9800000004",
                "join_date": date(2024, 7, 1),
            },
            {
                "employee_id": "EMP-0005",
                "email": "sita.product@pocomat.com",
                "role": UserRole.EMPLOYEE,
                "first_name": "Sita",
                "last_name": "Karki",
                "designation": "Product Designer",
                "phone": "+977-9800000005",
                "join_date": date(2024, 8, 15),
            },
            {
                "employee_id": "EMP-0006",
                "email": "nischal.ops@pocomat.com",
                "role": UserRole.EMPLOYEE,
                "first_name": "Nischal",
                "last_name": "Bhattarai",
                "designation": "Operations Coordinator",
                "phone": "+977-9800000006",
                "join_date": date(2024, 9, 1),
            },
            {
                "employee_id": "EMP-0007",
                "email": "prisha.intern@pocomat.com",
                "role": UserRole.INTERN,
                "first_name": "Prisha",
                "last_name": "Maharjan",
                "designation": "Software Engineering Intern",
                "phone": "+977-9800000007",
                "join_date": date(2026, 9, 1),
            },
            {
                "employee_id": "EMP-0008",
                "email": "kiran.student@pocomat.com",
                "role": UserRole.STUDENT,
                "first_name": "Kiran",
                "last_name": "Tamang",
                "designation": "Research Student",
                "phone": "+977-9800000008",
                "join_date": date(2026, 10, 1),
            },
        ]

        users: dict[str, User] = {}
        for spec in users_spec:
            user = User.objects.filter(email__iexact=spec["email"]).first()
            if user is None:
                user = User.objects.create_user(
                    email=spec["email"],
                    employee_id=spec["employee_id"],
                    password=DEV_DEFAULT_PASSWORD,
                    role=spec["role"],
                    is_active=True,
                    must_change_password=False,
                    is_staff=spec.get("is_staff", False),
                    is_superuser=spec.get("is_superuser", False),
                )
            EmployeeProfile.objects.get_or_create(
                user=user,
                defaults={
                    "first_name": spec["first_name"],
                    "last_name": spec["last_name"],
                    "designation": spec["designation"],
                    "phone": spec["phone"],
                    "join_date": spec["join_date"],
                },
            )
            users[spec["employee_id"]] = user

        # Memberships:
        # - EMP-0002 (Maya): manager of BOTH ENG and PRD (manager-in-two-departments case)
        # - EMP-0003 (Rohan): second manager of ENG (multiple managers per department)
        # - EMP-0004 (Bikash): member of both ENG and OPS (multi-department member)
        memberships_spec = [
            ("EMP-0001", "OPS", False, date(2024, 1, 15)),
            ("EMP-0002", "ENG", True, date(2024, 3, 1)),
            ("EMP-0002", "PRD", True, date(2024, 3, 1)),
            ("EMP-0003", "ENG", True, date(2024, 5, 10)),
            ("EMP-0004", "ENG", False, date(2024, 7, 1)),
            ("EMP-0004", "OPS", False, date(2025, 1, 1)),
            ("EMP-0005", "PRD", False, date(2024, 8, 15)),
            ("EMP-0006", "OPS", False, date(2024, 9, 1)),
            ("EMP-0007", "ENG", False, date(2026, 9, 1)),
            ("EMP-0008", "PRD", False, date(2026, 10, 1)),
        ]
        for emp_id, dept_code, is_manager, start_date in memberships_spec:
            DepartmentMembership.objects.get_or_create(
                user=users[emp_id],
                department=departments[dept_code],
                end_date=None,
                defaults={
                    "is_manager": is_manager,
                    "start_date": start_date,
                },
            )

        # Small dev-only set of leave types, sample holiday, and current-year balances
        leave_types_spec = [
            ("Annual Leave", "AL", True, True, True),
            ("Sick Leave", "SL", True, True, True),
            ("Unpaid Leave", "UL", False, False, True),
        ]
        leave_types: dict[str, LeaveType] = {}
        for name, code, is_paid, tracks_balance, requires_approval in leave_types_spec:
            lt, _ = LeaveType.objects.get_or_create(
                code=code,
                defaults={
                    "name": name,
                    "is_paid": is_paid,
                    "tracks_balance": tracks_balance,
                    "requires_approval": requires_approval,
                    "is_active": True,
                },
            )
            leave_types[code] = lt

        current_leave_year = get_leave_year()
        Holiday.objects.get_or_create(
            date=date(current_leave_year, 1, 1),
            defaults={"name": "New Year's Day"},
        )

        # Allocate dev balances (different allowances by role, stored as data not code)
        role_allocations = {
            UserRole.ADMIN: {"AL": Decimal("18.0"), "SL": Decimal("12.0")},
            UserRole.EMPLOYEE: {"AL": Decimal("18.0"), "SL": Decimal("12.0")},
            UserRole.INTERN: {"AL": Decimal("6.0"), "SL": Decimal("6.0")},
            UserRole.STUDENT: {"AL": Decimal("4.0"), "SL": Decimal("4.0")},
        }
        for user in users.values():
            for code, days in role_allocations.get(user.role, {}).items():
                LeaveBalance.objects.get_or_create(
                    user=user,
                    leave_type=leave_types[code],
                    year=current_leave_year,
                    defaults={"allocated_days": days, "used_days": Decimal("0.0")},
                )

        self.stdout.write(self.style.SUCCESS("Development seed data is ready."))
        self.stdout.write(f"Default password for seeded accounts: {DEV_DEFAULT_PASSWORD}")
        self.stdout.write("  Admin:    admin@pocomat.com (EMP-0001)")
        self.stdout.write("  Manager:  maya.manager@pocomat.com (EMP-0002, manages ENG & PRD)")
        self.stdout.write("  Manager:  rohan.lead@pocomat.com (EMP-0003, co-manages ENG)")
        self.stdout.write("  Employee: bikash.dev@pocomat.com (EMP-0004, in ENG & OPS)")
        self.stdout.write("  Intern:   prisha.intern@pocomat.com (EMP-0007, in ENG)")
        self.stdout.write("  Student:  kiran.student@pocomat.com (EMP-0008, in PRD)")
