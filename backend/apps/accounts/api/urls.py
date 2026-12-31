from django.urls import path

from accounts.api.views import (
    ChangePasswordView,
    GoogleLoginView,
    GoogleOAuthConfigView,
    LoginView,
    LogoutView,
    MeView,
    PasswordResetConfirmView,
    PasswordResetRequestView,
    RefreshTokenView,
    UserActivateView,
    UserAdminResetPasswordView,
    UserDeactivateView,
    UserDetailUpdateView,
    UserListCreateView,
)

urlpatterns = [
    # Auth
    path("auth/login", LoginView.as_view(), name="auth-login"),
    path("auth/google", GoogleLoginView.as_view(), name="auth-google"),
    path("auth/google/config", GoogleOAuthConfigView.as_view(), name="auth-google-config"),
    path("auth/refresh", RefreshTokenView.as_view(), name="auth-refresh"),
    path("auth/logout", LogoutView.as_view(), name="auth-logout"),
    path("auth/password/change", ChangePasswordView.as_view(), name="auth-password-change"),
    path(
        "auth/password/reset/request",
        PasswordResetRequestView.as_view(),
        name="auth-password-reset-request",
    ),
    path(
        "auth/password/reset/confirm",
        PasswordResetConfirmView.as_view(),
        name="auth-password-reset-confirm",
    ),
    # Current user
    path("me", MeView.as_view(), name="me"),
    # Users
    path("users", UserListCreateView.as_view(), name="user-list-create"),
    path("users/<uuid:id>", UserDetailUpdateView.as_view(), name="user-detail-update"),
    path("users/<uuid:id>/deactivate", UserDeactivateView.as_view(), name="user-deactivate"),
    path("users/<uuid:id>/activate", UserActivateView.as_view(), name="user-activate"),
    path(
        "users/<uuid:id>/reset-password",
        UserAdminResetPasswordView.as_view(),
        name="user-reset-password",
    ),
]
