from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView
from apps.accounts import views as account_views

urlpatterns = [
    path("django-admin/", admin.site.urls),
    # Versioned API (shared by Web + Android)
    path("api/v1/auth/token/", TokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/v1/auth/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/v1/accounts/", include("apps.accounts.urls")),
    path("api/v1/friends/", include("apps.friends.urls")),
    path("api/v1/earning/", include("apps.earning.urls")),
    path("panel/", include("apps.panel.urls")),
    path("api/v1/premium/", include("apps.premium.urls")),
    # Public web pages
    path("login/", account_views.login_page, name="login"),
    path("signup/", account_views.signup_page, name="signup"),
    path("dashboard/", account_views.dashboard_page, name="dashboard"),
    path("chat/", include("apps.chat.urls")),
    path("", include("apps.pages.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)