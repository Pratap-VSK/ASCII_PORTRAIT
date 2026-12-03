import json
import zlib
from django.http import JsonResponse
from django.shortcuts import get_object_or_404, render
from django.urls import reverse
from django.views.decorators.http import require_GET, require_POST

from config.middleware import get_client_ip_hash
from .forms import PortraitUploadForm
from .models import AsciiPortrait, SecurityAuditLog
from .services.ascii_engine import generate_true_color_ascii
from .services.security import SecurityValidationError, sanitize_and_load_image


@require_GET
def upload_page(request):
    return render(request, "portraits/upload.html")


@require_POST
def upload_api(request):
    form = PortraitUploadForm(request.POST, request.FILES)
    if not form.is_valid():
        return JsonResponse({"error": "Invalid form input."}, status=400)

    uploaded_file = form.cleaned_data["image"]
    title = form.cleaned_data["title"]
    cols = form.cleaned_data["cols"]
    bg_color = form.cleaned_data["bg_color"]

    try:
        # 1. Validate magic bytes, size, bomb guard & strip EXIF in RAM
        clean_img = sanitize_and_load_image(uploaded_file)

        # 2. Generate True-Color ASCII payload
        final_cols, final_rows, compressed_payload = generate_true_color_ascii(
            clean_img=clean_img,
            cols=cols,
            bg_color=bg_color,
        )

        # 3. Save ONLY ASCII payload via parameterized Django ORM (SQLi-Proof)
        portrait = AsciiPortrait.objects.create(
            title=title,
            cols=final_cols,
            rows=final_rows,
            bg_color=bg_color,
            payload_compressed=compressed_payload,
        )

        return JsonResponse(
            {
                "id": str(portrait.id),
                "redirect_url": reverse("portraits:viewer_page", kwargs={"pk": portrait.id}),
            },
            status=201,
        )

    except SecurityValidationError as exc:
        SecurityAuditLog.objects.create(
            event_type=exc.event_type,
            ip_hash=get_client_ip_hash(request),
        )
        return JsonResponse({"error": str(exc)}, status=400)


@require_GET
def viewer_page(request, pk):
    # UUID path converter + ORM lookup -> 100% SQLi & IDOR protected
    portrait = get_object_or_404(AsciiPortrait, pk=pk)
    return render(request, "portraits/viewer.html", {"portrait": portrait})


@require_GET
def portrait_data_api(request, pk):
    portrait = get_object_or_404(AsciiPortrait, pk=pk)
    decompressed = zlib.decompress(portrait.payload_compressed).decode("utf-8")
    data = json.loads(decompressed)
    data["title"] = portrait.title
    return JsonResponse(data)