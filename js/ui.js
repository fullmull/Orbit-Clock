import { root, container, fadeControls, settingsMenu, glowSlider, glowToggle, rainbowOrbitToggle, hElem, mElem, sWrap, formatToggle, secondsToggle, layoutToggle, favicon, ctx, sizeSlider } from './elements.js';
import { state } from './state.js';

export const applyGlow = (val) => {
    root.style.setProperty('--glow-blur', `${val}px`);
    localStorage.setItem('clockGlow', val);
    const percent = (val / 60) * 100;
    glowSlider.style.background = `linear-gradient(to right, var(--main-color) ${percent}%, #333 ${percent}%)`;
};

export const setClockSize = (percent) => {
    const value = Math.min(100, Math.max(55, Number(percent) || 70));
    root.style.setProperty('--size-scale', value / 100);
    sizeSlider.value = value;
    sizeSlider.style.setProperty('--fill', `${((value - 55) / 45) * 100}%`);
    localStorage.setItem('clockScale', value);
};

export const updateGlowState = () => {
    container.classList.toggle('no-glow', !glowToggle.checked);
    localStorage.setItem('useGlow', glowToggle.checked);
};

export const updateRainbowOrbitState = () => {
    container.classList.toggle('rainbow-orbit', rainbowOrbitToggle.checked);
    queueFavicon();
};

const hideUI = () => {
    if (settingsMenu.style.display === 'block' || state.isSizing) return;
    container.classList.add('hidden-ui');
    fadeControls.classList.add('hidden-ui');
    document.querySelectorAll('.gp-focus').forEach(e => e.classList.remove('gp-focus'));
    if (document.activeElement) document.activeElement.blur();
};

let hideSoonTimer = null;

export const showUI = () => {
    container.classList.remove('hidden-ui');
    fadeControls.classList.remove('hidden-ui');
    clearTimeout(state.fadeTimer);
    clearTimeout(hideSoonTimer);
    hideSoonTimer = null;
    state.fadeTimer = setTimeout(hideUI, 5000);
};

export const hideUISoon = (delay = 500) => {
    if (hideSoonTimer || container.classList.contains('hidden-ui')) return;
    hideSoonTimer = setTimeout(() => {
        hideSoonTimer = null;
        hideUI();
    }, delay);
};

let closedRect = null;
const rememberClosedRect = () => {
    if (container.classList.contains('hidden-ui')) closedRect = container.getBoundingClientRect();
};
container.addEventListener('transitionend', rememberClosedRect);

const inRect = (r, x, y) => x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;

export const isOnClock = (x, y) =>
    inRect(container.getBoundingClientRect(), x, y) ||
    (closedRect !== null && !container.classList.contains('hidden-ui') && inRect(closedRect, x, y));

const CURSOR_IDLE_MS = 1000;
let cursorTimer = null;
export const wakeCursor = () => {
    document.body.classList.remove('cursor-idle');
    clearTimeout(cursorTimer);
    cursorTimer = setTimeout(() => document.body.classList.add('cursor-idle'), CURSOR_IDLE_MS);
};

export const openMenu = () => {
    settingsMenu.style.visibility = 'hidden';
    settingsMenu.style.display = 'block';
    let x = parseFloat(settingsMenu.style.left);
    let y = parseFloat(settingsMenu.style.top);
    if (isNaN(x) || isNaN(y)) {
        x = (window.innerWidth - settingsMenu.offsetWidth) / 2;
        y = (window.innerHeight - settingsMenu.offsetHeight) / 2;
    }
    settingsMenu.style.left = `${Math.max(0, Math.min(x, window.innerWidth - settingsMenu.offsetWidth))}px`;
    settingsMenu.style.top = `${Math.max(0, Math.min(y, window.innerHeight - settingsMenu.offsetHeight))}px`;
    settingsMenu.style.visibility = 'visible';
};

export function updateFavicon() {
    ctx.clearRect(0, 0, 32, 32);
    const color = root.style.getPropertyValue('--main-color').trim() || '#2830cc';
    ctx.beginPath();
    ctx.arc(16, 16, 12, 0, Math.PI * 2);
    ctx.lineWidth = 4;
    if (rainbowOrbitToggle.checked) {
        const grad = ctx.createConicGradient(0, 16, 16);
        grad.addColorStop(0, "red"); grad.addColorStop(0.2, "yellow");
        grad.addColorStop(0.4, "green"); grad.addColorStop(0.6, "cyan");
        grad.addColorStop(0.8, "blue"); grad.addColorStop(1, "red");
        ctx.strokeStyle = grad;
    } else {
        ctx.strokeStyle = color;
    }
    ctx.stroke();
    favicon.href = ctx.canvas.toDataURL('image/png');
}

export function updateClock() {
    const now = new Date();
    container.classList.toggle('stacked', layoutToggle.checked);
    container.classList.toggle('has-seconds', secondsToggle.checked);
    document.body.classList.toggle('has-seconds', secondsToggle.checked);
    
    let h = now.getHours();
    if (!formatToggle.checked) h = h % 12 || 12;
    const hStr = h.toString().padStart(2, '0');
    const mStr = now.getMinutes().toString().padStart(2, '0');
    const sStr = now.getSeconds().toString().padStart(2, '0');

    if(hElem.textContent !== hStr) hElem.textContent = hStr;
    if(mElem.textContent !== mStr) mElem.textContent = mStr;
    
    const isStacked = layoutToggle.checked;
    const showSec = secondsToggle.checked;
    const struct = `${isStacked}-${showSec}`;
    
    if (sWrap.dataset.struct !== struct) {
        if (showSec) {
            sWrap.innerHTML = isStacked ? `<div class="stacked-sec"></div>` : `<span class="colon">:</span><span class="classic-sec"></span>`;
        } else {
            sWrap.innerHTML = "";
        }
        sWrap.dataset.struct = struct;
    }
    
    if (showSec) {
        const secEl = isStacked ? sWrap.querySelector('.stacked-sec') : sWrap.querySelector('.classic-sec');
        if (secEl && secEl.textContent !== sStr) secEl.textContent = sStr;
    }
    
    const title = `${hStr}:${mStr} | Orbit Clock`;
    if (document.title !== title) document.title = title;
}

let faviconTimer = null;
export const queueFavicon = () => {
    clearTimeout(faviconTimer);
    faviconTimer = setTimeout(updateFavicon, 250);
};