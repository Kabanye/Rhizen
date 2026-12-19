import base64
import io
import json
import os
import random
import re
import time

import httpx
from openai import OpenAI
from PIL import Image

MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b"

SYNONYMS = {
    "ncld": "northern corn leaf blight",
    "northern leaf blight": "northern corn leaf blight",
    "turcicum leaf blight": "northern corn leaf blight",
    "gls": "gray leaf spot",
    "grey leaf spot": "gray leaf spot",
    "mln": "maize lethal necrosis",
    "msv": "maize streak virus",
    "fall army worm damage": "fall armyworm damage",
    "fall armyworm": "fall armyworm damage",
}

CONF_SCORE = {"low": 0.3, "medium": 0.6, "high": 0.9}

_client = None


def _get_client():
    global _client
    if _client is None:
        key = os.environ.get("NVIDIA_API_KEY", "")
        _client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=key,
            http_client=httpx.Client(
                trust_env=False,
                timeout=60.0,
                headers={"User-Agent": "NVIDIA-NIM-Client/1.0"},
            ),
        )
    return _client


class AIServiceError(Exception):
    pass


# ── Schemas ───────────────────────────────────────────────────
def _crop_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "is_plant": {"type": "boolean"},
            "crop": {"type": "string"},
            "confidence": {"type": "string", "enum": ["low", "medium", "high"]},
        },
        "required": ["is_plant", "crop", "confidence"],
        "additionalProperties": False,
    }


def _diagnosis_schema() -> dict:
    return {
        "type": "object",
        "properties": {
            "symptoms": {"type": "string"},
            "status": {
                "type": "string",
                "enum": [
                    "healthy",
                    "disease",
                    "pest_damage",
                    "nutrient_deficiency",
                    "environmental_stress",
                    "unclear",
                ],
            },
            "condition": {"type": "string"},
            "causal_agent": {"type": "string"},
            "alternatives": {"type": "array", "items": {"type": "string"}},
            "confidence": {"type": "string", "enum": ["low", "medium", "high"]},
        },
        "required": ["symptoms", "status", "condition", "alternatives", "confidence"],
    }


# ── Prompts ───────────────────────────────────────────────────
CROP_PROMPT = (
    "You are an expert agronomist. Look at the photograph.\n"
    "- If it does not show a living plant or crop (document, screenshot, person, "
    "animal, object), set is_plant to false and crop to an empty string.\n"
    "- Otherwise name the crop in plain English (e.g. 'Maize', 'Cassava', 'Coffee', "
    "'Banana'). If you cannot tell, use an empty string.\n"
    "- Wide field shots showing a single crop type are valid — name the crop.\n"
    "Output ONLY a JSON object matching the schema. Do not explain.\n"
    "Rate confidence as low, medium or high."
)


def _diagnosis_prompt(crop: str) -> str:
    return (
        f"You are an expert plant pathologist analyzing a {crop} photograph.\n"
        "\n"
        "IMPORTANT: Respond with ONLY a JSON object. Do not include any explanation, "
        "reasoning, or text before or after the JSON. Your entire response must be "
        "one valid JSON object matching the schema.\n"
        "\n"
        "Analyze the image and return:\n"
        "- symptoms: what is visible (lesion shape, colour, size, position, patterns, "
        "fungal growth, insects, or overall canopy description for field shots)\n"
        "- status: healthy | disease | pest_damage | nutrient_deficiency | "
        "environmental_stress | unclear\n"
        f"- condition: the most likely condition for {crop} (common name, empty if healthy)\n"
        "- causal_agent: fungus/bacterium/virus/pest name (empty if healthy or unclear)\n"
        "- alternatives: up to 2 other plausible conditions\n"
        "- confidence: low | medium | high\n"
        "\n"
        "Rules:\n"
        "- Never call a plant healthy if you described lesions, streaks, or discolouration.\n"
        "- Never invent a disease that does not occur on this crop.\n"
        "- For a uniform green field with no visible symptoms, use status 'healthy'.\n"
        "- Use 'unclear' only if the image is unreadable or the crop cannot be identified.\n"
        "\n"
        "Output: JSON object only. No thinking. No explanation."
    )


# ── Helpers ───────────────────────────────────────────────────
def _clean(text: str) -> str:
    return re.sub(r"\s+", " ", (text or "").strip())


def _canon(name: str) -> str:
    key = _clean(name).lower().replace("-", " ")
    key = SYNONYMS.get(key, key)
    return key.title() if key else ""


