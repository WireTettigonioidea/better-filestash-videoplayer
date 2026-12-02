import { createElement } from "../../lib/skeleton/index.js";

export default async function(render, { getDownloadUrl, getFilename }) {
    const $page = createElement(`
        <div class="component_videoplayer">
            <div class="vp-stage">

                <video class="vp-video" preload="metadata" playsinline></video>
                <!-- Hints -->
                <div class="vp-hint"></div>
                <div class="vp-center-hint"></div>

                <!-- Controls -->
                <div class="vp-controls">

                    <!-- Seekbar -->
                    <div class="vp-seek-wrap">
                        <div class="vp-seek-tip"></div>
                        <input class="vp-seek" type="range" min="0" max="1000" value="0">
                    </div>

                    <div class="vp-row">
                        <!-- Play/Pause button -->
                        <button class="vp-btn vp-play vp-control-container" aria-label="Play/Pause">${ICONS.play}</button>

                        <!-- Time -->
                        <div class="vp-time-container vp-control-container">
                            <span class="vp-time vp-current">0:00</span>
                            <span>/</span>
                            <span class="vp-time vp-total">0:00</span>
                        </div>

                        <div class="vp-spacer"></div>

                        <!-- Volume Mute - Slider-->
                        <div class="vp-control-container vp-volume-container">
                            <button class="vp-btn vp-mute" aria-label="Mute">${ICONS.volume}</button>
                            <input class="vp-volume" type="range" min="0" max="1" step="0.05" value="1">
                        </div>

                        <!-- Speed dialog toggle -->
                        <button class="vp-speed" aria-label="Playback speed" aria-haspopup="dialog">1×</button>
                        
                        <!-- Fullscreen button -->
                        <button class="vp-btn vp-fs vp-control-container" aria-label="Fullscreen">${ICONS.fullscreen}</button>
                    </div>
                </div>

                <!-- Speed dialog -->
                <div class="vp-speed-panel" role="dialog" aria-label="Playback speed">
                    <div class="vp-speed-card">
                        <div class="vp-speed-head">
                            <span>Speed</span>
                            <span class="vp-speed-value">1×</span>
                        </div>
                        <div class="vp-rate-wrap" style="--n: ${SPEEDS.length - 1}">
                            <input class="vp-rate" type="range" min="0" max="${SPEEDS.length - 1}" step="1" value="1">
                            ${SPEEDS.map((s, i) => `<button class="vp-rate-tick" data-i="${i}" style="--i: ${i}">${s}×</button>`).join("")}
                        </div>
                    </div>
                </div>

            </div>
            <style>${css}</style>
        </div>
    `);
    render($page);

    const $ = (sel) => $page.querySelector(sel);
    const $stage = $(".vp-stage");
    const $video = $(".vp-video");
    const $seek = $(".vp-seek");
    const $volume = $(".vp-volume");
    const setProgress = (v) => $seek.style.setProperty("--p", `${v / 10}%`);

    const fit = () => {
        if (document.fullscreenElement) return;
        const top = Math.max($stage.getBoundingClientRect().top, 0);
        $stage.style.height = `${window.innerHeight - top}px`;
    };
    requestAnimationFrame(fit);
    $video.addEventListener("loadedmetadata", fit);

    const onResize = () => {
        if (!$page.isConnected) {
            window.removeEventListener("resize", onResize);
            document.removeEventListener("fullscreenchange", onResize);
            return;
        }
        fit();
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("fullscreenchange", onResize);

    document.addEventListener("fullscreenchange", () => {
        $(".vp-fs").innerHTML = document.fullscreenElement ? ICONS.fullscreenExit : ICONS.fullscreen;
    });

    const fmt = (s) => {
        if (!isFinite(s)) return "0:00";
        s = Math.floor(s);
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = String(s % 60).padStart(2, "0");
        return h > 0
            ? `${h}:${String(m).padStart(2, "0")}:${sec}`
            : `${m}:${sec}`;
    };

    $video.src = getDownloadUrl();

    const $centerHint = $(".vp-center-hint");
    let centerTimer;
    const flashCenter = (nowPlaying) => {
        $centerHint.innerHTML = nowPlaying ? ICONS.pause : ICONS.play;
        $centerHint.classList.add("show");
        clearTimeout(centerTimer);
        centerTimer = setTimeout(() => $centerHint.classList.remove("show"), 700);
    };

    const toggle = () => {
        const willPlay = $video.paused;
        if (willPlay) $video.play(); else $video.pause();
        flashCenter(willPlay);
    };

    $(".vp-play").onclick = toggle;

    const isTouch = matchMedia("(pointer: coarse)").matches;
    const $controls = $(".vp-controls");

    let timer;
    let overControls = false;

    const showControls = () => {
        $stage.classList.add("vp-active");
        clearTimeout(timer);
        timer = setTimeout(() => {
            if (!overControls) $stage.classList.remove("vp-active");
        }, 2500);
    };
    const hideControls = () => {
        clearTimeout(timer);
        $stage.classList.remove("vp-active");
    };

    $stage.onmousemove = showControls;
    $stage.onmouseleave = hideControls;

    // don't auto-hide while the mouse rests on the control bar
    $controls.addEventListener("pointerenter", (e) => { overControls = e.pointerType === "mouse"; });
    $controls.addEventListener("pointerleave", () => { overControls = false; showControls(); });

    // any interaction with a control restarts the timer
    $controls.addEventListener("pointerdown", showControls);
    $controls.addEventListener("input", showControls);

    const controlsHidden = () =>
    !$stage.classList.contains("vp-active") && !$stage.classList.contains("vp-paused");

    // remember whether the bar was hidden at the moment of the press
    let hiddenAtPress = false;
    $controls.addEventListener("pointerdown", () => { hiddenAtPress = controlsHidden(); }, true);

    // a press on a hidden bar only reveals it, it never triggers the button underneath
    $controls.addEventListener("click", (e) => {
        if (!hiddenAtPress) return;
        hiddenAtPress = false;
        e.stopPropagation();
        e.preventDefault();
    }, true);

    const SEEK_STEP = 5;

    const seekBy = (s) => {
        const max = isFinite($video.duration) ? $video.duration : Infinity;
        $video.currentTime = Math.max(0, Math.min(max, $video.currentTime + s));
    };

    // +5s / -5s feedback, consecutive taps add up
    const $hint = $(".vp-hint");
    let hintTimer;
    let hintTotal = 0;
    let hintSide = 0;
    const flashHint = (side) => {
        hintTotal = side === hintSide ? hintTotal + SEEK_STEP : SEEK_STEP;
        hintSide = side;
        $hint.textContent = `${side < 0 ? "−" : "+"}${hintTotal}s`;
        $hint.className = `vp-hint ${side < 0 ? "left" : "right"} show`;
        clearTimeout(hintTimer);
        hintTimer = setTimeout(() => {
            $hint.classList.remove("show");
            hintTotal = 0;
            hintSide = 0;
        }, 700);
    };

    const DOUBLE_TAP_MS = 300;
    let lastTap = 0;
    let lastSide = 0;

    $video.onclick = (e) => {
        // desktop: plain click toggles, arrow keys handle seeking
        if (!isTouch) {
            toggle();
            showControls();
            return;
        }

        const rect = $video.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;

        // center third: instant play/pause
        if (x > 1 / 3 && x < 2 / 3) {
            lastTap = 0;
            toggle();
            showControls();
            return;
        }

        // side thirds: first tap shows controls, second quick tap on the same side seeks
        const side = x < 0.5 ? -1 : 1;
        const now = Date.now();
        showControls();
        if (now - lastTap < DOUBLE_TAP_MS && side === lastSide) {
            seekBy(side * SEEK_STEP);
            flashHint(side);
        }
        lastTap = now;
        lastSide = side;
    };

    const $tip = $(".vp-seek-tip");
    const THUMB = 14;

    $seek.addEventListener("pointermove", (e) => {
        if (e.pointerType !== "mouse" || !isFinite($video.duration)) return;
        const rect = $seek.getBoundingClientRect();
        const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left - THUMB / 2) / (rect.width - THUMB)));

        $tip.textContent = fmt(ratio * $video.duration);

        const half = $tip.offsetWidth / 2;
        const x = Math.max(half, Math.min(rect.width - half, e.clientX - rect.left));
        $tip.style.left = `${x}px`;
        $tip.classList.add("show");
    });
    $seek.addEventListener("pointerleave", () => $tip.classList.remove("show"));

    $stage.onmousemove = showControls;
    $video.onplay = () => {
        $(".vp-play").innerHTML = ICONS.pause;
        $stage.classList.remove("vp-paused");
    };
    $video.onpause = () => {
        $(".vp-play").innerHTML = ICONS.play;
        $stage.classList.add("vp-paused");
    };
    $stage.classList.add("vp-paused");
    $video.onloadedmetadata = () => ($(".vp-total").textContent = fmt($video.duration));
    $video.ontimeupdate = () => {
        $(".vp-current").textContent = fmt($video.currentTime);
        if ($video.duration) {
            const v = ($video.currentTime / $video.duration) * 1000;
            $seek.value = v;
            setProgress(v);
        }
    };
    $seek.oninput = (e) => {
        setProgress(e.target.value);
        if ($video.duration) $video.currentTime = (e.target.value / 1000) * $video.duration;
    };
    $volume.oninput = (e) => {
        $video.muted = false;
        $video.volume = e.target.value;
    };
    $video.onvolumechange = () => {
        const v = $video.muted ? 0 : $video.volume;
        $volume.value = v;
        $volume.style.setProperty("--p", `${v * 100}%`);
        $(".vp-mute").innerHTML = v === 0 ? ICONS.muted : ICONS.volume;
    };
    $(".vp-mute").onclick = () => { $video.muted = !$video.muted; };
    
    // speed control
    const $speedBtn = $(".vp-speed");
    const $panel = $(".vp-speed-panel");
    const $rate = $(".vp-rate");
    const $ticks = $panel.querySelectorAll(".vp-rate-tick");

    const setSpeed = (i) => {
        i = Math.max(0, Math.min(SPEEDS.length - 1, i));
        const s = SPEEDS[i];
        $video.playbackRate = s;
        $video.defaultPlaybackRate = s; // some browsers reset the rate when the video reloads
        $rate.value = i;
        $rate.style.setProperty("--p", `${(i / (SPEEDS.length - 1)) * 100}%`);
        $(".vp-speed-value").textContent = `${s}×`;
        $speedBtn.textContent = `${s}×`;
        $ticks.forEach((t, j) => t.classList.toggle("active", j === i));
    };

    const speedOpen = () => $panel.classList.contains("open");
    const openSpeed = () => {
        $panel.classList.add("open");
        $stage.classList.add("vp-menu-open");
        if (!isTouch) $rate.focus(); // arrow keys work right away on desktop
    };
    const closeSpeed = () => {
        $panel.classList.remove("open");
        $stage.classList.remove("vp-menu-open");
        $speedBtn.focus({ preventScroll: true });
        showControls();
    };

    $speedBtn.onclick = () => (speedOpen() ? closeSpeed() : openSpeed());
    $rate.oninput = (e) => setSpeed(Number(e.target.value));
    $ticks.forEach((t) => (t.onclick = () => setSpeed(Number(t.dataset.i))));
    $panel.onclick = (e) => { if (e.target === $panel) closeSpeed(); }; // tap outside the card closes

    setSpeed(SPEEDS.indexOf(1));
    $(".vp-fs").onclick = () => {
        if (document.fullscreenElement) return document.exitFullscreen();
        if ($stage.requestFullscreen) return $stage.requestFullscreen();
        if ($video.webkitEnterFullscreen) $video.webkitEnterFullscreen();
    };

    // keyboard shortcuts
    const onKey = (e) => {
        if (!$page.isConnected) return document.removeEventListener("keydown", onKey);
        if (["INPUT", "SELECT"].includes(e.target.tagName)) return;
        if (e.key === " ") { e.preventDefault(); toggle(); }
        if (e.key === "ArrowRight") $video.currentTime += 5;
        if (e.key === "ArrowLeft") $video.currentTime -= 5;
        if (e.key === "ArrowRight") { seekBy(SEEK_STEP); flashHint(1); }
        if (e.key === "ArrowLeft") { seekBy(-SEEK_STEP); flashHint(-1); }
        if (e.key === "f") $(".vp-fs").click();
        if (e.key === "m") $(".vp-mute").click();
    };
    document.addEventListener("keydown", onKey);
}

