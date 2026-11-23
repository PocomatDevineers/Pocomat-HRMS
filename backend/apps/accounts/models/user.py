from django.contrib.auth.models import AbstractBaseUser, BaseUserManager, PermissionsMixin
from django.db import models
from django.db.models.functions import Lower

from core.models import UUIDTimestampedModel


class UserRole(models.TextChoices):
    ADMIN = "admin", "Admin"
    EMPLOYEE = "employee", "Employee"
    INTERN = "intern", "Intern"
    STUDENT = "student", "Student"


class UserManager(BaseUserManager):
    """Custom manager using lowercase email as the unique login identifier."""

    @classmethod
    def normalize_email(cls, email: str) -> str:
        return (email or "").strip().lower()

    def create_user(
        self,
        email: str,
        employee_id: str,
        password: str | None = None,
        **extra_fields,
    ):
        if not email:
            raise ValueError("Users must have an email address.")
        if not employee_id:
            raise ValueError("Users must have an employee_id.")

        email = self.normalize_email(email)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        extra_fields.setdefault("role", UserRole.EMPLOYEE)
        extra_fields.setdefault("must_change_password", True)

        user = self.model(email=email, employee_id=employee_id.strip(), **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(
        self,
        email: str,
        employee_id: str,
        password: str,
        **extra_fields,
    ):
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("role", UserRole.ADMIN)
        extra_fields.setdefault("must_change_password", False)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Superuser must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Superuser must have is_superuser=True.")

        return self.create_user(
            email=email,
            employee_id=employee_id,
            password=password,
            **extra_fields,
        )


class User(AbstractBaseUser, PermissionsMixin, UUIDTimestampedModel):
    """Custom HR user model.

    Email is the unique (case-insensitive) login identifier.
    `is_staff` and `is_superuser` are technical Django flags, not HR roles.
    Manager is not a role; management authority derives from DepartmentMembership.
    """

    email = models.EmailField(max_length=254, unique=True)
    employee_id = models.CharField(max_length=32, unique=True)
    role = models.CharField(
        max_length=20,
        choices=UserRole.choices,
        default=UserRole.EMPLOYEE,
        db_index=True,
    )
    is_active = models.BooleanField(default=True, db_index=True)
    must_change_password = models.BooleanField(default=True)
    password_changed_at = models.DateTimeField(null=True, blank=True)

    # Technical Django flags only (never used for HR authorization)
    is_staff = models.BooleanField(default=False)
    is_superuser = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["employee_id"]

    class Meta:
        db_table = "accounts_user"
        ordering = ["employee_id"]
        constraints = [
            models.UniqueConstraint(
                Lower("email"),
                name="uq_accounts_user_email_ci",
            ),
            models.CheckConstraint(
                condition=models.Q(role__in=UserRole.values),
                name="ck_accounts_user_role_valid",
            ),
            models.CheckConstraint(
                condition=~models.Q(employee_id=""),
                name="ck_accounts_user_employee_id_non_empty",
            ),
            models.CheckConstraint(
                condition=~models.Q(email=""),
                name="ck_accounts_user_email_non_empty",
            ),
        ]

    def save(self, *args, **kwargs):
        if self.email:
            self.email = self.email.strip().lower()
        if self.employee_id:
            self.employee_id = self.employee_id.strip()
        super().save(*args, **kwargs)

    @property
    def is_hr_admin(self) -> bool:
        return self.is_active and self.role == UserRole.ADMIN

    def __str__(self) -> str:
        return f"{self.employee_id} <{self.email}>"
