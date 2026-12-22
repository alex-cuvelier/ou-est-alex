<template>
    <div class="oea-add-image-view oea-stage" :class="[`oea-add-image-view--${step}`, { 'oea-stage--end': !isOnStage }]">
        <template v-if="isOnStage">
            <div class="oea-backdrop" :style="{ backgroundImage: `url(${imageSrc})` }" aria-hidden="true"></div>

            <main class="oea-photo-area oea-add-image-view__area">
                <div
                    ref="imageWrapper"
                    class="oea-image-wrapper oea-add-image-view__photo"
                    :class="{ 'oea-dragging': isDragging, 'oea-snapping': isSnapping }"
                    :style="{ ...transformStyle, '--ratio': originalWidth / originalHeight, '--zoom': scale }"
                    @mousedown.left="onMouseDown"
                    @mousemove="onMouseMove"
                    @wheel="onWheel"
                    @touchstart="onTouchStart"
                    @touchmove="onTouchMove"
                    @touchend="onTouchEnd"
                >
                    <img class="oea-img" :src="imageSrc" alt="Photo à ajouter" draggable="false" />
                    <template v-if="step === 'outline'">
                        <svg class="oea-add-image-view__outline" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                            <polygon :points="outline" />
                            <polygon :points="outline" />
                        </svg>
                        <span
                            v-for="(point, index) in points"
                            :key="index"
                            class="oea-add-image-view__point"
                            :style="{ left: point.x * 100 + '%', top: point.y * 100 + '%' }"
                            @mousedown.stop
                            @touchstart.stop
                            @pointerdown="grabPoint($event, index)"
                            @pointermove="dragPoint"
                            @pointerup="releasePoint"
                            @pointercancel="releasePoint"
                        ></span>
                    </template>
                </div>
            </main>
        </template>

        <template v-else>
            <div class="oea-add-image-view__landscape oea-landscape" aria-hidden="true"></div>
            <main class="oea-add-image-view__page">
                <header class="oea-add-image-view__title">
                    <h1>{{ step === 'photo' ? 'Où cacher Alex ?' : `Photo ${imageId}` }}</h1>
                    <img class="oea-add-image-view__alex" :src="`/images/poses/alex-${step === 'photo' ? 5 : 3}.webp`" alt="" />
                </header>

                <label
                    v-if="step === 'photo'"
                    class="oea-add-image-view__drop"
                    :class="{ 'is-over': isDraggingOver, 'is-loading': isLoading }"
                    @dragover.prevent="isDraggingOver = true"
                    @dragleave="isDraggingOver = false"
                    @drop.prevent="onDrop"
                >
                    <input class="oea-visually-hidden" type="file" accept="image/*,.heic" :disabled="isLoading" @change="onFileChange" />
                    <span ref="dropIcon" class="oea-add-image-view__drop-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
                    </span>
                    <b>{{ isLoading ? 'Un instant…' : 'Dépose une photo ici' }}</b>
                    <span v-if="loadError" role="alert">{{ loadError }}</span>
                    <span v-else>ou clique pour la choisir (JPG, PNG, HEIC)</span>
                </label>

                <div v-else class="oea-add-image-view__ticket">
                    <div class="oea-add-image-view__fields">
                        <label>
                            Numéro
                            <input v-model="imageId" type="text" inputmode="numeric" />
                        </label>
                        <label>
                            Lieu
                            <input v-model="group" type="text" list="oea-known-groups" placeholder="Bretagne" />
                            <datalist id="oea-known-groups">
                                <option v-for="name in knownGroups" :key="name" :value="name"></option>
                            </datalist>
                        </label>
                        <label>
                            Niveau
                            <select v-model="difficultyLevel">
                                <option v-for="level in levels" :key="level.value" :value="level.value">{{ level.name }}</option>
                            </select>
                        </label>
                        <p v-if="idTaken" role="alert">Le numéro {{ imageId }} est déjà pris par une autre photo.</p>
                    </div>
                    <pre ref="jsonBlock" class="oea-add-image-view__json">{{ jsonOutput }}</pre>
                </div>
            </main>
        </template>

        <div class="oea-top">
            <div class="oea-steps" aria-hidden="true">
                <span v-for="(name, index) in STEPS" :key="name" class="oea-steps__step" :class="{ 'is-current': index <= stepIndex }"></span>
            </div>
            <div class="oea-top-row">
                <RouterLink v-tooltip.bottom="tooltip('Retour au jeu')" class="oea-pill" :to="{ name: 'levelChooser' }">
                    <svg class="oea-pill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                    {{ STEP_NAMES[step] }} · {{ stepIndex + 1 }}/{{ STEPS.length }}
                </RouterLink>
                <span v-if="step === 'outline'" class="oea-pill oea-add-image-view__hint">
                    Clique autour d'Alex
                    <span>· molette pour zoomer</span>
                </span>
            </div>
        </div>

        <nav v-if="step !== 'photo'" class="oea-dock oea-add-image-view__dock" aria-label="Étapes">
            <button v-tooltip.top="tooltip('Étape précédente')" type="button" class="oea-dock-btn" aria-label="Étape précédente" @click="goToPreviousStep">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>

            <template v-if="step === 'size'">
                <div class="oea-add-image-view__size">
                    <label>
                        <input v-model.number="displayWidth" class="oea-digits" type="number" min="1" @input="updateHeight" />
                        Largeur
                    </label>
                    <label>
                        <input v-model.number="displayHeight" class="oea-digits" type="number" min="1" @input="updateWidth" />
                        Hauteur
                    </label>
                </div>
                <div class="oea-add-image-view__scale" role="group" aria-label="Taille par rapport à l'original">
                    <button
                        v-for="percentage in PERCENTAGES"
                        :key="percentage"
                        type="button"
                        :aria-pressed="displayWidth === scaled(originalWidth, percentage)"
                        @click="applyPercentage(percentage)"
                    >
                        {{ percentage }} %
                    </button>
                </div>
            </template>

            <button
                v-else-if="step === 'outline'"
                type="button"
                class="oea-dock-tool"
                :class="{ 'is-off': !points.length }"
                :disabled="!points.length"
                @click="points = []"
            >
                <span class="oea-dock-icon">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V4.5h4V7M7 7l1 13h8l1-13" /></svg>
                </span>
                Effacer
            </button>

            <template v-else>
                <button type="button" class="oea-dock-tool" @click="copyJsonOutput">
                    <span class="oea-dock-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <path v-if="isCopied" d="M5 12.5l4.5 4.5L19 7.5" />
                            <path
                                v-else
                                d="M11 9h7a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2h-7a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2zM5.5 15A1.5 1.5 0 0 1 4 13.5V6a2 2 0 0 1 2-2h7.5A1.5 1.5 0 0 1 15 5.5"
                            />
                        </svg>
                    </span>
                    {{ isCopied ? 'Copié !' : 'Copier' }}
                </button>
                <button type="button" class="oea-dock-tool" @click="downloadImage">
                    <span class="oea-dock-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" /></svg>
                    </span>
                    Télécharger
                </button>
            </template>

            <button
                v-if="step !== 'sheet'"
                v-tooltip.top="tooltip('Étape suivante')"
                type="button"
                class="oea-dock-btn"
                :disabled="!isStepDone"
                aria-label="Étape suivante"
                @click="goToNextStep"
            >
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
        </nav>
    </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import useImageZoom from '@/composables/useImageZoom.js';