def _prepare_image(image_bytes: bytes) -> str:
    try:
        img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    except Exception as e:
        raise AIServiceError(f"invalid image: {e}")
    img.thumbnail((1024, 1024))
    buf = io.BytesIO()
    img.save(buf, "JPEG", quality=90)
    return base64.b64encode(buf.getvalue()).decode()


def _parse(content: str) -> dict | None:
    if not content:
        return None
    content = re.sub(r"^```(?:json)?|```$", "", content.strip(), flags=re.M).strip()
    try:
        return json.loads(content)
    except json.JSONDecodeError:
        pass
    matches = list(re.finditer(r"\{[^{}]*(?:\{[^{}]*\}[^{}]*)*\}", content, re.DOTALL))
    for m in reversed(matches):
        try:
            return json.loads(m.group())
        except json.JSONDecodeError:
            continue
    return None


def _ask(image_b64: str, prompt: str, schema: dict, name: str, strict: bool = True):
    client = _get_client()
    resp = client.chat.completions.create(
        model=MODEL,
        messages=[
            {
                "role": "user",
                "content": [
                    {"type": "text", "text": prompt},
                    {
                        "type": "image_url",
                        "image_url": {"url": f"data:image/jpeg;base64,{image_b64}"},
                    },
                ],
            }
        ],
        max_tokens=1024,
        temperature=0,
        response_format={
            "type": "json_schema",
            "json_schema": {"name": name, "schema": schema, "strict": strict},
        },
    )
    msg = resp.choices[0].message
    raw = msg.content or ""
    if not raw:
        reasoning = getattr(msg, "reasoning_content", None) or (
            getattr(msg, "model_extra", {}) or {}
        ).get("reasoning_content")
        if isinstance(reasoning, str) and reasoning:
            raw = reasoning
    print(f"[AI] {name} raw ({len(raw)} chars): {raw[:300]}")
    return _parse(raw), raw


def _ask_with_retry(
    image_b64: str,
    prompt: str,
    schema: dict,
    name: str,
    strict: bool = True,
    max_attempts: int = 3,
):
    last_exc = None
    for attempt in range(max_attempts):
        try:
            return _ask(image_b64, prompt, schema, name, strict=strict)
        except Exception as e:
            err_str = str(e)
            is_503 = (
                "503" in err_str
                or "content safety screening" in err_str.lower()
                or "temporarily unavailable" in err_str.lower()
            )
            if not is_503:
                raise
            last_exc = e
            if attempt < max_attempts - 1:
                wait = (2 ** attempt) + random.uniform(0, 1)
                print(
                    f"[AI] 503 from NVIDIA — retrying in {wait:.1f}s "
                    f"(attempt {attempt + 2}/{max_attempts})"
                )
                time.sleep(wait)
    raise last_exc


def _has_unnegated_symptom(symptoms: str) -> bool:
    if not symptoms:
        return False
    symptom_words = [
        "lesion", "streak", "spot", "blight", "rust", "mildew",
        "wilt", "chlorosis", "necro", "rot", "mosaic", "stippl",
    ]
    negation_re = re.compile(
        r"\b(no|not|without|absent|none|free\s+of|lacks?|missing|"
        r"no\s+obvious|no\s+visible|no\s+distinct|no\s+apparent|"
        r"do\s+not|does\s+not|don't|doesn't|cannot\s+see|can't\s+see)\b",
        re.I,
    )
    for word in symptom_words:
        for m in re.finditer(rf"\b{word}\w*\b", symptoms, re.I):
            prefix_start = max(0, m.start() - 40)
            prefix = symptoms[prefix_start:m.start()]
            if not negation_re.search(prefix):
                return True
    return False


