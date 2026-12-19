import base64
import httpx
from django.conf import settings


class AIClientError(Exception):
    pass


def call_ai(
    analysis_type: str,
    image_bytes: bytes,
    filename: str,
    crop_hint: str | None = None,
) -> dict:
    url = f"{settings.AI_SERVICE_URL}/predict/{analysis_type}"
    payload = {
        "filename": filename,
        "image_b64": base64.b64encode(image_bytes).decode(),
    }
    if crop_hint:
        payload["crop"] = crop_hint
    try:
        r = httpx.post(url, json=payload, timeout=settings.AI_SERVICE_TIMEOUT)
        r.raise_for_status()
        return r.json()
    except httpx.HTTPError as e:
        raise AIClientError(str(e)) from e