import { circleOf, openIris } from '@/composables/useIris.js';
import fr from '@/locales/fr.json';
import quests from '@/quests.json';
import { tooltip } from '@/utils/tooltip.js';

const STEPS = ['photo', 'size', 'outline', 'sheet'];
const STEP_NAMES = { photo: 'Photo', size: 'Dimensions', outline: 'Contour', sheet: 'Fiche' };
const PERCENTAGES = [25, 50, 75, 100];
const MIN_POINTS = 3;

// --- Steps ---

const stepIndex = ref(0);
const step = computed(() => STEPS[stepIndex.value]);
const isOnStage = computed(() => step.value === 'size' || step.value === 'outline');
const isStepDone = computed(() => (step.value === 'size' ? displayWidth.value > 0 && displayHeight.value > 0 : points.value.length >= MIN_POINTS));

function goToNextStep(event) {
    if (step.value === 'outline') {
        openIris(circleOf(event.currentTarget), () => stepIndex.value++);
    } else {
        stepIndex.value++;
    }
}

function goToPreviousStep() {
    stepIndex.value--;
    resetTransform();
    if (step.value === 'photo') {
        resetPhoto();
    }
}

// --- Photo ---

const imageSrc = ref('');
const originalWidth = ref(0);
const originalHeight = ref(0);
const isLoading = ref(false);
const isDraggingOver = ref(false);
const loadError = ref('');
const dropIcon = ref(null);
let image = null;