const css = `
    .component_videoplayer { width: 100%; background: #000; }
    .component_videoplayer .vp-stage { position: relative; width: 100%; overflow: hidden; }
    .component_videoplayer .vp-stage:fullscreen { height: 100% !important; }
    .component_videoplayer .vp-video { width: 100%; height: 100%; object-fit: contain; display: block; }

    .component_videoplayer,
    .component_videoplayer * {
        -webkit-tap-highlight-color: transparent;
    }

    .component_videoplayer .vp-controls {
        position: absolute; left: 0; right: 0; bottom: 0;
        display: flex; flex-direction: column; gap: 8px;
        padding: 24px 0 18px; color: #fff; 
        user-select: none; -webkit-user-select: none;
        --show: 0;
    }
    .component_videoplayer .vp-stage.vp-active .vp-controls,
    .component_videoplayer .vp-stage.vp-paused .vp-controls { --show: 1; }

    .component_videoplayer .vp-controls::before {
        content: ""; position: absolute; inset: 0;
        background: linear-gradient(transparent, rgba(0,0,0,.35));
    }

    .component_videoplayer .vp-controls > * { position: relative; }

    .component_videoplayer .vp-speed {
        border: 1px solid #00000000;
    }

    .component_videoplayer .vp-btn,
    .component_videoplayer .vp-control-container,
    .component_videoplayer .vp-speed {
        box-sizing: border-box;
    }

    .component_videoplayer .vp-controls::before,
    .component_videoplayer .vp-seek,
    .component_videoplayer .vp-seek-wrap,
    .component_videoplayer .vp-control-container,
    .component_videoplayer .vp-speed {
        opacity: var(--show);
        transition: opacity .2s;
    }

    .component_videoplayer .vp-control-container,
    .component_videoplayer .vp-seek-tip,
    .component_videoplayer .vp-speed {
        background-color: rgba(0, 0, 0, 0.6);
        -webkit-backdrop-filter: blur(10px) saturate(1.4);
        backdrop-filter: blur(10px) saturate(1.4);
    }

    .component_videoplayer .vp-stage:not(.vp-active):not(.vp-paused) { cursor: none; }

    .component_videoplayer .vp-btn {
        display: flex; align-items: center; justify-content: center;
        flex: none; width: 36px; height: 36px; padding: 0; margin: 0;
        border: 0; border-radius: 99px;
        background: none; color: inherit; cursor: pointer;
    }
    .component_videoplayer .vp-btn svg { width: 24px; height: 24px; fill: currentColor; display: block; }
    .component_videoplayer .vp-btn:hover { background-color: rgba(63, 63, 63, 0.3); }
    .component_videoplayer .vp-control-container {
        display: flex; align-items: center;
        height: 36px; margin: 0; line-height: 1;
        background-color: rgba(0, 0, 0, 0.3); border-radius: 99px;
    }
    .component_videoplayer .vp-time-container {
        padding: 0 14px; gap: 4px; font-size: 14px; white-space: nowrap;
    }
    .component_videoplayer .vp-time {
        font-size: inherit; min-width: 0; text-align: center; font-variant-numeric: tabular-nums;
        min-width: 4.2ch;
    }
    .component_videoplayer .vp-seek-wrap {
        width: 100%; height: 24px; padding: 0;
        display: flex; align-items: center;
    }
    .component_videoplayer .vp-seek,
    .component_videoplayer .vp-volume {
        -webkit-appearance: none; appearance: none;
        margin: 0; padding: 0; background: transparent; cursor: pointer;
        --p: 0%;
    }
    .component_videoplayer .vp-seek {
        width: 100%; height: 100%;
    }

    .component_videoplayer .vp-volume { width: 80px; height: 24px; --p: 100%; }

    /* Seekbar */
    /* Chrome / Safari */
    .component_videoplayer .vp-seek::-webkit-slider-runnable-track,
    .component_videoplayer .vp-volume::-webkit-slider-runnable-track {
        height: 4px; border-radius: 0;
        background: linear-gradient(to right, #6598f4 var(--p), rgba(50, 50, 50, 0.3) var(--p));
    }

    .component_videoplayer .vp-seek::-webkit-slider-thumb,
    .component_videoplayer .vp-volume::-webkit-slider-thumb {
        -webkit-appearance: none; width: 14px; height: 14px; margin-top: -5px;
        border-radius: 50%; border: 0; background: #fff;
    }
    .component_videoplayer .vp-volume::-webkit-slider-runnable-track { border-radius: 99px; }

    /* Firefox */
    .component_videoplayer .vp-seek::-moz-range-track,
    .component_videoplayer .vp-volume::-moz-range-track {
        height: 4px; border-radius: 0; background: rgba(50, 50, 50, 0.3);
    }
    .component_videoplayer .vp-seek::-moz-range-progress,
    .component_videoplayer .vp-volume::-moz-range-progress {
        height: 4px; border-radius: 0; background: #6598f4;
    }
    .component_videoplayer .vp-seek::-moz-range-thumb,
    .component_videoplayer .vp-volume::-moz-range-thumb {
        width: 14px; height: 14px; border-radius: 50%; border: 0; background: #fff;
    }
    .component_videoplayer .vp-volume::-moz-range-track,
    .component_videoplayer .vp-volume::-moz-range-progress { border-radius: 99px; }

    .component_videoplayer .vp-seek-tip {
        position: absolute; bottom: 100%; left: 0;
        transform: translateX(-50%); margin-bottom: 6px;
        padding: 4px 8px; border-radius: 99px;
        background: rgba(0, 0, 0, 0.3); color: #fff;
        font-size: 12px; font-variant-numeric: tabular-nums; white-space: nowrap;
        opacity: 0; transition: opacity .1s; pointer-events: none;
        border: 1px solid #ffffff20;
        box-shadow: 0 0 5px #00000045;
    }
    .component_videoplayer .vp-seek-tip.show { opacity: 1; }

    .component_videoplayer .vp-row {
        display: flex; align-items: center; gap: 10px;
        padding: 0 16px;
    }
    .component_videoplayer .vp-spacer { flex: 1; }
    .component_videoplayer .vp-volume-container { padding-right: 16px; gap: 4px; }
    .component_videoplayer .vp-volume { width: 80px; margin: 0; }
    .component_videoplayer .vp-speed {
        height: 36px; min-width: 52px; padding: 0 14px; margin: 0; 
        border-radius: 99px; background: rgba(0, 0, 0, 0.3); color: #fff; 
        font-family: inherit; font-size: 14px; text-align: center; 
        font-variant-numeric: tabular-nums;
        cursor: pointer;
    }
    
    /* bar button (a <button> now, buttons don't inherit the font) */
    .component_videoplayer .vp-speed { 
        
    }

    /* keep the bar visible while the window is open, and don't hide the cursor over it */
    .component_videoplayer .vp-stage.vp-menu-open .vp-controls { --show: 1; }

    /* centered speed window */
    .component_videoplayer .vp-speed-panel {
        position: absolute; inset: 0; z-index: 5;
        display: flex; align-items: center; justify-content: center;
        background: rgba(0, 0, 0, .35);
        opacity: 0; visibility: hidden; transition: opacity .15s, visibility .15s;
    }
    .component_videoplayer .vp-speed-panel.open { opacity: 1; visibility: visible; }

    .component_videoplayer .vp-speed-card {
        box-sizing: border-box; width: min(320px, calc(100% - 32px));
        padding: 18px 20px 12px; border-radius: 20px; color: #fff;
        background: rgba(0, 0, 0, 0.6);
        border: 1px solid #ffffff20; box-shadow: 0 8px 30px #00000060;
        -webkit-backdrop-filter: blur(20px) saturate(1.4);
        backdrop-filter: blur(20px) saturate(1.4);
        transform: scale(.95); transition: transform .15s;
    }
    .component_videoplayer .vp-speed-panel.open .vp-speed-card { transform: scale(1); }

    .component_videoplayer .vp-speed-head {
        display: flex; justify-content: space-between; align-items: baseline;
        margin-bottom: 12px; font-size: 14px;
    }
    .component_videoplayer .vp-speed-head span:first-child { opacity: .7; }
    .component_videoplayer .vp-speed-value { font-size: 22px; font-weight: 600; font-variant-numeric: tabular-nums; }

    /* slider: same look as the volume bar, a bit thicker */
    .component_videoplayer .vp-rate-wrap { position: relative; padding-bottom: 28px; }
    .component_videoplayer .vp-rate {
        -webkit-appearance: none; appearance: none; display: block;
        width: 100%; height: 28px; margin: 0; padding: 0;
        background: transparent; cursor: pointer; --p: 33.33%;
    }
    .component_videoplayer .vp-rate::-webkit-slider-runnable-track {
        height: 6px; border-radius: 99px;
        background: linear-gradient(to right, #6598f4 var(--p), rgba(255,255,255,.2) var(--p));
    }
    .component_videoplayer .vp-rate::-webkit-slider-thumb {
        -webkit-appearance: none; width: 18px; height: 18px; margin-top: -6px;
        border-radius: 50%; border: 0; background: #fff; box-shadow: 0 1px 4px #0006;
    }
    .component_videoplayer .vp-rate::-moz-range-track { height: 6px; border-radius: 99px; background: rgba(255,255,255,.2); }
    .component_videoplayer .vp-rate::-moz-range-progress { height: 6px; border-radius: 99px; background: #6598f4; }
    .component_videoplayer .vp-rate::-moz-range-thumb {
        width: 18px; height: 18px; border-radius: 50%; border: 0; background: #fff; box-shadow: 0 1px 4px #0006;
    }

    /* labels sit exactly under each thumb position (9px = half the thumb) */
    .component_videoplayer .vp-rate-tick {
        position: absolute; bottom: 0;
        left: calc(9px + (100% - 18px) * var(--i) / var(--n));
        transform: translateX(-50%);
        padding: 4px 6px; border: 0; border-radius: 99px; background: none;
        color: rgba(255,255,255,.55); font: inherit; font-size: 12px;
        font-variant-numeric: tabular-nums; cursor: pointer;
    }
    .component_videoplayer .vp-rate-tick:hover { color: #fff; }
    .component_videoplayer .vp-rate-tick.active { color: #fff; font-weight: 600; }
    //
    .component_videoplayer .vp-btn svg { width: 24px; height: 24px; fill: currentColor; display: block; }
    .component_videoplayer .vp-btn:hover { 
        border-radius: 99px;
    }

    .component_videoplayer .vp-btn:hover,
    .component_videoplayer .vp-speed:hover { 
        background-color: #ffffff32;
        border: 1px solid #ffffff30;
        box-shadow: 0 0 5px #00000045;
    }
    .component_videoplayer .vp-time-container {
        padding: 0 14px; gap: 4px; font-size: 14px; user-select: none; white-space: nowrap;
    }
    .component_videoplayer input[type="range"] { accent-color: #6598f4; cursor: pointer; }
    .component_videoplayer .vp-stage.vp-paused .vp-controls { opacity: 1; }

    /* stops the browser's own double-tap zoom, and its click delay */
    .component_videoplayer .vp-video { touch-action: manipulation; }
    
    /* On-screen hints */
    .component_videoplayer .vp-hint {
        position: absolute; top: 50%; transform: translateY(-50%);
        padding: 10px 18px; border-radius: 99px;
        background: #2c2c2cb8; color: #fff; font-size: 16px;
        opacity: 0; pointer-events: none; transition: opacity .15s;
    }
    .component_videoplayer .vp-hint.left { left: 12%; }
    .component_videoplayer .vp-hint.right { right: 12%; }
    .component_videoplayer .vp-hint.show { opacity: 1; }

    .component_videoplayer .vp-center-hint {
        position: absolute; top: 50%; left: 50%;
        width: 64px; height: 64px; margin: -32px 0 0 -32px;
        display: flex; align-items: center; justify-content: center;
        border-radius: 50%; background: #2c2c2cb8; color: #fff;
        opacity: 0; transform: scale(.8);
        transition: opacity .25s, transform .25s;
        pointer-events: none;
    }
    .component_videoplayer .vp-center-hint.show { opacity: 1; transform: scale(1); }
    .component_videoplayer .vp-center-hint svg { width: 36px; height: 36px; fill: currentColor; }

    .component_videoplayer .vp-stage { position: relative; width: 100%; overflow: hidden; background: #000; }

    @media (pointer: coarse) {
        .component_videoplayer .vp-rate-wrap { padding-bottom: 34px; }
        .component_videoplayer .vp-rate-tick { padding: 8px 10px; }
    }
    
    /* Small screen specific */
    @media (max-width: 640px) {
        .component_videoplayer .vp-row { padding: 0 10px; gap: 6px; }
        .component_videoplayer .vp-volume { display: none; }
        .component_videoplayer .vp-volume-container { padding-right: 0; }
        .component_videoplayer .vp-time-container { padding: 0 10px; font-size: 12px; }
        .component_videoplayer .vp-speed { padding: 0 8px; font-size: 12px; }
    }
        
    /* Mobile specific */
    @media (hover: none) and (pointer: coarse) {
        .component_videoplayer .vp-volume { display: none; }
        .component_videoplayer .vp-volume-container { padding-right: 0; }
        .component_videoplayer .vp-seek-wrap { height: 36px; }
        .component_videoplayer .vp-seek::-webkit-slider-thumb { width: 18px; height: 18px; margin-top: -7px; }
        .component_videoplayer .vp-seek::-moz-range-thumb { width: 18px; height: 18px; }
        .component_videoplayer .vp-controls { padding-bottom: calc(24px + env(safe-area-inset-bottom, 0px)); }
    }
`;

const svg = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}"/></svg>`;

const ICONS = {
    play: svg("M8 5v14l11-7z"),
    pause: svg("M6 19h4V5H6v14zm8-14v14h4V5h-4z"),
    volume: svg("M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"),
    muted: svg("M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51C20.63 14.91 21 13.5 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3L3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06c1.38-.31 2.63-.95 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4L9.91 6.09 12 8.18V4z"),
    fullscreen: svg("M7 14H5v5h5v-2H7v-3zm-2-4h2V7h3V5H5v5zm12 7h-3v2h5v-5h-2v3zM14 5v2h3v3h2V5h-5z"),
    fullscreenExit: svg("M5 16h3v3h2v-5H5v2zm3-8H5v2h5V5H8v3zm6 11h2v-3h3v-2h-5v5zm2-11V5h-2v5h5V8h-3z"),
};

const SPEEDS = [0.5, 1, 1.5, 2];