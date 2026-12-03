(function () {
    const root = document.getElementById("viewerRoot");
    const canvas = document.getElementById("asciiCanvas");
    const ctx = canvas.getContext("2d", { alpha: false });
    const loadingOverlay = document.getElementById("loadingOverlay");

    const themeSelect = document.getElementById("themeSelect");
    const styleSelect = document.getElementById("styleSelect");
    const motionSelect = document.getElementById("motionSelect");
    const claritySlider = document.getElementById("claritySlider");
    const clarityVal = document.getElementById("clarityVal");
    const resetViewBtn = document.getElementById("resetViewBtn");
    const copyLinkBtn = document.getElementById("copyLinkBtn");
    const downloadPngBtn = document.getElementById("downloadPngBtn");
    const downloadHtmlBtn = document.getElementById("downloadHtmlBtn");

    const apiUrl = root.dataset.apiUrl;

    const bufferCanvas = document.createElement("canvas");
    const bCtx = bufferCanvas.getContext("2d", { alpha: false });

    const SYMBOL_RAMP = " .:-=+*#%@";
    const BLOCK_RAMP = " ░▒▓█";
    const MATRIX_GLYPHS = "ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789";

    let portrait = null;
    let rgbArray = null;
    let lumArray = null;
    let matrixDrops = [];
    let matrixSpeeds = [];

    let colorTheme = "true";   // "true" | "bw" | "green"
    let renderStyle = "edge";  // "edge" | "symbols" | "blocks" | "green_matrix" | "matrix"
    let motionMode = "parallax";
    let clarityOpacity = 0.44;

    // Interactive camera (zoom + pan) & pointer state
    let zoom = 1.0;
    let panX = 0;
    let panY = 0;
    let isDragging = false;
    let dragStartX = 0;
    let dragStartY = 0;
    let dragMoved = false;

    let targetMouseX = 0;
    let targetMouseY = 0;
    let smoothMouseX = 0;
    let smoothMouseY = 0;

    // Click shockwave ripples
    const ripples = [];

    function decodeBase64ToUint8(b64) {
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let i = 0; i < binary.length; i++) {
            bytes[i] = binary.charCodeAt(i);
        }
        return bytes;
    }

    function precomputeLuminance() {
        const total = portrait.cols * portrait.rows;
        lumArray = new Float32Array(total);
        for (let i = 0; i < total; i++) {
            const o = i * 3;
            lumArray[i] = (0.299 * rgbArray[o] + 0.587 * rgbArray[o + 1] + 0.114 * rgbArray[o + 2]) / 255;
        }
        matrixDrops = new Float32Array(portrait.cols);
        matrixSpeeds = new Float32Array(portrait.cols);
        for (let c = 0; c < portrait.cols; c++) {
            matrixDrops[c] = Math.random() * portrait.rows;
            matrixSpeeds[c] = 0.25 + Math.random() * 0.55;
        }
    }

    function getThemedRGB(idx) {
        const o = idx * 3;
        if (colorTheme === "true") {
            return [rgbArray[o], rgbArray[o + 1], rgbArray[o + 2]];
        }

        const lum = lumArray[idx];
        if (colorTheme === "bw") {
            // Crisp high-contrast monochrome silver/white curve
            const contrasted = Math.min(1, Math.max(0, (lum - 0.5) * 1.18 + 0.5));
            const v = Math.round(contrasted * 255);
            return [v, v, v];
        }

        // Classic phosphor Matrix Green palette
        const r = Math.round(Math.pow(lum, 2.2) * 65);
        const g = Math.min(255, Math.round(lum * 255 * 1.15));
        const b = Math.round(Math.pow(lum, 1.9) * 85);
        return [r, g, b];
    }

    function getMetrics(w, h) {
        const padX = 28;
        const padTop = 28;
        const padBottom = 76;
        const availW = Math.max(200, w - padX * 2);
        const availH = Math.max(200, h - padTop - padBottom);

        const cellW = Math.min(availW / portrait.cols, (availH / portrait.rows) * 0.52);
        const cellH = cellW / 0.52;
        const totalW = portrait.cols * cellW;
        const totalH = portrait.rows * cellH;
        const startX = (w - totalW) / 2;
        const startY = padTop + (availH - totalH) / 2;

        return { cellW, cellH, startX, startY, totalW, totalH };
    }

    function getCharForCell(idx) {
        const baseCh = portrait.chars[idx];
        if (baseCh === " ") return " ";

        if (renderStyle === "edge") {
            const edgeCh = portrait.edges ? portrait.edges[idx] : " ";
            return edgeCh && edgeCh !== " " ? edgeCh : baseCh;
        }
        if (renderStyle === "symbols") {
            const l = lumArray[idx];
            const ci = Math.min(SYMBOL_RAMP.length - 1, Math.max(1, Math.floor(l * SYMBOL_RAMP.length)));
            return SYMBOL_RAMP[ci];
        }
        if (renderStyle === "blocks") {
            const l = lumArray[idx];
            const ci = Math.min(BLOCK_RAMP.length - 1, Math.max(1, Math.floor(l * BLOCK_RAMP.length)));
            return BLOCK_RAMP[ci];
        }
        return baseCh;
    }

    function renderStaticBuffer() {
        if (!portrait || !rgbArray) return;

        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = window.innerWidth;
        const h = window.innerHeight;
        const { cols, rows, bg } = portrait;

        bufferCanvas.width = Math.floor(w * dpr);
        bufferCanvas.height = Math.floor(h * dpr);
        bCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

        bCtx.fillStyle = colorTheme === "green" ? "#030a04" : (bg || "#0a0a0a");
        bCtx.fillRect(0, 0, w, h);

        const { cellW, cellH, startX, startY } = getMetrics(w, h);
        const fontSize = Math.max(4, cellH * 1.03);
        bCtx.font = `700 ${fontSize}px "Consolas", "Courier New", monospace`;
        bCtx.textAlign = "center";
        bCtx.textBaseline = "middle";

        for (let r = 0; r < rows; r++) {
            const rowBase = r * cols;
            const y = startY + r * cellH;
            const centerY = y + cellH * 0.5;

            for (let c = 0; c < cols; c++) {
                const idx = rowBase + c;
                const ch = getCharForCell(idx);
                if (ch === " ") continue;

                const [red, green, blue] = getThemedRGB(idx);
                const x = startX + c * cellW;

                if (clarityOpacity > 0) {
                    bCtx.fillStyle = `rgba(${red},${green},${blue},${clarityOpacity})`;
                    bCtx.fillRect(x, y, cellW + 0.6, cellH + 0.6);
                }

                const tr = Math.min(255, Math.round(red * 1.16 + 14));
                const tg = Math.min(255, Math.round(green * 1.16 + 14));
                const tb = Math.min(255, Math.round(blue * 1.16 + 14));
                bCtx.fillStyle = `rgb(${tr},${tg},${tb})`;
                bCtx.fillText(ch, x + cellW * 0.5, centerY);
            }
        }
    }

    function renderMatrixFrame(w, h) {
        const { cols, rows, bg } = portrait;
        const isPureGreenFlow = renderStyle === "green_matrix" || colorTheme === "green";

        ctx.fillStyle = isPureGreenFlow ? "#020803" : (bg || "#0a0a0a");
        ctx.fillRect(0, 0, w, h);

        const { cellW, cellH, startX, startY } = getMetrics(w, h);
        const fontSize = Math.max(4, cellH * 1.04);
        ctx.font = `700 ${fontSize}px "Consolas", "Courier New", monospace`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";

        for (let c = 0; c < cols; c++) {
            matrixDrops[c] = (matrixDrops[c] + matrixSpeeds[c]) % (rows + 16);
            const headRow = matrixDrops[c];

            for (let r = 0; r < rows; r++) {
                const idx = r * cols + c;
                const lum = lumArray[idx];
                if (lum < 0.04) continue;

                const [red, green, blue] = isPureGreenFlow
                    ? [Math.round(lum * 25), Math.min(255, Math.round(lum * 215 + 20)), Math.round(lum * 45)]
                    : getThemedRGB(idx);

                const x = startX + c * cellW;
                const y = startY + r * cellH;

                if (clarityOpacity > 0) {
                    ctx.fillStyle = `rgba(${red},${green},${blue},${clarityOpacity * 0.85})`;
                    ctx.fillRect(x, y, cellW + 0.5, cellH + 0.5);
                }

                const dist = headRow - r;
                const glyph = MATRIX_GLYPHS[(idx + Math.floor(headRow)) % MATRIX_GLYPHS.length];

                if (dist >= 0 && dist < 1.6) {
                    // Glowing raindrop head
                    if (isPureGreenFlow) {
                        const headBoost = 0.45 + lum * 0.55;
                        ctx.fillStyle = `rgb(${Math.round(210 * headBoost)},${Math.round(255 * headBoost)},${Math.round(220 * headBoost)})`;
                    } else {
                        ctx.fillStyle = `rgb(${Math.min(255, red + 130)},${Math.min(255, green + 150)},${Math.min(255, blue + 130)})`;
                    }
                } else if (dist >= 1.6 && dist < 13) {
                    // Glowing phosphor trail
                    const trailFactor = 1.55 - (dist / 13) * 0.45;
                    ctx.fillStyle = `rgb(${Math.min(255, Math.round(red * trailFactor))},${Math.min(255, Math.round(green * trailFactor))},${Math.min(255, Math.round(blue * trailFactor))})`;
                } else {
                    ctx.fillStyle = `rgb(${red},${green},${blue})`;
                }

                ctx.fillText(glyph, x + cellW * 0.5, y + cellH * 0.5);
            }
        }
    }

    function drawRipples() {
        const now = performance.now();
        for (let i = ripples.length - 1; i >= 0; i--) {
            const rp = ripples[i];
            const age = Math.max(0, (now - rp.start) / 1000);
            if (age > 1.1) {
                ripples.splice(i, 1);
                continue;
            }
            const radius = Math.max(1, age * 460);
            const alpha = Math.max(0, (1 - age / 1.1) * 0.42);

            ctx.save();
            ctx.beginPath();
            ctx.arc(rp.x, rp.y, radius, 0, Math.PI * 2);
            ctx.strokeStyle = colorTheme === "bw"
                ? `rgba(255, 255, 255, ${alpha})`
                : `rgba(52, 211, 153, ${alpha})`;
            ctx.lineWidth = 2.5;
            ctx.stroke();
            ctx.restore();
        }
    }

    function isMatrixMode() {
        return renderStyle === "matrix" || renderStyle === "green_matrix";
    }

    function resizeAll() {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.floor(window.innerWidth * dpr);
        canvas.height = Math.floor(window.innerHeight * dpr);
        canvas.style.width = `${window.innerWidth}px`;
        canvas.style.height = `${window.innerHeight}px`;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        if (!isMatrixMode()) {
            renderStaticBuffer();
        }
    }

    function animate(timestamp) {
        requestAnimationFrame(animate);
        if (!portrait) return;

        const w = window.innerWidth;
        const h = window.innerHeight;

        smoothMouseX += (targetMouseX - smoothMouseX) * 0.08;
        smoothMouseY += (targetMouseY - smoothMouseY) * 0.08;

        const isGreen = renderStyle === "green_matrix" || colorTheme === "green";
        ctx.fillStyle = isGreen ? "#020803" : (portrait.bg || "#0a0a0a");
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        ctx.translate(w / 2 + panX, h / 2 + panY);
        ctx.scale(zoom, zoom);

        if (motionMode === "parallax") {
            const time = timestamp * 0.0014;
            const scale = 1.0 + Math.sin(time) * 0.012;
            ctx.translate(smoothMouseX * 20, smoothMouseY * 15);
            ctx.scale(scale, scale);
        } else if (motionMode === "wave") {
            const time = timestamp * 0.0022;
            const skewX = Math.sin(time) * 0.012;
            const scaleY = 1.0 + Math.cos(time * 1.3) * 0.015;
            ctx.transform(1, 0, skewX, scaleY, 0, 0);
        }

        ctx.translate(-w / 2, -h / 2);

        if (isMatrixMode()) {
            renderMatrixFrame(w, h);
        } else {
            ctx.drawImage(bufferCanvas, 0, 0, w, h);
        }

        ctx.restore();

        if (ripples.length > 0) {
            drawRipples();
        }
    }

    // Events
    window.addEventListener("resize", resizeAll);

    window.addEventListener("mousemove", (e) => {
        targetMouseX = (e.clientX / window.innerWidth) - 0.5;
        targetMouseY = (e.clientY / window.innerHeight) - 0.5;

        if (isDragging) {
            const dx = e.clientX - dragStartX;
            const dy = e.clientY - dragStartY;
            if (Math.hypot(dx, dy) > 4) dragMoved = true;
            panX += dx;
            panY += dy;
            dragStartX = e.clientX;
            dragStartY = e.clientY;
        }
    });

    canvas.addEventListener("mousedown", (e) => {
        isDragging = true;
        dragMoved = false;
        dragStartX = e.clientX;
        dragStartY = e.clientY;
    });

    window.addEventListener("mouseup", (e) => {
        if (isDragging && !dragMoved) {
            ripples.push({ x: e.clientX, y: e.clientY, start: performance.now() });
        }
        isDragging = false;
    });

    canvas.addEventListener("wheel", (e) => {
        e.preventDefault();
        const factor = e.deltaY < 0 ? 1.12 : 0.9;
        zoom = Math.min(4.5, Math.max(0.6, zoom * factor));
    }, { passive: false });

    themeSelect.addEventListener("change", () => {
        colorTheme = themeSelect.value;
        if (renderStyle === "green_matrix" && colorTheme !== "green") {
            renderStyle = "matrix";
            styleSelect.value = "matrix";
        }
        if (!isMatrixMode()) {
            renderStaticBuffer();
        }
    });

    styleSelect.addEventListener("change", () => {
        renderStyle = styleSelect.value;
        if (renderStyle === "green_matrix") {
            colorTheme = "green";
            themeSelect.value = "green";
        }
        if (!isMatrixMode()) {
            renderStaticBuffer();
        }
    });

    motionSelect.addEventListener("change", () => {
        motionMode = motionSelect.value;
    });

    claritySlider.addEventListener("input", () => {
        const val = parseInt(claritySlider.value, 10);
        clarityVal.textContent = `${val}%`;
        clarityOpacity = val / 100;
        if (!isMatrixMode()) {
            renderStaticBuffer();
        }
    });

    resetViewBtn.addEventListener("click", () => {
        zoom = 1.0;
        panX = 0;
        panY = 0;
    });

    copyLinkBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(window.location.href);
            copyLinkBtn.textContent = "Copied!";
            setTimeout(() => { copyLinkBtn.textContent = "Share"; }, 1500);
        } catch {
            copyLinkBtn.textContent = "Failed";
        }
    });

    downloadPngBtn.addEventListener("click", () => {
        const link = document.createElement("a");
        link.download = `${(portrait?.title || "living-ascii").replace(/\s+/g, "_")}_${colorTheme}.png`;
        link.href = (isMatrixMode() ? canvas : bufferCanvas).toDataURL("image/png");
        link.click();
    });

    // Self-contained standalone animated HTML wallpaper export (preserves active theme)
    downloadHtmlBtn.addEventListener("click", () => {
        if (!portrait) return;
        const safeJson = JSON.stringify(portrait).replace(/<\//g, "<\\/");
        const activeTheme = colorTheme;
        const activeOpacity = clarityOpacity;
        const standaloneHtml = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<title>${(portrait.title || "Living ASCII").replace(/[<>&"]/g, "")}</title>
<style>html,body{margin:0;padding:0;background:${activeTheme === "green" ? "#020803" : (portrait.bg || "#0a0a0a")};overflow:hidden}canvas{display:block}</style>
</head>
<body>
<canvas id="c"></canvas>
<script>
const P=${safeJson};
const THEME="${activeTheme}";
const OPACITY=${activeOpacity};
const c=document.getElementById("c"),ctx=c.getContext("2d",{alpha:false});
const bin=atob(P.rgb_b64),rgb=new Uint8Array(bin.length);
for(let i=0;i<bin.length;i++)rgb[i]=bin.charCodeAt(i);
let mx=0,my=0,sx=0,sy=0;
window.addEventListener("mousemove",e=>{mx=e.clientX/innerWidth-.5;my=e.clientY/innerHeight-.5});
function resize(){c.width=innerWidth;c.height=innerHeight}
window.addEventListener("resize",resize);resize();
function getColor(o){
  if(THEME==="true")return[rgb[o],rgb[o+1],rgb[o+2]];
  const lum=(0.299*rgb[o]+0.587*rgb[o+1]+0.114*rgb[o+2])/255;
  if(THEME==="bw"){const v=Math.round(Math.min(1,Math.max(0,(lum-0.5)*1.18+0.5))*255);return[v,v,v];}
  return[Math.round(Math.pow(lum,2.2)*65),Math.min(255,Math.round(lum*255*1.15)),Math.round(Math.pow(lum,1.9)*85)];
}
function loop(){
  sx+=(mx-sx)*.08;sy+=(my-sy)*.08;
  ctx.fillStyle=THEME==="green"?"#020803":(P.bg||"#0a0a0a");ctx.fillRect(0,0,c.width,c.height);
  const cw=Math.min((c.width-40)/P.cols,((c.height-40)/P.rows)*.52),ch=cw/.52;
  const ox=(c.width-P.cols*cw)/2+sx*18,oy=(c.height-P.rows*ch)/2+sy*14;
  ctx.font="700 "+Math.max(4,ch*1.03)+"px Consolas,monospace";ctx.textAlign="center";ctx.textBaseline="middle";
  for(let r=0;r<P.rows;r++){
    for(let col=0;col<P.cols;col++){
      const i=r*P.cols+col,chStr=(P.edges&&P.edges[i]&&P.edges[i]!==" ")?P.edges[i]:P.chars[i];
      if(chStr===" ")continue;
      const [red,green,blue]=getColor(i*3),x=ox+col*cw,y=oy+r*ch;
      ctx.fillStyle="rgba("+red+","+green+","+blue+","+OPACITY+")";
      ctx.fillRect(x,y,cw+.5,ch+.5);
      ctx.fillStyle="rgb("+red+","+green+","+blue+")";
      ctx.fillText(chStr,x+cw*.5,y+ch*.5);
    }
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
<\/script>
</body>
</html>`;

        const blob = new Blob([standaloneHtml], { type: "text/html;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = `${(portrait.title || "living-ascii").replace(/\s+/g, "_")}_${activeTheme}_live.html`;
        link.click();
        URL.revokeObjectURL(url);
    });

    async function init() {
        resizeAll();
        try {
            const res = await fetch(apiUrl);
            if (!res.ok) throw new Error("Failed to load portrait data");
            portrait = await res.json();
            rgbArray = decodeBase64ToUint8(portrait.rgb_b64);
            precomputeLuminance();
            renderStaticBuffer();
            loadingOverlay.classList.add("hidden");
            requestAnimationFrame(animate);
        } catch (err) {
            loadingOverlay.innerHTML = "";
            const p = document.createElement("p");
            p.className = "font-mono text-sm text-red-400";
            p.textContent = "Error loading portrait.";
            loadingOverlay.appendChild(p);
        }
    }

    init();
})();