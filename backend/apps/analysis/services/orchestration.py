from django.db import transaction
from .ai_service import analyze_image, AIServiceError
from ..models import Analysis
from apps.crops.models import Crop

CONFIDENCE_THRESHOLD = 0.60
NON_RESULT_LABELS = {"Not a crop", "Unclear"}


def run_analysis(user, analysis_type: str, image_file, crop_hint: str | None = None):
    record = Analysis.objects.create(
        user=user,
        analysis_type=analysis_type,
        image=image_file,
        status=Analysis.Status.PENDING,
    )

    try:
        image_file.seek(0)
        result = analyze_image(
            analysis_type,
            image_file.read(),
            crop_hint=crop_hint,
        )
    except AIServiceError as e:
        record.status = Analysis.Status.FAILED
        record.error_message = str(e)
        record.save()

        # Notify the user — failed path
        try:
            from apps.notifications.service import notify_analysis_complete
            notify_analysis_complete(user, record)
        except Exception:
            pass

        return record

    conf = float(result.get("confidence", 0.0))
    label = result.get("label", "") or ""
    model_version = result.get("model_version", "") or ""

    with transaction.atomic():
        record.predicted_label = label
        record.confidence_score = conf
        record.model_version = model_version
        record.crop_name = result.get("crop") or ""
        record.crop_status = result.get("status") or ""
        record.confidence_level = result.get("confidence_level") or ""
        record.symptoms = result.get("symptoms") or ""
        record.alternatives = result.get("alternatives") or []

        if analysis_type == "identify":
            record.crop = Crop.objects.filter(crop_name__iexact=label).first()
        else:
            crop_name = result.get("crop") or ""
            if crop_name:
                record.crop = Crop.objects.filter(crop_name__iexact=crop_name).first()

        if not label or conf < CONFIDENCE_THRESHOLD or label in NON_RESULT_LABELS:
            record.status = Analysis.Status.INCONCLUSIVE
        else:
            record.status = Analysis.Status.COMPLETED

        record.save()

    # Notify the user — success / inconclusive path
    try:
        from apps.notifications.service import notify_analysis_complete
        notify_analysis_complete(user, record)
    except Exception:
        pass

    return record