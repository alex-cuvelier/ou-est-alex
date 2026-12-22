/**
 * Confetti of Alex heads, above the photo.
 *
 *   burst(x, y)   a find: a fountain of heads from the spot where Alex was hiding
 *   celebrate()   a level complete: two cannons from the bottom corners, in two waves, once the screen is painted
 *   clear()       everything off the screen at once
 *
 * Each head is a sticker of Alex: it shoots up, then rocks its way down slowly under gravity
 * and air drag, never upside down so that he stays recognizable, and fades out. Its whole
 * path is computed at launch and handed to the browser as a transform/opacity animation,
 * which the GPU plays on its own: nothing runs on the page's thread while the heads fly,
 * so they stay smooth on a phone, and while the photo zooms in.
 * Heights follow the screen height and distances its width, so a phone and a desktop get the same show.
 * Nothing is shown when the device asks for reduced motion.
 */

const IMAGES = [1, 2, 3, 4, 5, 6].map((n) => `/images/particules/bravo-${n}.webp`);

const GRAVITY = 1.26; // screen heights/s²
const DRAG = 3; // per second: heads fall at GRAVITY / DRAG = 0.42 screen height/s at most
const HEAD_SIZE = 110; // px, the height of the closest heads
const HEAD_SHARE = 0.2; // of the short side of the screen at most: on a phone, the heads would pile up
const POP = 0.26; // s, a head grows past its size when launched, then settles
const FADE = 0.4; // s, a head fades out at the end of its life
// s between two keyframes of a path: the browser draws straight lines in between, too short
// to be seen; denser keyframes only cost more to set up at launch
const STEP = 1 / 20;

// Loaded with the game, so that the very first find already has its heads
if (typeof Image !== 'undefined') {
    for (const url of IMAGES) {
        new Image().src = url;
    }
}

let layer = null;
let frame = 0; // requestAnimationFrame of a volley waiting for the screen to be painted
const timers = new Set(); // Waves of a celebrate() still to fire

// --- Utilities ---

function random(min, max) {
    return min + Math.random() * (max - min);
}

