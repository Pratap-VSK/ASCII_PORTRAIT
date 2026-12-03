(function () {
    const form = document.getElementById("uploadForm");
    const dropZone = document.getElementById("dropZone");
    const imageInput = document.getElementById("imageInput");
    const previewImg = document.getElementById("previewImg");
    const dropPlaceholder = document.getElementById("dropPlaceholder");
    const colsRange = document.getElementById("colsRange");
    const colsValue = document.getElementById("colsValue");
    const errorBox = document.getElementById("errorBox");
    const submitBtn = document.getElementById("submitBtn");

    const MAX_BYTES = 5 * 1024 * 1024;

    function showError(msg) {
        errorBox.textContent = msg;
        errorBox.classList.remove("hidden");
    }

    function clearError() {
        errorBox.textContent = "";
        errorBox.classList.add("hidden");
    }

    function getCookie(name) {
        const match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
        return match ? decodeURIComponent(match[2]) : "";
    }

    function handleFileSelect(file) {
        clearError();
        if (!file) return;

        if (file.size > MAX_BYTES) {
            showError("File is larger than 5 MB. Please choose a smaller image.");
            imageInput.value = "";
            return;
        }

        const reader = new FileReader();
        reader.onload = (e) => {
            previewImg.src = e.target.result;
            previewImg.classList.remove("hidden");
            dropPlaceholder.classList.add("hidden");
        };
        reader.readAsDataURL(file);
    }

    colsRange.addEventListener("input", () => {
        colsValue.textContent = `${colsRange.value} cols`;
    });

    imageInput.addEventListener("change", () => {
        handleFileSelect(imageInput.files[0]);
    });

    // Drag & Drop UX
    ["dragenter", "dragover"].forEach((evt) => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.add("border-emerald-500");
        });
    });

    ["dragleave", "drop"].forEach((evt) => {
        dropZone.addEventListener(evt, (e) => {
            e.preventDefault();
            dropZone.classList.remove("border-emerald-500");
        });
    });

    dropZone.addEventListener("drop", (e) => {
        const files = e.dataTransfer.files;
        if (files && files.length > 0) {
            imageInput.files = files;
            handleFileSelect(files[0]);
        }
    });

    // Secure Fetch Submit with CSRF Token
    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        clearError();

        if (!imageInput.files.length) {
            showError("Please select an image first.");
            return;
        }

        submitBtn.disabled = true;
        submitBtn.textContent = "Processing Securely...";

        try {
            const formData = new FormData(form);
            const response = await fetch(form.action, {
                method: "POST",
                headers: {
                    "X-CSRFToken": getCookie("csrftoken"),
                },
                body: formData,
            });

            const data = await response.json();
            if (!response.ok) {
                showError(data.error || "Upload failed. Please try another photo.");
                submitBtn.disabled = false;
                submitBtn.textContent = "Generate Living ASCII Portrait";
                return;
            }

            window.location.href = data.redirect_url;
        } catch (err) {
            showError("Network error occurred. Make sure the server is running.");
            submitBtn.disabled = false;
            submitBtn.textContent = "Generate Living ASCII Portrait";
        }
    });
})();