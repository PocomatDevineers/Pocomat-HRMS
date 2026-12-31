from django.conf import settings
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiExample, OpenApiResponse, extend_schema
from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.api.filters import UserFilter
from accounts.api.permissions import PasswordChangeNotRequired
from accounts.api.serializers import (
    ActionReasonSerializer,
    AdminResetPasswordResponseSerializer,
    ChangePasswordRequestSerializer,
    GoogleLoginRequestSerializer,
    GoogleOAuthConfigResponseSerializer,
    LoginRequestSerializer,
    LoginResponseSerializer,
    LogoutRequestSerializer,
    MeUpdateRequestSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestResponseSerializer,
    PasswordResetRequestSerializer,
    RefreshRequestSerializer,
    TokenPairResponseSerializer,
    UserCreateRequestSerializer,
    UserCreateResponseSerializer,
    UserSerializer,
    UserUpdateRequestSerializer,
)
from accounts.api.throttles import LoginRateThrottle, PasswordResetRateThrottle
from accounts.models import User
from accounts.services import (
    activate_user,
    admin_reset_password,
    change_password,
    confirm_password_reset,
    create_account,
    deactivate_user,
    login_user,
    login_with_google,
    logout_user,
    refresh_tokens,
    request_password_reset,
    update_own_profile,
    update_user,
)
from core.api import ErrorEnvelopeSerializer, IsAdminRole, get_client_ip
from organization.services import get_visible_user_ids


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [LoginRateThrottle]

    @extend_schema(
        tags=["Auth"],
        auth=[],
        summary="Log in with email and password",
        description=(
            "Authenticates an active user using email (case-insensitive) and password, "
            "returning JWT access and refresh tokens plus `must_change_password`.\n\n"
            "**Rate limited** (`login` throttle scope).\n\n"
            "**Possible error codes:** `validation_error`, `invalid_credentials`, "
            "`account_inactive`, `rate_limit_exceeded`."
        ),
        request=LoginRequestSerializer,
        responses={
            200: LoginResponseSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid credentials (`invalid_credentials`) or deactivated user (`account_inactive`).",
            ),
            429: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Rate limit exceeded (`rate_limit_exceeded`).",
            ),
        },
        examples=[
            OpenApiExample(
                "Login Request",
                value={"email": "admin@pocomat.com", "password": "StrongPassword!123"},
                request_only=True,
            ),
        ],
    )
    def post(self, request):
        serializer = LoginRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = login_user(
            email=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
        )
        return Response(LoginResponseSerializer(result).data, status=status.HTTP_200_OK)


class GoogleOAuthConfigView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["Auth"],
        auth=[],
        summary="Get public Google OAuth sign-in configuration",
        description=(
            "Returns whether Google Sign-In is enabled and the public Google OAuth Client ID "
            "needed by the frontend to render the Google Sign-In button."
        ),
        responses={200: GoogleOAuthConfigResponseSerializer},
    )
    def get(self, request):
        client_id = getattr(settings, "GOOGLE_OAUTH_CLIENT_ID", "").strip()
        return Response(
            GoogleOAuthConfigResponseSerializer(
                {"enabled": bool(client_id), "client_id": client_id}
            ).data,
            status=status.HTTP_200_OK,
        )


class GoogleLoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [LoginRateThrottle]

    @extend_schema(
        tags=["Auth"],
        auth=[],
        summary="Log in with Google OAuth (registered accounts only)",
        description=(
            "Verifies a Google Identity Services ID token (`credential`) and authenticates "
            "the user **only if their verified email is already registered and active** in "
            "Pocomat HRMS. Unregistered Google accounts are rejected with 403 (`email_not_registered`).\n\n"
            "**Rate limited** (`login` throttle scope).\n\n"
            "**Possible error codes:** `validation_error`, `invalid_google_token`, "
            "`google_email_unverified`, `google_verification_failed`, `email_not_registered`, "
            "`account_inactive`, `google_oauth_not_configured`, `rate_limit_exceeded`."
        ),
        request=GoogleLoginRequestSerializer,
        responses={
            200: LoginResponseSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid/expired Google token or deactivated user.",
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Google email is not registered in Pocomat HRMS (`email_not_registered`).",
            ),
            429: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Rate limit exceeded (`rate_limit_exceeded`).",
            ),
        },
    )
    def post(self, request):
        serializer = GoogleLoginRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = login_with_google(credential=serializer.validated_data["credential"])
        return Response(LoginResponseSerializer(result).data, status=status.HTTP_200_OK)


