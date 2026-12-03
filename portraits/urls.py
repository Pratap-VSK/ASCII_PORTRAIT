from django.urls import path
from . import views

app_name = "portraits"

urlpatterns = [
    path("", views.upload_page, name="upload_page"),
    path("upload/", views.upload_api, name="upload_api"),
    path("p/<uuid:pk>/", views.viewer_page, name="viewer_page"),
    path("api/p/<uuid:pk>/", views.portrait_data_api, name="portrait_data_api"),
]