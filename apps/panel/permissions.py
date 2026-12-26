from rest_framework import permissions
from apps.accounts.models import Role


def log_admin_action(request, action: str, target_type: str, target_id: str = "", details: dict = None):
    from .models import AuditLog
    ip = request.META.get("HTTP_X_FORWARDED_FOR", "").split(",")[0].strip() or request.META.get("REMOTE_ADDR")
    AuditLog.objects.create(
        actor=request.user,
        action=action,
        target_type=target_type,
        target_id=str(target_id),
        details=details or {},
        ip_address=ip or None,
    )


class IsPanelStaff(permissions.BasePermission):
    allowed_roles = {
        Role.SUPER_ADMIN,
        Role.ADMIN,
        Role.FINANCE,
        Role.MODERATOR,
        Role.SUPPORT,
        Role.CONTENT_EDITOR,
    }

    def has_permission(self, request, view):
        if not (request.user and request.user.is_authenticated):
            return False
        if request.user.is_superuser:
            return True
        return bool(request.user.role and request.user.role.code in self.allowed_roles)