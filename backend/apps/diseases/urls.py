from rest_framework.routers import DefaultRouter
from .views import DiseaseViewSet

router = DefaultRouter()
router.register("diseases", DiseaseViewSet, basename="disease")
urlpatterns = router.urls