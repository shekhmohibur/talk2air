from django.core.management.base import BaseCommand
from apps.accounts.models import Role


ROLES = [
    (Role.SUPER_ADMIN, "Super Admin", {"all": True}),
    (Role.ADMIN, "Admin", {"users": True, "content": True, "settings": True, "moderation": True}),
    (Role.FINANCE, "Finance", {"rates": True, "payouts": True, "reports": True}),
    (Role.MODERATOR, "Moderator", {"reports": True, "bans": True, "word_filter": True}),
    (Role.SUPPORT, "Support", {"view_users": True, "tickets": True}),
    (Role.CONTENT_EDITOR, "Content Editor", {"blog": True, "pages": True}),
    (Role.USER, "User", {}),
]


class Command(BaseCommand):
    help = "Seed default Talk2Air roles and granular permissions."

    def handle(self, *args, **options):
        for code, name, perms in ROLES:
            obj, created = Role.objects.update_or_create(
                code=code,
                defaults={"name": name, "permissions_json": perms},
            )
            status = "Created" if created else "Updated"
            self.stdout.write(f"{status}: {obj.name}")