// Overshoots to 1.17 before settling at 1: a head pops up to 1.12 of its size
function easeOutBack(t) {
    const c1 = 2.35;
    return 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function prefersReducedMotion() {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

// --- Layer: on the page only while heads are flying ---

function getLayer() {
    if (!layer) {
        layer = document.createElement('div');
        layer.setAttribute('aria-hidden', 'true');
        // No z-index: above the photo, under what sets one (top pills, dock, found card)
        layer.style.cssText = 'position: fixed; inset: 0; overflow: hidden; pointer-events: none;';
        document.body.appendChild(layer);
    }
    return layer;
}

// Once the last head has landed: nothing left to cancel, and a wave still to fire must keep its timer
function dropLayerIfEmpty() {
    if (layer && !layer.childElementCount) {
        layer.remove();
        layer = null;
    }
}

function clear() {
    cancelAnimationFrame(frame);
    for (const timer of timers) {
        clearTimeout(timer);
    }
    timers.clear();
    if (!layer) {
        return;
    }
    for (const animation of layer.getAnimations({ subtree: true })) {
        animation.cancel();
    }
    layer.remove();
    layer = null;
}

// --- Heads ---

/**
 * The flight of a head, as keyframes: launched from (x, y) at vy, it ends up reach px aside.
 * It pops in at launch, rocks and drifts like a falling leaf, and fades out at the end of its life.
 * Ends once faded out or below the screen.
 */
function flight({ x, y, reach, vy, gravity, size, life }, screenHeight) {
    const tilt = random(-0.2, 0.2); // rad
    const swing = random(0.2, 0.45); // rad
    const swingSpeed = random(3, 5.5); // rad/s
    const phase = random(0, Math.PI * 2);
    const fallSpeed = gravity / DRAG;
    const keyframes = [];

    for (let age = 0; ; age += STEP) {
        const braked = 1 - Math.exp(-DRAG * age); // 0 at launch, 1 once the air has stopped its momentum
        const rock = Math.sin(phase + swingSpeed * age);
        const left = x + (reach + 16 * rock) * braked;
        const top = y + fallSpeed * age + ((vy - fallSpeed) / DRAG) * braked;
        const pop = age < POP ? 0.3 + 0.7 * easeOutBack(age / POP) : 1;
        keyframes.push({
            transform: `translate(${left.toFixed(1)}px, ${top.toFixed(1)}px) rotate(${(tilt + swing * rock).toFixed(3)}rad) scale(${pop.toFixed(
                3,
            )}) translate(-50%, -50%)`,
            opacity: age === 0 ? 0 : Math.max(0, Math.min(1, (life - age) / FADE)),
        });
        if (age >= life || top - size / 2 > screenHeight) {
            return keyframes;
        }
    }
}

/**
 * A volley of heads, their speed in screen heights/s: all prepared off the page, added in one go,
 * then started, so that the page is laid out once for the whole volley and not once per head.
 */
function volley(shots, screenHeight) {
    const stage = getLayer();
    const headSize = Math.min(HEAD_SIZE, HEAD_SHARE * Math.min(stage.clientWidth, screenHeight));
    const batch = document.createDocumentFragment();
    const heads = shots.map(({ x, y, reach, speed, delay, life }) => {
        const depth = Math.random(); // 0 far away, 1 close: far heads are smaller, slower and behind
        const pace = 0.55 + 0.45 * depth;
        const size = headSize * pace; // The width follows the image
        const head = document.createElement('img');
        head.src = IMAGES[Math.floor(Math.random() * IMAGES.length)];
        head.alt = '';
        head.draggable = false;
        // Hidden unless animated: before its delay is over (fill backwards), and once landed
        head.style.cssText = `position: absolute; left: 0; top: 0; z-index: ${Math.round(depth * 100)}; height: ${size}px; transform-origin: 0 0; opacity: 0;`;
        batch.appendChild(head);
        const keyframes = flight({ x, y, reach, vy: -speed * screenHeight * pace, gravity: GRAVITY * screenHeight * pace, size, life }, screenHeight);
        return { head, delay, keyframes };
    });
    stage.appendChild(batch);

    for (const { head, delay, keyframes } of heads) {
        const animation = head.animate(keyframes, {
            duration: (keyframes.length - 1) * STEP * 1000,
            delay: delay * 1000,
            fill: 'backwards',
        });
        animation.onfinish = () => {
            head.remove();
            dropLayerIfEmpty();
        };
    }
}

// --- Public API ---

/** The heads of a find */
function fountain(x, y) {
    const { clientWidth: width, clientHeight: height } = getLayer();
    const shots = [];
    for (let i = 0; i < 20; i++) {
        // To both sides, within the screen: the heads land aside, not on Alex while the photo zooms in on him
        const side = i % 2 ? 1 : -1;
        const room = Math.max(width / 4, side > 0 ? width - x : x);
        shots.push({ x, y, reach: side * room * random(0.4, 1), speed: random(1, 2.7), delay: random(0, 0.08), life: random(3, 3.8) });
    }
    volley(shots, height);
}

/** One wave of a level complete: heads shot from both bottom corners towards the middle */
function cannons() {
    const { clientWidth: width, clientHeight: height } = getLayer();
    const shots = [];
    for (let i = 0; i < 10; i++) {
        // Up to the top of the screen, the two jets cross
        const reach = width * random(0.12, 0.8);
        const speed = random(2.8, 4.2);
        const delay = random(0, 0.12);
        const life = random(3.4, 4.2);
        shots.push({ x: -10, y: height + 10, reach, speed, delay, life }, { x: width + 10, y: height + 10, reach: -reach, speed, delay, life });
    }
    volley(shots, height);
}

function after(ms, fire) {
    const timer = setTimeout(() => {
        timers.delete(timer);
        fire();
    }, ms);
    timers.add(timer);
}

// A timer set from a frame callback fires once that frame is painted: preparing the heads never holds back what the player sees first
function afterPaint(fire) {
    frame = requestAnimationFrame(() => after(0, fire));
}

/** A find: heads spring up from (x, y), in viewport coordinates, once the zoom on Alex has started */
function burst(x, y) {
    if (!prefersReducedMotion()) {
        afterPaint(() => fountain(x, y));
    }
}

/** A level complete: two waves of cannons, each one built only when it fires */
function celebrate() {
    if (prefersReducedMotion()) {
        return;
    }
    afterPaint(() => {
        cannons();
        after(450, cannons);
    });
}

export default { burst, celebrate, clear };