function onFileChange(event) {
    loadPhoto(event.target.files[0]);
    // The same file can be chosen again after an error
    event.target.value = '';
}

function onDrop(event) {
    isDraggingOver.value = false;
    loadPhoto(event.dataTransfer.files[0]);
}

async function loadPhoto(file) {
    if (!file || isLoading.value) {
        return;
    }
    isLoading.value = true;
    loadError.value = '';
    try {
        await showPhoto(await toReadable(file));
    } catch (error) {
        console.error('Photo not loaded:', error);
        loadError.value = error.userMessage ?? 'Photo illisible : essaie un JPG, un PNG ou un HEIC';
        resetPhoto();
        return;
    } finally {
        isLoading.value = false;
    }
    openIris(circleOf(dropIcon.value), () => stepIndex.value++);
}

async function toReadable(file) {
    // heic-to weighs ~2.5 MB: only fetched once a file is actually being processed
    const { heicTo, isHeic } = await import('heic-to').catch((cause) => {
        throw Object.assign(new Error('heic-to unavailable', { cause }), { userMessage: 'Convertisseur indisponible : vérifie la connexion et réessaie' });
    });
    const fileIsHeic = file.type === 'image/heic' || file.name.toLowerCase().endsWith('.heic') || (await isHeic(file));
    return fileIsHeic ? heicTo({ blob: file, type: 'image/jpeg', quality: 0.85 }) : file;
}

async function showPhoto(blob) {
    imageSrc.value = URL.createObjectURL(blob);
    image = new Image();
    image.src = imageSrc.value;
    await image.decode();
    originalWidth.value = displayWidth.value = image.naturalWidth;
    originalHeight.value = displayHeight.value = image.naturalHeight;
}

function resetPhoto() {
    URL.revokeObjectURL(imageSrc.value);
    imageSrc.value = '';
    image = null;
    points.value = [];
}

// --- Dimensions ---

const displayWidth = ref(0);
const displayHeight = ref(0);

const scaled = (length, percentage) => Math.round((length * percentage) / 100);

function updateHeight() {
    displayHeight.value = Math.round((displayWidth.value * originalHeight.value) / originalWidth.value);
}

function updateWidth() {
    displayWidth.value = Math.round((displayHeight.value * originalWidth.value) / originalHeight.value);
}

function applyPercentage(percentage) {
    displayWidth.value = scaled(originalWidth.value, percentage);
    displayHeight.value = scaled(originalHeight.value, percentage);
}

// --- Outline: points as fractions of the photo, they hold whatever its dimensions ---

const points = ref([]);
const imageWrapper = ref(null);
const outline = computed(() => points.value.map(({ x, y }) => `${x * 100},${y * 100}`).join(' '));

const { scale, isDragging, isSnapping, transformStyle, resetTransform, onMouseDown, onMouseUp, onMouseMove, onWheel, onTouchStart, onTouchMove, onTouchEnd } =
    useImageZoom(addPoint, imageWrapper);

function toFractions({ clientX, clientY }) {
    const { left, top, width, height } = imageWrapper.value.getBoundingClientRect();
    return { x: (clientX - left) / width, y: (clientY - top) / height };
}

function addPoint(event) {
    if (step.value === 'outline') {
        points.value.push(toFractions(event));
    }
}

let grabbed = null; // The point held, and how far from its center

function grabPoint(event, index) {
    event.currentTarget.setPointerCapture(event.pointerId);
    const { x, y } = toFractions(event);
    grabbed = { index, x: points.value[index].x - x, y: points.value[index].y - y };
}

function dragPoint(event) {
    if (!grabbed) {
        return;
    }
    const { x, y } = toFractions(event);
    const clamp = (value) => Math.min(1, Math.max(0, value));
    points.value[grabbed.index] = { x: clamp(x + grabbed.x), y: clamp(y + grabbed.y) };
}

function releasePoint() {
    grabbed = null;
}

// --- Sheet ---

const levels = Object.entries(fr.difficulty)
    .filter(([level]) => level !== 'all')
    .map(([level, name]) => ({ value: Number(level), name }));

// Next free id after the existing quests (the latest ones are stored as strings)
const existingIds = quests.filter((quest) => quest.id != null).map((quest) => String(quest.id));
const nextId = String(Math.max(0, ...existingIds.map(Number).filter(Number.isFinite)) + 1);

