<div align="center">

<!-- 3D Neon Cyber Header Banner -->
<img src="https://capsule-render.vercel.app/api?type=waving&color=0:050816,35:0f2027,70:00b4d8,100:00ff41&height=210&section=header&text=Living%20ASCII%20Portrait%20Studio&fontSize=38&fontColor=ffffff&fontAlignY=38&desc=True-Color%20Skin-Tone%20Engine%20%E2%80%A2%20Sobel%20Contours%20%E2%80%A2%20Hardened%20Django%20Security&descSize=15&descAlignY=58&animation=fadeIn" alt="Living ASCII Portrait Studio Banner" width="100%" />

<p>
  <img src="https://img.shields.io/badge/Python-3.11+-00b4d8?style=for-the-badge&logo=python&logoColor=white" alt="Python" />
  <img src="https://img.shields.io/badge/Django-5.x-092e20?style=for-the-badge&logo=django&logoColor=00ff41" alt="Django" />
  <img src="https://img.shields.io/badge/HTML5_Canvas-60_FPS-9b5de5?style=for-the-badge&logo=html5&logoColor=white" alt="HTML5 Canvas" />
  <img src="https://img.shields.io/badge/Tailwind_CSS-UI-00f5d4?style=for-the-badge&logo=tailwindcss&logoColor=050816" alt="Tailwind CSS" />
  <img src="https://img.shields.io/badge/Security-SQLi_%26_EXIF_Proof-ff006e?style=for-the-badge&logo=shield&logoColor=white" alt="Security" />
</p>

</div>

---

## Overview

**Living ASCII Portrait Studio** ek full-stack, security-hardened web application hai jo kisi bhi normal photograph ko **60 FPS interactive, true-color ASCII portrait** mein convert karta hai. Isme **LANCZOS area-averaging** aur **Rec.601 luminance mapping** ka use hota hai taaki natural skin tones, hair shades, aur background depth bilkul asli photo jaise dikhein.

---

## Key Features & Visual Modes

