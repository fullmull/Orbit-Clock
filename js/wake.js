import { wakeToggle } from './elements.js';

let sentinel = null;
let inflight = null;

const attempt = async () => {
    if (sentinel) return true;
    if (document.visibilityState !== 'visible') return false;
    try {
        const lock = await navigator.wakeLock.request('screen');
        if (!wakeToggle.checked) {
            await lock.release();
            return false;
        }
        sentinel = lock;
        lock.addEventListener('release', () => {
            if (sentinel === lock) sentinel = null;
        });
        return true;
    } catch {
        return false;
    }
};

const acquire = () => {
    inflight ??= attempt().finally(() => { inflight = null; });
    return inflight;
};

const release = async () => {
    const lock = sentinel;
    sentinel = null;
    if (!lock) return;
    try {
        await lock.release();
    } catch {
        return;
    }
};

export const applyWakeLock = async () => {
    if (!wakeToggle.checked) {
        localStorage.setItem('useWakeLock', 'false');
        await release();
        return;
    }
    const held = await acquire();
    if (!held) wakeToggle.checked = false;
    localStorage.setItem('useWakeLock', String(wakeToggle.checked));
};

export const initWakeLock = () => {
    if (!('wakeLock' in navigator)) {
        const row = wakeToggle.closest('.setting-row');
        wakeToggle.checked = false;
        wakeToggle.disabled = true;
        row.classList.add('disabled-control');
        row.querySelector('span').textContent = 'Keep Awake (unavailable)';
        return;
    }
    const retry = () => {
        if (wakeToggle.checked) acquire();
    };
    document.addEventListener('visibilitychange', retry);
    document.addEventListener('pointerdown', retry);
    retry();
};
