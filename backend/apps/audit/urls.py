from django.urls import path
from .views import MyAuditLogView, AllAuditLogView

urlpatterns = [
    path("audit/me/", MyAuditLogView.as_view()),
    path("audit/all/", AllAuditLogView.as_view()),
]