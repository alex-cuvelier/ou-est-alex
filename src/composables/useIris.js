import { ref } from 'vue';

/** True while a screen opens: the page fade and the game's timer wait for it */
export const isIrisRunning = ref(false);

function canAnimate() {
    return Boolean(document.startViewTransition) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Opens the next screen in a circle growing from a point (iris.scss).
 * Where view transitions are missing, or motion is reduced, the screen simply changes.
 *
 * @param {{ x: number, y: number, radius?: number }} origin - Viewport coordinates, and the radius the circle starts from
 * @param {Function} change - Changes the screen (route, photo), may be async
 */
export async function openIris({ x, y, radius = 0 }, change) {
    // A second tap while the screen opens must not change it twice
    if (isIrisRunning.value) {
        return;
    }
    if (!canAnimate()) {
        await change();
        return;
    }

    const root = document.documentElement;
    const farthest = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
    root.style.setProperty('--iris-x', `${x}px`);
    root.style.setProperty('--iris-y', `${y}px`);
    root.style.setProperty('--iris-from', `${radius}px`);
    root.style.setProperty('--iris-to', `${farthest}px`);

    isIrisRunning.value = true;
    try {
        await document.startViewTransition(async () => {
            root.classList.add('has-iris');
            await change();
            // A task later, every render the change queued is done (frames are on hold until then)
            await new Promise((resolve) => setTimeout(resolve));
        }).finished;
    } finally {
        root.classList.remove('has-iris');
        isIrisRunning.value = false;
    }
}

/** Circle that an element fits in, to open the next screen from it */
export function circleOf(element) {
    const { left, top, width, height } = element.getBoundingClientRect();
    return { x: left + width / 2, y: top + height / 2, radius: Math.min(width, height) / 2 };
}