class RefreshTokenView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    @extend_schema(
        tags=["Auth"],
        auth=[],
        summary="Rotate refresh token and issue new access token",
        description=(
            "Validates the provided refresh token, blacklists it, and returns a new "
            "access + refresh token pair. Fails if the user has been deactivated.\n\n"
            "**Possible error codes:** `validation_error`, `invalid_token`, `account_inactive`."
        ),
        request=RefreshRequestSerializer,
        responses={
            200: TokenPairResponseSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid/revoked token (`invalid_token`) or deactivated user (`account_inactive`).",
            ),
        },
        examples=[
            OpenApiExample(
                "Refresh Request",
                value={"refresh": "<jwt_refresh_token>"},
                request_only=True,
            ),
        ],
    )
    def post(self, request):
        serializer = RefreshRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = refresh_tokens(refresh_token_str=serializer.validated_data["refresh"])
        return Response(TokenPairResponseSerializer(result).data, status=status.HTTP_200_OK)


class LogoutView(APIView):
    """Allowed even when `must_change_password` is True."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Auth"],
        summary="Log out by blacklisting the refresh token",
        description=(
            "Revokes the provided refresh token. Allowed while `must_change_password` is true.\n\n"
            "**Auth:** Bearer JWT required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`validation_error`, `invalid_token`."
        ),
        request=LogoutRequestSerializer,
        responses={
            204: OpenApiResponse(description="Logged out successfully."),
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Invalid refresh token."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
        },
        examples=[
            OpenApiExample(
                "Logout Request",
                value={"refresh": "<jwt_refresh_token>"},
                request_only=True,
            ),
        ],
    )
    def post(self, request):
        serializer = LogoutRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        logout_user(refresh_token_str=serializer.validated_data["refresh"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class ChangePasswordView(APIView):
    """Allowed while `must_change_password` is True."""

    permission_classes = [IsAuthenticated]

    @extend_schema(
        tags=["Auth"],
        summary="Change current user's password",
        description=(
            "Validates the current password and Django password validators on the new password, "
            "clears `must_change_password`, updates `password_changed_at`, blacklists previous "
            "refresh tokens, and returns fresh JWT tokens.\n\n"
            "**Auth:** Bearer JWT required (permitted during forced first-login password change).\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, `validation_error`, "
            "`invalid_current_password`, `invalid_password`."
        ),
        request=ChangePasswordRequestSerializer,
        responses={
            200: TokenPairResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Incorrect current password or weak new password.",
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
        },
        examples=[
            OpenApiExample(
                "Change Password Request",
                value={
                    "current_password": "TempPassword!123",
                    "new_password": "MyNewStrongPassword!456",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request):
        serializer = ChangePasswordRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        tokens = change_password(
            user=request.user,
            current_password=serializer.validated_data["current_password"],
            new_password=serializer.validated_data["new_password"],
        )
        return Response(TokenPairResponseSerializer(tokens).data, status=status.HTTP_200_OK)


class PasswordResetRequestView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PasswordResetRateThrottle]

    @extend_schema(
        tags=["Auth"],
        auth=[],
        summary="Request a password reset email",
        description=(
            "Generates a single-use, expiring password reset token and emails it via "
            "Django's email backend (console in development). Always returns 200 regardless "
            "of whether the email exists.\n\n"
            "**Rate limited** (`password_reset` throttle scope).\n\n"
            "**Possible error codes:** `validation_error`, `rate_limit_exceeded`."
        ),
        request=PasswordResetRequestSerializer,
        responses={
            200: PasswordResetRequestResponseSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            429: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Rate limit exceeded."
            ),
        },
        examples=[
            OpenApiExample(
                "Password Reset Request",
                value={"email": "employee@pocomat.com"},
                request_only=True,
            ),
            OpenApiExample(
                "Password Reset Accepted",
                value={
                    "detail": "If an active account exists for this email, a password reset link has been sent."
                },
                response_only=True,
            ),
        ],
    )
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        request_password_reset(email=serializer.validated_data["email"])
        return Response(
            {
                "detail": (
                    "If an active account exists for this email, "
                    "a password reset link has been sent."
                )
            },
            status=status.HTTP_200_OK,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [PasswordResetRateThrottle]

    @extend_schema(
        tags=["Auth"],
        auth=[],
        summary="Confirm password reset with token",
        description=(
            "Verifies the single-use expiring `uid` + `token` pair, validates the new password, "
            "updates the user's password, and revokes outstanding refresh tokens.\n\n"
            "**Rate limited** (`password_reset` throttle scope).\n\n"
            "**Possible error codes:** `validation_error`, `invalid_reset_token`, "
            "`invalid_password`, `rate_limit_exceeded`."
        ),
        request=PasswordResetConfirmSerializer,
        responses={
            200: PasswordResetRequestResponseSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Invalid/expired token (`invalid_reset_token`) or weak password (`invalid_password`).",
            ),
            429: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Rate limit exceeded."
            ),
        },
        examples=[
            OpenApiExample(
                "Password Reset Confirm",
                value={
                    "uid": "Y2M4ZTIwOGEt...",
                    "token": "cj9d4a-3b1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f",
                    "new_password": "MyResetStrongPassword!789",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        confirm_password_reset(
            uid=serializer.validated_data["uid"],
            token=serializer.validated_data["token"],
            new_password=serializer.validated_data["new_password"],
        )
        return Response(
            {"detail": "Password has been reset successfully."},
            status=status.HTTP_200_OK,
        )


class MeView(APIView):
    """GET is allowed while `must_change_password` is True; PATCH requires PasswordChangeNotRequired."""

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAuthenticated(), PasswordChangeNotRequired()]
        return [IsAuthenticated()]

    @extend_schema(
        tags=["Me"],
        summary="Get current authenticated user",
        description=(
            "Returns the authenticated user's account, profile, and active department memberships. "
            "Allowed while `must_change_password` is true so the frontend can route to the "
            "password-change screen.\n\n"
            "**Auth:** Bearer JWT required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`."
        ),
        responses={
            200: UserSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
        },
    )
    def get(self, request):
        user = (
            User.objects.select_related("profile")
            .prefetch_related("department_memberships__department")
            .get(pk=request.user.pk)
        )
        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)

    @extend_schema(
        tags=["Me"],
        summary="Update current user's own profile",
        description=(
            "Partially updates the authenticated user's self-editable profile fields "
            "(`first_name`, `last_name`, `phone`). Role and designation changes require an Admin.\n\n"
            "**Auth:** Bearer JWT required (`must_change_password` must be false)."
        ),
        request=MeUpdateRequestSerializer,
        responses={
            200: UserSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
        },
    )
    def patch(self, request):
        serializer = MeUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        update_own_profile(
            actor=request.user,
            data=serializer.validated_data,
            ip_address=get_client_ip(request),
        )
        user = (
            User.objects.select_related("profile")
            .prefetch_related("department_memberships__department")
            .get(pk=request.user.pk)
        )
        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)


class UserListCreateView(generics.ListCreateAPIView):
    serializer_class = UserSerializer
    filterset_class = UserFilter
    ordering_fields = ["employee_id", "email", "role", "created_at", "is_active"]
    ordering = ["employee_id"]

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return User.objects.none()
        visible_ids = get_visible_user_ids(self.request.user)
        return (
            User.objects.filter(id__in=visible_ids)
            .select_related("profile")
            .prefetch_related("department_memberships__department")
            .order_by("employee_id")
        )

    @extend_schema(
        tags=["Users"],
        summary="List users scoped to caller's visibility",
        description=(
            "Returns a paginated list of users scoped at the queryset level:\n"
            "- **Admin**: all users\n"
            "- **Manager**: active members of departments they manage (plus self)\n"
            "- **Employee / Intern / Student**: self only\n\n"
            "**Auth:** Bearer JWT required (`must_change_password` must be false).\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`."
        ),
        responses={
            200: UserSerializer(many=True),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer,
                description="Password change required (`password_change_required`).",
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Users"],
        summary="Create a new user account (Admin only)",
        description=(
            "Creates a new user account and `EmployeeProfile`. Automatically assigns "
            "`employee_id` and suggests a company email unless overridden. Returns the "
            "generated `temporary_password` **once** and sets `must_change_password=true`. "
            "Records an `account.created` audit log entry.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `validation_error`, "
            "`email_already_exists`, `employee_id_already_exists`."
        ),
        request=UserCreateRequestSerializer,
        responses={
            201: UserCreateResponseSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            409: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Duplicate email or employee_id."
            ),
        },
        examples=[
            OpenApiExample(
                "Create Employee Request",
                value={
                    "first_name": "Aarav",
                    "last_name": "Sharma",
                    "role": "employee",
                    "designation": "Backend Engineer",
                    "phone": "+977-9800000001",
                    "join_date": "2026-11-19",
                },
                request_only=True,
            ),
        ],
    )
    def post(self, request, *args, **kwargs):
        serializer = UserCreateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, temporary_password = create_account(
            actor=request.user,
            ip_address=get_client_ip(request),
            **serializer.validated_data,
        )
        user = (
            User.objects.select_related("profile")
            .prefetch_related("department_memberships__department")
            .get(pk=user.pk)
        )
        payload = {"user": user, "temporary_password": temporary_password}
        return Response(
            UserCreateResponseSerializer(payload).data,
            status=status.HTTP_201_CREATED,
        )


class UserDetailUpdateView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer
    http_method_names = ["get", "patch", "head", "options"]
    lookup_field = "id"

    def get_permissions(self):
        if self.request.method == "PATCH":
            return [IsAuthenticated(), PasswordChangeNotRequired(), IsAdminRole()]
        return [IsAuthenticated(), PasswordChangeNotRequired()]

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return User.objects.none()
        visible_ids = get_visible_user_ids(self.request.user)
        return (
            User.objects.filter(id__in=visible_ids)
            .select_related("profile")
            .prefetch_related("department_memberships__department")
        )

    @extend_schema(
        tags=["Users"],
        summary="Retrieve a user (scoped to caller's visibility)",
        description=(
            "Returns a single user if visible to the caller; otherwise returns 404.\n\n"
            "**Auth:** Bearer JWT required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `not_found`."
        ),
        responses={
            200: UserSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Password change required."
            ),
            404: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="User not found or not visible."
            ),
        },
    )
    def get(self, request, *args, **kwargs):
        return super().get(request, *args, **kwargs)

    @extend_schema(
        tags=["Users"],
        summary="Update user or profile fields (Admin only)",
        description=(
            "Partially updates user (`email`, `role`) and/or `EmployeeProfile` fields. "
            "Role changes are recorded in `AuditLog` (`account.role_changed`).\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `validation_error`, "
            "`not_found`, `email_already_exists`."
        ),
        request=UserUpdateRequestSerializer,
        responses={
            200: UserSerializer,
            400: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Validation error."),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="User not found."),
            409: OpenApiResponse(response=ErrorEnvelopeSerializer, description="Email conflict."),
        },
        examples=[
            OpenApiExample(
                "Update Role and Designation",
                value={
                    "role": "employee",
                    "designation": "Senior Backend Engineer",
                    "reason": "Converted from intern to full-time employee",
                },
                request_only=True,
            ),
        ],
    )
    def patch(self, request, *args, **kwargs):
        target = self.get_object()
        serializer = UserUpdateRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        validated = dict(serializer.validated_data)
        reason = validated.pop("reason", "")
        user = update_user(
            actor=request.user,
            target=target,
            data=validated,
            reason=reason,
            ip_address=get_client_ip(request),
        )
        user = (
            User.objects.select_related("profile")
            .prefetch_related("department_memberships__department")
            .get(pk=user.pk)
        )
        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)


class UserDeactivateView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Users"],
        summary="Deactivate a user account (Admin only)",
        description=(
            "Sets `is_active=false`, revokes all refresh tokens, causes existing access "
            "tokens to fail on the next request, and records an `account.deactivated` audit log.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `cannot_deactivate_self`, `not_found`."
        ),
        request=ActionReasonSerializer,
        responses={
            200: UserSerializer,
            400: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Cannot deactivate self."
            ),
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="User not found."),
        },
        examples=[
            OpenApiExample(
                "Deactivate User",
                value={"reason": "Employment ended"},
                request_only=True,
            ),
        ],
    )
    def post(self, request, id):
        target = get_object_or_404(User, pk=id)
        serializer = ActionReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = deactivate_user(
            actor=request.user,
            target=target,
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        user = (
            User.objects.select_related("profile")
            .prefetch_related("department_memberships__department")
            .get(pk=user.pk)
        )
        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)


class UserActivateView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Users"],
        summary="Activate a user account (Admin only)",
        description=(
            "Sets `is_active=true` and records an `account.activated` audit log.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `not_found`."
        ),
        request=ActionReasonSerializer,
        responses={
            200: UserSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="User not found."),
        },
        examples=[
            OpenApiExample(
                "Activate User",
                value={"reason": "Rehired"},
                request_only=True,
            ),
        ],
    )
    def post(self, request, id):
        target = get_object_or_404(User, pk=id)
        serializer = ActionReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = activate_user(
            actor=request.user,
            target=target,
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        user = (
            User.objects.select_related("profile")
            .prefetch_related("department_memberships__department")
            .get(pk=user.pk)
        )
        return Response(UserSerializer(user).data, status=status.HTTP_200_OK)


class UserAdminResetPasswordView(APIView):
    permission_classes = [IsAuthenticated, PasswordChangeNotRequired, IsAdminRole]

    @extend_schema(
        tags=["Users"],
        summary="Reset a user's password (Admin only)",
        description=(
            "Issues a new temporary password (returned once), sets `must_change_password=true`, "
            "blacklists existing refresh tokens, and records an `account.password_reset_by_admin` "
            "audit log entry.\n\n"
            "**Auth:** Admin role required.\n\n"
            "**Possible error codes:** `not_authenticated`, `account_inactive`, "
            "`password_change_required`, `permission_denied`, `not_found`."
        ),
        request=ActionReasonSerializer,
        responses={
            200: AdminResetPasswordResponseSerializer,
            401: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Authentication failed."
            ),
            403: OpenApiResponse(
                response=ErrorEnvelopeSerializer, description="Admin role required."
            ),
            404: OpenApiResponse(response=ErrorEnvelopeSerializer, description="User not found."),
        },
        examples=[
            OpenApiExample(
                "Admin Reset Password",
                value={"reason": "User locked out of email"},
                request_only=True,
            ),
        ],
    )
    def post(self, request, id):
        target = get_object_or_404(User, pk=id)
        serializer = ActionReasonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user, temporary_password = admin_reset_password(
            actor=request.user,
            target=target,
            reason=serializer.validated_data.get("reason", ""),
            ip_address=get_client_ip(request),
        )
        user = (
            User.objects.select_related("profile")
            .prefetch_related("department_memberships__department")
            .get(pk=user.pk)
        )
        payload = {"user": user, "temporary_password": temporary_password}
        return Response(
            AdminResetPasswordResponseSerializer(payload).data,
            status=status.HTTP_200_OK,
        )