// Places already used, most frequent first
const groupCounts = quests.reduce((counts, quest) => {
    if (quest.group) counts[quest.group] = (counts[quest.group] || 0) + 1;
    return counts;
}, {});
const knownGroups = Object.keys(groupCounts).sort((a, b) => groupCounts[b] - groupCounts[a]);

const imageId = ref(nextId);
const idTaken = computed(() => existingIds.includes(imageId.value.trim()));
const group = ref('');
const difficultyLevel = ref(0);

const jsonOutput = computed(() =>
    JSON.stringify(
        {
            id: imageId.value,
            url: `/images/${imageId.value}.jpg`,
            coords: points.value.map(({ x, y }) => `${Math.round(x * displayWidth.value)},${Math.round(y * displayHeight.value)}`).join(','),
            width: displayWidth.value,
            height: displayHeight.value,
            difficultyLevel: difficultyLevel.value,
            group: group.value.trim() || undefined,
        },
        null,
        2,
    ),
);

const jsonBlock = ref(null);
const isCopied = ref(false);

async function copyJsonOutput() {
    try {
        await navigator.clipboard.writeText(jsonOutput.value);
        isCopied.value = true;
        setTimeout(() => {
            isCopied.value = false;
        }, 2000);
    } catch {
        // Clipboard refused: the text is selected, to be copied by hand
        window.getSelection().selectAllChildren(jsonBlock.value);
    }
}

function downloadImage() {
    const canvas = document.createElement('canvas');
    canvas.width = displayWidth.value;
    canvas.height = displayHeight.value;
    canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/jpeg');
    link.download = `${imageId.value}.jpg`;
    link.click();
}

onMounted(() => {
    document.addEventListener('mouseup', onMouseUp);
});

onUnmounted(() => {
    document.removeEventListener('mouseup', onMouseUp);
    resetPhoto();
});
</script>

<style lang="scss">
// The stage, the photo, the dashes and the round buttons are the game's (OeaView.vue)
.oea-add-image-view {
    --title-height: 9.5rem;

    @media (min-width: 720px) and (min-height: 521px) {
        --title-height: 15rem;
    }
}

// --- The photo, whole on the screen ---

.oea-add-image-view__area {
    container-type: size;

    // Two rows of controls on a phone
    .oea-add-image-view--size & {
        @media (max-width: 719px) {
            padding-bottom: calc(10.75rem + var(--safe-bottom));
        }
    }
}

.oea-add-image-view__photo {
    width: min(100cqw, calc(100cqh * var(--ratio)));
    height: min(100cqh, calc(100cqw / var(--ratio)));

    .oea-add-image-view--size & .oea-img {
        cursor: grab;
    }
}

.oea-add-image-view__outline {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;

    // Same width whatever the zoom: a white line, the red one over it
    polygon {
        fill: none;
        stroke: #fff;
        stroke-width: calc(6px / var(--zoom));
        stroke-linejoin: round;
        vector-effect: non-scaling-stroke;

        & + polygon {
            fill: color-mix(in srgb, var(--hot) 18%, transparent);
            stroke: var(--hot);
            stroke-width: calc(3px / var(--zoom));
        }
    }
}

.oea-add-image-view__point {
    position: absolute;
    width: 14px;
    height: 14px;
    border: 3px solid var(--hot);
    border-radius: 50%;
    background: #fff;
    box-shadow: 0 1px 4px rgba(16, 17, 20, 0.5);
    transform: translate(-50%, -50%) scale(calc(1 / var(--zoom)));
    cursor: grab;

    &:active {
        cursor: grabbing;
    }

    // Easier to catch than it looks
    &::before {
        content: '';
        position: absolute;
        inset: -9px;
        border-radius: 50%;
    }
}

.oea-add-image-view__hint {
    gap: 0.3em;
    margin-left: auto;
    cursor: default;

    span {
        @media (max-width: 719px), (hover: none) {
            display: none;
        }
    }
}

// --- Controls ---

.oea-add-image-view__dock {
    .oea-dock-tool {
        width: auto;
        min-width: 5rem;
        padding: 0 0.625rem;
    }

    .oea-add-image-view--size & {
        height: auto;
        display: grid;
        grid-template: 'size size size' 'previous scale next' / auto 1fr auto;
        gap: 0.625rem;
        padding: 0.75rem;

        > .oea-dock-btn {
            grid-area: previous;

            &:last-child {
                grid-area: next;
            }
        }

        @media (min-width: 720px) {
            grid-template: 'previous size scale next' / auto auto auto auto;
            align-items: center;
            gap: 1.25rem;
            width: max-content;
        }
    }

    // The page scrolls under it
    .oea-add-image-view--sheet & {
        position: fixed;
        gap: 0.25rem;
        width: max-content;
        background: var(--page-dock);
    }
}

