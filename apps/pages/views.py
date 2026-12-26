from django.http import HttpResponse, JsonResponse
from django.shortcuts import get_object_or_404, render
from rest_framework import permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from .models import BlogPost, ContactMessage, Page, SiteSetting

def home(request):
    return render(request, "pages/home.html", {"site": SiteSetting.get_solo()})


def static_page(request, slug):
    page = Page.objects.filter(slug=slug, is_published=True).first()
    return render(request, "pages/cms_page.html", {"page": page, "slug": slug})


def download_page(request):
    return render(request, "pages/download.html", {"site": SiteSetting.get_solo()})


def contact_page(request):
    return render(request, "pages/contact.html")

def earning_page(request):
    return render(request, "pages/earning.html")

def how_it_works_page(request):
    return render(request, "pages/how_it_works.html")

def terms_page(request):
    return render(request, "pages/terms.html")

def privacy_page(request):
    return render(request, "pages/privacy.html")

def blog_list(request):
    posts = BlogPost.objects.filter(is_published=True)
    return render(request, "pages/blog_list.html", {"posts": posts})


def blog_detail(request, slug):
    post = get_object_or_404(BlogPost, slug=slug, is_published=True)
    return render(request, "pages/blog_detail.html", {"post": post})

def safety_page(request):
    return render(request, "pages/safety.html")

def contact_page(request):
    if request.method == "POST":
        name = request.POST.get("name", "").strip()
        email = request.POST.get("email", "").strip()
        topic = request.POST.get("topic", "general").strip()
        message = request.POST.get("message", "").strip()

        if not email or not message:
            return JsonResponse({"ok": False, "error": "Email and message are required."}, status=400)

        # TODO: Save to a ContactMessage model or send via send_mail()
        return JsonResponse({"ok": True, "message": "Message received. Our team will reply within 24–48 hours."})

    return render(request, "pages/contact.html")


class ContactAPIView(APIView):
    permission_classes = [permissions.AllowAny]

    def post(self, request):
        name = (request.data.get("name") or "").strip()
        email = (request.data.get("email") or "").strip()
        message = (request.data.get("message") or "").strip()
        if not (name and email and message):
            return Response({"detail": "All fields are required."}, status=status.HTTP_400_BAD_REQUEST)
        ContactMessage.objects.create(name=name, email=email, message=message)
        return Response({"detail": "Message received. We will reply shortly."}, status=status.HTTP_201_CREATED)


def ads_txt(request):
    site = SiteSetting.get_solo()
    return HttpResponse(site.ads_txt_content, content_type="text/plain")


def robots_txt(request):
    site = SiteSetting.get_solo()
    lines = [
        "User-agent: *",
        "Allow: /",
        "Disallow: /django-admin/",
        "Disallow: /panel/",
        "Disallow: /api/",
        f"Sitemap: https://{site.domain}/sitemap.xml",
    ]
    return HttpResponse("\n".join(lines), content_type="text/plain")


def sitemap_xml(request):
    site = SiteSetting.get_solo()
    base = f"https://{site.domain}"
    urls = [
        f"{base}/",
        f"{base}/how-it-works/",
        f"{base}/earning/",
        f"{base}/download/",
        f"{base}/blog/",
        f"{base}/about/",
        f"{base}/contact/",
        f"{base}/faq/",
        f"{base}/safety/",
        f"{base}/privacy/",
        f"{base}/terms/",
        f"{base}/cookies/",
    ]
    for post in BlogPost.objects.filter(is_published=True):
        urls.append(f"{base}/blog/{post.slug}/")

    xml_items = "".join(f"<url><loc>{u}</loc></url>" for u in urls)
    xml = f'<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">{xml_items}</urlset>'
    return HttpResponse(xml, content_type="application/xml")