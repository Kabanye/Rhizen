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

# ── Providers ────────────────────────────────────────────────
NVIDIA_MODEL = "nvidia/nemotron-3.5-super-vl-120b-a12b"
GROQ_MODEL = "qwen/qwen3.8-27b"
ZAI_MODEL = "glm-4.6v-flash"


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

_nvidia_client = None
_zai_client = None
_groq_client = None


def _get_nvidia_client():
    global _nvidia_client
    if _nvidia_client is None:
        _nvidia_client = OpenAI(
            base_url="https://integrate.api.nvidia.com/v1",
            api_key=os.environ.get("NVIDIA_API_KEY", ""),
            http_client=httpx.Client(
                trust_env=False,
                timeout=60.0,
                headers={"User-Agent": "NVIDIA-NIM-Client/1.0"},
            ),
        )
    return _nvidia_client


def _get_zai_client():
    global _zai_client
    if _zai_client is None:
        _zai_client = OpenAI(
            base_url="https://api.z.ai/api/paas/v4/",
            api_key=os.environ.get("ZAI_API_KEY", ""),
            http_client=httpx.Client(
                trust_env=False,
                timeout=60.0,
            ),
        )
    return _zai_client


def _get_groq_client():
    global _groq_client
    if _groq_client is None:
        _groq_client = OpenAI(
            base_url="https://api.groq.com/openai/v1",
            api_key=os.environ.get("GROQ_API_KEY", ""),
            http_client=httpx.Client(
                trust_env=False,
                timeout=60.0,
            ),
        )
    return _groq_client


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


def _ask(
    image_b64: str,
    prompt: str,
    schema: dict,
    name: str,
    strict: bool = True,
    provider: str = "nvidia",
):
    if provider == "zai":
        client = _get_zai_client()
        model = ZAI_MODEL
    elif provider == "groq":
        client = _get_groq_client()
        model = GROQ_MODEL
    else:
        client = _get_nvidia_client()
        model = NVIDIA_MODEL

    kwargs = {
        "model": model,
        "messages": [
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
        "max_tokens": 1024,
        "temperature": 0,
    }
    # Try to enforce JSON schema — if the provider rejects it, retry without
    try:
        resp = client.chat.completions.create(
            **kwargs,
            response_format={
                "type": "json_schema",
                "json_schema": {"name": name, "schema": schema, "strict": strict},
            },
        )
    except Exception as e:
        err_str = str(e).lower()
        if "response_format" in err_str or "json_schema" in err_str or "400" in err_str:
            print(f"[AI] {provider} rejected response_format — retrying without it")
            resp = client.chat.completions.create(**kwargs)
        else:
            raise

    msg = resp.choices[0].message
    raw = msg.content or ""
    if not raw:
        reasoning = getattr(msg, "reasoning_content", None) or (
            getattr(msg, "model_extra", {}) or {}
        ).get("reasoning_content")
        if isinstance(reasoning, str) and reasoning:
            raw = reasoning
    print(f"[AI] {name} ({provider}) raw ({len(raw)} chars): {raw[:300]}")
    return _parse(raw), raw


def _ask_with_fallback(
    image_b64: str,
    prompt: str,
    schema: dict,
    name: str,
    strict: bool = True,
):
    """
    Try NVIDIA → Groq → Z.ai. Return the first success.
    """
    providers = [
        ("nvidia", NVIDIA_MODEL, _get_nvidia_client),
        ("groq", GROQ_MODEL, _get_groq_client),
        ("zai", ZAI_MODEL, _get_zai_client),
    ]

    last_error = None
    for provider, model, get_client in providers:
        # Skip providers with no key
        if not get_client().api_key:
            print(f"[AI] {provider} skipped — no API key")
            continue

        try:
            parsed, raw = _ask(image_b64, prompt, schema, name, strict=strict, provider=provider)
            return parsed, raw, model
        except Exception as e:
            err_str = str(e).lower()
            # Decide if we should try the next provider
            should_fallback = any(
                k in err_str
                for k in (
                    "503", "content safety screening", "temporarily unavailable",
                    "timeout", "connect", "410", "429", "401", "authentication",
                    "rate limit", "too many requests",
                )
            )
            if not should_fallback:
                raise
            last_error = e
            print(f"[AI] {provider} unavailable ({type(e).__name__}) — trying next provider")

    # All providers failed
    raise AIServiceError(
        f"All AI providers failed. Last error: {type(last_error).__name__}: {str(last_error)[:200]}"
    )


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


# ── Main entry ────────────────────────────────────────────────
def analyze_image(analysis_type: str, image_bytes: bytes, crop_hint: str | None = None) -> dict:
    if analysis_type not in {"identify", "detect"}:
        raise AIServiceError("unknown analysis_type")
    if not any(c.api_key for c in [_get_nvidia_client(), _get_zai_client(), _get_groq_client()]):
        raise AIServiceError("No AI provider keys set. Add NVIDIA_API_KEY, ZAI_API_KEY, or GROQ_API_KEY.")

    img = _prepare_image(image_bytes)
    model_used = NVIDIA_MODEL

    try:
        # Stage 1 — plant? which crop?
        crop = _canon(crop_hint) if crop_hint else ""
        if not crop or analysis_type == "identify":
            parsed, raw, model_used = _ask_with_fallback(
                img, CROP_PROMPT, _crop_schema(), "CropId"
            )
            if not parsed:
                return _unclear(raw, model_used=model_used)
            if not parsed.get("is_plant"):
                return {
                    "label": "Not a crop",
                    "confidence": 0.0,
                    "model_version": model_used,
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
                    return _unclear(
                        raw,
                        crop=crop or None,
                        confidence_level=crop_conf,
                        model_used=model_used,
                    )
                return {
                    "label": crop,
                    "confidence": CONF_SCORE[crop_conf],
                    "model_version": model_used,
                    "crop": crop,
                    "status": None,
                    "confidence_level": crop_conf,
                    "symptoms": None,
                    "alternatives": [],
                    "raw": raw,
                }

            if not crop:
                return _unclear(raw, model_used=model_used)

        # Stage 2 — diagnose
        d, raw, model_used = _ask_with_fallback(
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
            d, raw, model_used = _ask_with_fallback(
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
    except AIServiceError:
        raise
    except Exception as e:
        import traceback
        traceback.print_exc()
        err_str = str(e).lower()
        if (
            "503" in err_str
            or "content safety screening" in err_str
            or "temporarily unavailable" in err_str
        ):
            raise AIServiceError(
                "The AI service is temporarily unavailable. Try again in a minute."
            )
        raise AIServiceError(f"{type(e).__name__}: {e}")

    if not d:
        print("[AI] Stage 2 retry also failed — returning Unclear")
        return _unclear(raw, crop=crop, model_used=model_used)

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
        "model_version": model_used,
        "crop": crop,
        "status": status,
        "confidence_level": conf,
        "symptoms": symptoms,
        "alternatives": ([condition] + alts) if label == "Unclear" and condition else alts,
        "raw": raw,
    }


def _unclear(raw: str = "", crop: str | None = None, model_used: str | None = None, **kw) -> dict:
    return {
        "label": "Unclear",
        "confidence": 0.0,
        "model_version": model_used or NVIDIA_MODEL,
        "crop": crop,
        "status": None,
        "confidence_level": None,
        "symptoms": None,
        "alternatives": [],
        "raw": raw,
        **kw,
    }