| Category | Capabilities |
| :--- | :--- |
| **True-Color Engine** | Area-averaged RGB sampling + shadow gamma lift (`0.80`) natural skin tones ke liye |
| **Sobel Edge Contours** | 3x3 Sobel kernels (`Gx`, `Gy`) eyes, jawline, aur hair outlines par directional characters (`\|`, `-`, `/`, `\`) place karte hain |
| **5 Live Render Styles** | `HD Edge`, `Pure Symbols`, `Cyber Blocks (░▒▓█)`, `Green Matrix Flow`, aur `Color Matrix` |
| **3 Color Themes** | Real-time switching between **True RGB**, **Black & White**, aur **Matrix Green (`#00FF41`)** |
| **Interactive 60 FPS Canvas** | `3D Parallax` cursor tracking, `Cyber Wave` motion, click shockwave ripples, scroll-to-zoom, aur drag-to-pan |
| **Live Clarity & Export** | Real-time Clarity blend slider (`0%–75%`), HD **PNG** download, aur self-contained **Live HTML** wallpaper export |

---

## Security Architecture

Ye application defense-in-depth principles par design ki gayi hai:

* **100% SQLi-Proof Data Layer:** Saari database queries strictly **Django ORM** parameterized statements aur `<uuid:pk>` URL converters ke through run hoti hain (zero raw SQL).
* **IDOR Protection:** Sequential integer IDs ki jagah unpredictable **UUIDv4** primary keys (`/p/<uuid>/`) use ki gayi hain.
* **Zero-Storage RAM Pipeline:** Uploaded images kabhi disk par save nahi hoti—seedha `io.BytesIO` (RAM) mein process hokar discard ho jati hain. Sirf compressed ASCII payload SQLite3 mein store hota hai.
* **Magic Bytes & Bomb Guard:** File extension ke bajay real binary signatures (`JPEG`, `PNG`, `WebP`) verify hote hain, `Image.MAX_IMAGE_PIXELS` decompression bombs ko block karta hai, aur fresh RGB canvas copy 100% **EXIF/GPS metadata** strip kar deta hai.
* **XSS, CSRF & DoS Hardening:** Strict **Content-Security-Policy (CSP)**, `X-Frame-Options: DENY`, Django CSRF validation, aur IP-based upload rate limiting (`10 requests / 60s`) with SHA-256 hashed IP audit logs.

---

## Project Structure

```text
living_ascii_project/
├── manage.py
├── requirements.txt
├── .env                            # Secret keys & environment config (Git ignored)
├── .gitignore
├── db.sqlite3                      # Auto-generated SQLite3 database
│
├── config/
│   ├── __init__.py
│   ├── settings.py                 # Hardened Django settings, CSP, CSRF, DB config
│   ├── urls.py                     # Root URL routing
│   ├── wsgi.py
│   └── middleware.py               # Security headers & IP-based upload rate limiter
│
└── portraits/
    ├── __init__.py
    ├── admin.py                    # Admin dashboard for Portraits & SecurityAuditLog
    ├── models.py                   # AsciiPortrait & SecurityAuditLog ORM models
    ├── forms.py                    # Strict form & input validation
    ├── urls.py                     # App endpoints (/, /upload/, /p/<uuid>/, /api/p/<uuid>/)
    ├── views.py                    # Upload handler, viewer view, compressed JSON API
    │
    ├── services/
    │   ├── __init__.py
    │   ├── security.py             # Magic bytes check, EXIF strip, Decompression bomb guard
    │   └── ascii_engine.py         # Sobel edge detector, LANCZOS downscale, zlib packer
    │
    ├── templates/
    │   └── portraits/
    │       ├── base.html           # Base Tailwind layout
    │       ├── upload.html         # Drag-and-drop uploader & resolution controls
    │       └── viewer.html         # Fullscreen 60 FPS interactive studio HUD
    │
    └── static/
        └── portraits/
            ├── css/
            │   └── custom.css
            └── js/
                ├── upload_ui.js    # Client preview, 5 MB check, CSRF fetch submit
                └── canvas_engine.js# Offscreen HD renderer, Matrix rain, themes & exports
```

---

## How to Run (Windows + VS Code)

### 1. Project Folder Open Karein & Virtual Environment Banayein
VS Code mein apna `living_ascii_project` folder open karein aur **PowerShell Terminal** (`Ctrl + ~`) mein run karein:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
```

*(Agar Windows Execution Policy error aaye, toh pehle `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser` run karke dobara activate karein.)*

### 2. Dependencies Install Karein
Windows Smart App Control se bachne ke liye `python -m pip` ka use karein:

```powershell
python -m pip install django pillow python-dotenv
```

*(Backup: Agar `venv` ka `python.exe` blocked ho, toh `py -m pip install django pillow python-dotenv` chalayein aur aage `py manage.py ...` use karein.)*

### 3. `.env` File Configure Karein
Apni unique Django `SECRET_KEY` generate karne ke liye terminal mein run karein:

```powershell
python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"
```

Ab root folder ki `.env` file mein ye values save karein:

```env
SECRET_KEY='yahan-apni-generated-key-paste-karein'
DEBUG=True
ALLOWED_HOSTS=127.0.0.1,localhost
CSRF_TRUSTED_ORIGINS=[http://127.0.0.1:8000](http://127.0.0.1:8000),http://localhost:8000
```

### 4. Database Migrate Karein & Server Start Karein

```powershell
python manage.py check
python manage.py makemigrations portraits
python manage.py migrate
python manage.py runserver
```

*(Optional)* Security audit logs aur saved portraits dekhne ke liye admin account banayein:
```powershell
python manage.py createsuperuser
```

### 5. Live App Access Karein
* **Studio Uploader:** `http://127.0.0.1:8000/`
* **Admin Panel:** `http://127.0.0.1:8000/admin/`

---

## Studio Controls Guide

* **Color Dropdown:** `True RGB`, `Black & White`, ya `Matrix Green` mein instant switch karein.
* **Style Dropdown:** `HD Edge`, `Pure Symbols`, `Cyber Blocks`, `Green Matrix Flow`, ya `Color Matrix` chunein.
* **Clarity Slider (`0%–75%`):** Background color fill aur ASCII character texture ka balance set karein.
* **Canvas Gestures:** Kahin bhi **Click** karein shockwave ripple ke liye, **Scroll** karein zoom ke liye, aur **Drag** karein pan karne ke liye.
* **Export:** **PNG** se high-res snapshot lein ya **Live HTML** se ek offline animated wallpaper file download karein.
