from django.db import models


class SiteSetting(models.Model):
    site_name = models.CharField(max_length=80, default="Talk2Air")
    domain = models.CharField(max_length=120, default="talk.piccoit.com")
    ads_txt_content = models.TextField(blank=True, default="# Add your Google AdSense publisher line here")

    # App Download (locked: Play Store + direct APK)
    play_store_url = models.URLField(blank=True)
    apk_file = models.FileField(upload_to="apk/", blank=True, null=True)
    apk_version = models.CharField(max_length=32, default="1.0.0")
    apk_size = models.CharField(max_length=32, default="")
    ios_store_url = models.URLField(blank=True)
    ios_coming_soon = models.BooleanField(default=True)

    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.site_name} Settings"

    @classmethod
    def get_solo(cls):
        obj, _ = cls.objects.get_or_create(pk=1)
        return obj


class Page(models.Model):
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=160)
    meta_description = models.CharField(max_length=255, blank=True)
    content = models.TextField()
    is_published = models.BooleanField(default=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return self.title


class BlogPost(models.Model):
    slug = models.SlugField(unique=True)
    title = models.CharField(max_length=200)
    excerpt = models.TextField(blank=True)
    content = models.TextField()
    is_published = models.BooleanField(default=False)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.title


class ContactMessage(models.Model):
    name = models.CharField(max_length=100)
    email = models.EmailField()
    message = models.TextField()
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.email})"