def analyze_image(analysis_type: str, image_bytes: bytes, crop_hint: str | None = None) -> dict:
    if analysis_type not in {"identify", "detect"}:
        raise AIServiceError("unknown analysis_type")
    if not _get_client().api_key:
        raise AIServiceError("NVIDIA_API_KEY not set")

    img = _prepare_image(image_bytes)

    try:
        # Stage 1 — plant? which crop?
        crop = _canon(crop_hint) if crop_hint else ""
        if not crop or analysis_type == "identify":
            parsed, raw = _ask_with_retry(img, CROP_PROMPT, _crop_schema(), "CropId")
            if not parsed:
                return _unclear(raw)
            if not parsed.get("is_plant"):
                return {
                    "label": "Not a crop",
                    "confidence": 0.0,
                    "model_version": MODEL,
                    "crop": None,
                    "status": None,
                    "confidence_level": None,
                    "symptoms": None,
                    "alternatives": [],
                    "raw": raw,
                }
            crop = crop or _canon(parsed.get("crop") or "")
            crop_conf = (parsed.get("confidence") or "low").lower()
            if crop_conf not in CONF_SCORE:
                crop_conf = "low"

            if analysis_type == "identify":
                if not crop or crop_conf == "low":
                    return _unclear(raw, crop=crop or None, confidence_level=crop_conf)
                return {
                    "label": crop,
                    "confidence": CONF_SCORE[crop_conf],
                    "model_version": MODEL,
                    "crop": crop,
                    "status": None,
                    "confidence_level": crop_conf,
                    "symptoms": None,
                    "alternatives": [],
                    "raw": raw,
                }

            if not crop:
                return _unclear(raw)

        # Stage 2 — diagnose
        d, raw = _ask_with_retry(
            img,
            _diagnosis_prompt(crop),
            _diagnosis_schema(),
            "Diagnosis",
            strict=False,
        )

        if not d:
            print("[AI] Stage 2 parse failed — retrying with directive prompt")
            retry_prompt = (
                f"Analyze this {crop} leaf. Output ONLY a JSON object — "
                f"no text, no explanation, no reasoning.\n"
                f'JSON shape: {{"symptoms": "short description", '
                f'"status": "healthy|disease|pest_damage|nutrient_deficiency|'
                f'environmental_stress|unclear", '
                f'"condition": "name or empty", "causal_agent": "name or empty", '
                f'"alternatives": [], "confidence": "low|medium|high"}}'
            )
            d, raw = _ask_with_retry(
                img,
                retry_prompt,
                _diagnosis_schema(),
                "DiagnosisRetry",
                strict=False,
            )

    except httpx.TimeoutException as e:
        raise AIServiceError(f"VLM timeout: {e}")
    except httpx.ConnectError as e:
        raise AIServiceError(f"VLM connect error: {e}")
    except Exception as e:
        import traceback
        traceback.print_exc()
        err_str = str(e)
        if (
            "503" in err_str
            or "content safety screening" in err_str.lower()
            or "temporarily unavailable" in err_str.lower()
        ):
            raise AIServiceError(
                "The AI service is temporarily unavailable (NVIDIA content-safety "
                "screening is down). Try again in a minute."
            )
        raise AIServiceError(f"{type(e).__name__}: {e}")

    if not d:
        print("[AI] Stage 2 retry also failed — returning Unclear")
        return _unclear(raw, crop=crop)

    status = (d.get("status") or "unclear").lower()
    if status not in {
        "healthy",
        "disease",
        "pest_damage",
        "nutrient_deficiency",
        "environmental_stress",
        "unclear",
    }:
        status = "unclear"

    conf = (d.get("confidence") or "low").lower()
    if conf not in CONF_SCORE:
        conf = "low"

    condition = _canon(d.get("condition") or "")
    symptoms = _clean(d.get("symptoms") or "")
    raw_alts = d.get("alternatives") or []
    alts = [
        a for a in (_canon(str(x)) for x in raw_alts) if a and a != condition
    ][:2]

    if status == "healthy" and _has_unnegated_symptom(symptoms):
        status, conf = "unclear", "low"
    if status in {
        "disease",
        "pest_damage",
        "nutrient_deficiency",
        "environmental_stress",
    } and not condition:
        status = "unclear"

    if status == "healthy":
        label = "Healthy"
    elif status == "unclear":
        label = "Unclear"
    elif conf == "low":
        label = condition if condition else "Unclear"
    else:
        label = condition

    return {
        "label": label,
        "confidence": CONF_SCORE[conf],
        "model_version": MODEL,
        "crop": crop,
        "status": status,
        "confidence_level": conf,
        "symptoms": symptoms,
        "alternatives": ([condition] + alts) if label == "Unclear" and condition else alts,
        "raw": raw,
    }


def _unclear(raw: str = "", crop: str | None = None, **kw) -> dict:
    return {
        "label": "Unclear",
        "confidence": 0.0,
        "model_version": MODEL,
        "crop": crop,
        "status": None,
        "confidence_level": None,
        "symptoms": None,
        "alternatives": [],
        "raw": raw,
        **kw,
    }