.oea-add-image-view__size {
    grid-area: size;
    display: flex;
    justify-content: center;
    gap: 0.625rem;

    label {
        display: grid;
        justify-items: center;
        gap: 0.1875rem;
        font-size: 0.8125rem;
        font-weight: 600;
        line-height: 1;
    }

    input {
        width: 5rem;
        height: 1.875rem;
        padding: 0 0.25rem;
        border: 0;
        border-radius: 0.625rem;
        background: rgba(255, 255, 255, 0.16);
        color: inherit;
        font: inherit;
        font-size: 1rem;
        text-align: center;
        appearance: textfield;

        &::-webkit-inner-spin-button {
            display: none;
        }
    }
}

.oea-add-image-view__scale {
    grid-area: scale;
    display: flex;
    justify-content: space-between;
    padding: 0.25rem;
    border-radius: var(--radius-pill);
    background: rgba(255, 255, 255, 0.12);

    button {
        flex: 1 1 auto;
        height: 2.5rem;
        padding: 0 0.625rem;
        border: 0;
        border-radius: var(--radius-pill);
        background: none;
        font-size: 0.875rem;
        font-weight: 650;
        white-space: nowrap;
        cursor: pointer;
        transition: background-color 150ms ease;

        &:hover {
            background: rgba(255, 255, 255, 0.12);
        }

        &[aria-pressed='true'] {
            background: #fff;
            color: #101114;
        }
    }
}

// --- First and last steps: a page under the landscape, as the recap ---

.oea-add-image-view__landscape {
    position: absolute;
    inset: 0 0 auto;
    height: calc(1.5rem + var(--safe-top) + var(--title-height) + 3rem);
}

.oea-add-image-view__page {
    position: relative;
    isolation: isolate;
    max-width: 58rem;
    margin: 0 auto;
    padding: calc(1.5rem + var(--safe-top)) max(1.125rem, env(safe-area-inset-right, 0px)) calc(7rem + var(--safe-bottom))
        max(1.125rem, env(safe-area-inset-left, 0px));
}

.oea-add-image-view__title {
    position: relative;
    z-index: -1;
    min-height: var(--title-height);
    padding-right: 48%;
    padding-bottom: 1.25rem;
    display: flex;
    align-items: flex-end;
    color: #fff;

    // Over Alex: a long number stays readable
    h1 {
        position: relative;
        z-index: 1;
        font-size: clamp(1.5rem, min(7.5vw, 11.5svh), 5.25rem);
        font-weight: 900;
        letter-spacing: -0.05em;
        line-height: 0.95;
        overflow-wrap: anywhere;
        text-shadow: var(--relief);
    }

    @media (min-width: 720px) {
        padding-right: 40%;
        padding-bottom: 1.75rem;
    }
}

// Behind the card, which hides where the picture is cut
.oea-add-image-view__alex {
    position: absolute;
    right: 1.25rem;
    bottom: -0.5rem;
    height: 8.5rem;

    @media (min-width: 720px) and (min-height: 521px) {
        right: 1.5rem;
        height: 15.5rem;
    }
}

.oea-add-image-view__drop {
    position: relative;
    min-height: max(15rem, 42svh);
    display: grid;
    align-content: center;
    justify-items: center;
    gap: 0.375rem;
    padding: 2rem;
    border-radius: 1.375rem;
    background: var(--ticket);
    color: var(--mid);
    text-align: center;
    text-wrap: balance;
    box-shadow:
        0 1px 2px rgba(12, 34, 38, 0.18),
        0 10px 22px rgba(12, 34, 38, 0.18);
    cursor: pointer;

    &::before {
        content: '';
        position: absolute;
        inset: 0.875rem;
        border: 2px dashed var(--ink);
        border-radius: 0.75rem;
        opacity: 0.2;
        transition: opacity 150ms ease;
    }

    &:hover::before,
    &.is-over::before {
        opacity: 0.6;
    }

    &.is-loading {
        cursor: progress;
    }

    &:has(:focus-visible) {
        outline: 3px solid var(--focus);
        outline-offset: 3px;
    }

    // Dragging over them does not leave the card
    > * {
        pointer-events: none;
    }

    b {
        font-family: var(--font-display);
        font-size: clamp(1.125rem, 5vw, 1.625rem);
        font-weight: 800;
        letter-spacing: -0.035em;
        line-height: 1.2;
        color: var(--ink);
    }

    [role='alert'] {
        font-weight: 650;
        color: var(--ink);
    }
}

