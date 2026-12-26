from django.urls import path
from . import views

urlpatterns = [
    path("", views.home, name="home"),
    path("download/", views.download_page, name="download"),
    path("contact/", views.contact_page, name="contact"),
    path("api/v1/contact/", views.ContactAPIView.as_view(), name="api_contact"),
    path("blog/", views.blog_list, name="blog_list"),
    path("blog/<slug:slug>/", views.blog_detail, name="blog_detail"),
    # Technical AdSense/SEO files
    path("ads.txt", views.ads_txt, name="ads_txt"),
    path("robots.txt", views.robots_txt, name="robots_txt"),
    path("sitemap.xml", views.sitemap_xml, name="sitemap_xml"),
    path("safety/", views.safety_page, name="safety"),
    path("contact/", views.contact_page, name="contact"),
    path("earning/", views.earning_page, name="earning"),
    path("terms/", views.terms_page, name="terms"),
    path("privacy/", views.privacy_page, name="privacy"),
    path("how-it-works/", views.how_it_works_page, name="how_it_works"),
    # CMS pages (how-it-works, earning, about, safety, faq, privacy, terms, cookies)
    path("<slug:slug>/", views.static_page, name="static_page"),
]