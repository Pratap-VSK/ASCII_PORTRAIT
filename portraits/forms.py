import re
from django import forms

HEX_COLOR_RE = re.compile(r"^#[0-9a-fA-F]{6}$")


class PortraitUploadForm(forms.Form):
    image = forms.FileField(required=True)
    title = forms.CharField(max_length=80, required=False, initial="Living ASCII Portrait")
    cols = forms.IntegerField(min_value=80, max_value=300, required=False, initial=220)
    bg_color = forms.CharField(max_length=7, required=False, initial="#0a0a0a")

    def clean_title(self):
        title = (self.cleaned_data.get("title") or "").strip()
        return title[:80] if title else "Living ASCII Portrait"

    def clean_cols(self):
        return self.cleaned_data.get("cols") or 220

    def clean_bg_color(self):
        bg = (self.cleaned_data.get("bg_color") or "#0a0a0a").strip()
        if not HEX_COLOR_RE.match(bg):
            return "#0a0a0a"
        return bg