.oea-add-image-view__drop-icon {
    width: 4.5rem;
    height: 4.5rem;
    margin-bottom: 0.625rem;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: var(--ink);
    color: var(--on-ink);
    transition: transform 240ms var(--ease-spring);

    svg {
        width: 1.875rem;
        height: 1.875rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.6;
        stroke-linecap: round;
    }

    .is-over > & {
        transform: scale(1.12);
    }

    .is-loading > & {
        animation: dropWait 900ms ease-in-out infinite alternate;
    }
}

@keyframes dropWait {
    to {
        transform: scale(0.86);
    }
}

// The quest as a ticket: its fields, then the JSON to tear off
.oea-add-image-view__ticket {
    --notch: 0.6875rem;

    filter: drop-shadow(0 1px 2px rgba(12, 34, 38, 0.18)) drop-shadow(0 10px 22px rgba(12, 34, 38, 0.18));
}

@mixin notches($edge) {
    mask:
        radial-gradient(circle at 0 $edge, transparent var(--notch), #000 calc(var(--notch) + 0.5px)) left / 51% 100% no-repeat,
        radial-gradient(circle at 100% $edge, transparent var(--notch), #000 calc(var(--notch) + 0.5px)) right / 51% 100% no-repeat;
}

.oea-add-image-view__fields {
    display: grid;
    gap: 1rem;
    padding: 1.25rem 1.375rem 1.5rem;
    border-radius: 1.375rem 1.375rem 0 0;
    background: var(--ticket);
    @include notches(100%);

    label {
        display: grid;
        gap: 0.375rem;
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--mid);
    }

    input,
    select {
        width: 100%;
        min-width: 0;
        height: 3.25rem;
        padding: 0 0.875rem;
        border: 0;
        border-radius: 0.875rem;
        background: color-mix(in srgb, var(--ink) 7%, var(--ticket));
        color: var(--ink);
        font-family: var(--font-display);
        font-size: 1.125rem;
        font-weight: 750;
        letter-spacing: -0.03em;
    }

    // Keeps the arrow off the edge, and the text in line with the other fields
    select {
        padding: 0 0 0 0.625rem;
        border-right: 0.75rem solid transparent;
    }

    ::placeholder {
        color: var(--mid);
        opacity: 0.6;
    }

    p {
        font-weight: 650;
        color: var(--ink);
    }

    @media (min-width: 720px) {
        grid-template-columns: minmax(0, 0.7fr) minmax(0, 1.15fr) minmax(0, 1.15fr);
        padding: 1.5rem 2rem 1.75rem;

        p {
            grid-column: 1 / -1;
        }
    }
}

.oea-add-image-view__json {
    position: relative;
    // Over the fields by a hair: no line of light between the two parts
    margin-top: -1px;
    padding: 1.5rem 1.375rem;
    border-radius: 0 0 1.375rem 1.375rem;
    background: var(--ticket);
    font-family: ui-monospace, 'Cascadia Mono', Consolas, monospace;
    font-size: 0.875rem;
    line-height: 1.6;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    @include notches(0);

    // Where it tears off
    &::before {
        content: '';
        position: absolute;
        inset: 0 1.25rem auto;
        border-top: 2px dashed currentColor;
        opacity: 0.2;
    }

    @media (min-width: 720px) {
        padding: 1.75rem 2rem;
    }
}

// --- Phone held sideways: these two keep their controls at the bottom, too wide for the side ---

@media (max-height: 520px) and (orientation: landscape) {
    .oea-add-image-view--size,
    .oea-add-image-view--sheet {
        .oea-add-image-view__dock {
            left: 50%;
            right: auto;
            bottom: calc(0.75rem + var(--safe-bottom));
            transform: translateX(-50%);
            width: max-content;
            height: auto;
            min-height: 4.5rem;
            padding: 0 0.75rem;
            flex-direction: row;
        }
    }

    .oea-add-image-view--size .oea-add-image-view__area {
        padding-bottom: calc(5.75rem + var(--safe-bottom));
    }
}
</style>
