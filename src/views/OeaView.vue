<template>
    <div class="oea-stage" :class="{ 'oea-stage--end': !isQuest }">
        <template v-if="isQuest">
            <!-- Blurred thumbnail behind the photo: no black bars, and a placeholder while the photo loads -->
            <div class="oea-backdrop" :style="{ backgroundImage: `url(${thumbUrl(currentQuest)})` }" aria-hidden="true"></div>

            <main ref="photoArea" class="oea-photo-area">
                <div
                    ref="imageWrapper"
                    class="oea-image-wrapper"
                    :class="{
                        'oea-display-clue': displayClue,
                        'oea-dragging': isDragging,
                        'oea-snapping': isSnapping,
                        'oea-shaking': isShaking,
                    }"
                    :style="{ ...wrapperStyle, ...transformStyle }"
                    @mousedown.left="onMouseDown"
                    @mousemove="onMouseMove"
                    @wheel="onWheel"
                    @touchstart="onTouchStart"
                    @touchmove="onTouchMove"
                    @touchend="onTouchEnd"
                >
                    <img ref="photo" class="oea-img" :src="currentQuest.url" :alt="$t('quest.photoAlt')" draggable="false" @load="onImageLoad" />
                    <span
                        v-for="miss in misses"
                        :key="miss.id"
                        class="oea-miss"
                        :class="{ 'oea-miss--below': miss.y < 20 }"
                        :style="{ left: miss.x + '%', top: miss.y + '%' }"
                        aria-hidden="true"
                    >
                        <span v-if="miss.id === misses.at(-1).id" class="oea-miss__no oea-sticker oea-sticker--no">{{ $t('quest.no') }}</span>
                    </span>
                    <span
                        v-if="isFound && ring && !closingRing"
                        ref="alexRingElement"
                        class="oea-alex-ring"
                        :class="{ 'oea-alex-ring--spotlight': justFound }"
                        :style="{ left: ring.x + '%', top: ring.y + '%', width: ring.width + '%', height: ring.height + '%' }"
                        aria-hidden="true"
                    ></span>
                </div>
                <!-- While the photo zooms in: a ring of its own closes on Alex, the photo's one would be stretched with it -->
                <span v-if="closingRing" ref="alexRingElement" class="oea-closing-ring" :style="closingRing" aria-hidden="true"></span>
            </main>

            <div class="oea-top">
                <!-- The level at a glance: one dash per photo, red once Alex is found -->
                <div class="oea-steps" aria-hidden="true">
                    <span
                        v-for="(quest, index) in levelPhotos"
                        :key="quest.id"
                        class="oea-steps__step"
                        :class="['is-' + questsStore.questStatus(quest.id), { 'is-current': index === currentQuestIndex }]"
                    ></span>
                </div>
                <div class="oea-top-row">
                    <RouterLink v-tooltip.bottom="tooltip($t('quest.back'))" class="oea-pill" :to="{ name: 'levelChooser' }">
                        <svg class="oea-pill-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                        {{ $t('quest.position', { level: $t('difficulty.' + currentDifficultyLevel), index: currentQuestIndex + 1, count: photoCount }) }}
                    </RouterLink>
                    <span
                        v-tooltip.bottom="tooltip($t('quest.timerHint'))"
                        class="oea-pill oea-pill--timer oea-digits"
                        role="timer"
                        :aria-label="$t('quest.timer')"
                    >
                        {{ formatClock(clock) }}
                    </span>
                    <button
                        v-tooltip.left="tooltip($t('home.howTo'))"
                        type="button"
                        class="oea-pill oea-pill--round"
                        :aria-label="$t('header.showInstructions')"
                        @click="instructionsVisible = true"
                    >
                        ?
                    </button>
                </div>
            </div>

            <span v-if="justFound" class="oea-yes oea-sticker" aria-hidden="true">{{ $t('quest.yes') }}</span>

            <!-- Alex found, just now or earlier in the run: the time on this photo and the way on -->
            <Transition name="oea-found">
                <div v-if="isFound" class="oea-found" role="status">
                    <OeaCloseUp :quest="currentQuest" />
                    <div class="oea-found-text">
                        <b>{{ $t(justFound ? 'quest.foundIn' : 'quest.alreadyFound', { time: formatClock(runStat.time) }) }}</b>
                        <span class="oea-found-details">
                            <span v-for="detail in foundDetails" :key="detail">{{ detail }}</span>
                        </span>
                    </div>
                    <button
                        type="button"
                        class="oea-found-next"
                        :class="{ 'is-counting': justFound }"
                        :style="{ '--advance-delay': ADVANCE_DELAY + 'ms' }"
                        @click="advance"
                    >
                        <span>{{ upcomingQuest ? $t('quest.continue') : $t('quest.recap') }}</span>
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                    </button>
                </div>
            </Transition>

            <nav class="oea-dock" :aria-label="$t('quest.controls')">
                <button
                    v-tooltip.top="tooltip($t('quest.previous') + ' (←)')"
                    type="button"
                    class="oea-dock-btn"
                    :disabled="currentQuestIndex === 0"
                    :aria-label="$t('quest.previous')"
                    @click="questsStore.goToPreviousQuest"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
                </button>
                <!-- The two tools share one look (icon + label), framed by the round arrows -->
                <button
                    v-tooltip.top="tooltip($t('header.ask-clue'))"
                    type="button"
                    class="oea-dock-tool"
                    :class="{ 'is-nudging': suggestClue, 'is-off': isFound }"
                    :disabled="displayClue || isFound"
                    :aria-label="$t('quest.askClue', { clues: $t('quest.clues', totalClues) })"
                    @click="showClue"
                >
                    <span class="oea-dock-icon">
                        <img src="@/assets/icons/compass-solid.svg" alt="" />
                        <span v-if="totalClues" class="oea-compass-count oea-digits" aria-hidden="true">{{ totalClues }}</span>
                    </span>
                    {{ $t('quest.clue') }}
                </button>
                <button v-tooltip.top="tooltip($t('grid.title'))" type="button" class="oea-dock-tool" @click="gridVisible = true">
                    <span class="oea-dock-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true">
                            <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
                            <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
                            <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
                            <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
                        </svg>
                    </span>
                    {{ $t('quest.photos') }}
                </button>
                <button
                    v-tooltip.top="tooltip(nextLabel + ' (→)')"
                    type="button"
                    class="oea-dock-btn"
                    :aria-label="nextLabel"
                    @click="questsStore.goToNextQuest"
                >
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
                </button>
            </nav>

            <OeaQuestGrid v-model:visible="gridVisible" />
        </template>
        <OeaEndStats v-else />
    </div>
</template>

<script setup>
import OeaCloseUp from '@/components/OeaCloseUp.vue';
import OeaEndStats from '@/components/OeaEndStats.vue';
import OeaQuestGrid from '@/components/OeaQuestGrid.vue';

import { ref, watch, computed, onMounted, onUnmounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';

import { useQuestsStore } from '@/stores/questsStore.js';
import { useUiStore } from '@/stores/uiStore.js';
import { pointInPolygon, toPolygon, getRandomPointInCircle, alexPosition, alexRing, formatClock, thumbUrl } from '@/utils/utils.js';
import { tooltip } from '@/utils/tooltip.js';
import confetti from '@/composables/useConfetti';
import useImageZoom from '@/composables/useImageZoom.js';
import { circleOf, isIrisRunning, openIris } from '@/composables/useIris.js';

import { playOk, playKo, playNoob } from '@/composables/useSounds.js';

const CLUE_SHRINK = 0.8;
const CLUE_MIN_SIZE = 50;
const CLUE_DURATION = 200; // ms on screen: a glimpse, with a quick fade in and out
const CLUE_NUDGE_DELAY = 90; // seconds searching without a clue before the compass pulses
const MISS_LIFETIME = 2500;
const FOUND_ZOOM = 15; // Zoom on Alex once found, lower when his ring would not fit on screen
const FOUND_ZOOM_DURATION = 1600;
const ADVANCE_DELAY = 2800; // ms from the find to the next photo: the zoom on Alex, then time to read the card
const CLOCK_REFRESH = 250; // ms between two refreshes of the displayed time

const route = useRoute();
const router = useRouter();

const questsStore = useQuestsStore();
const { currentDifficultyLevel, currentQuest, upcomingQuest, currentQuestIndex, photoCount, levelPhotos, runStats } = storeToRefs(questsStore);
const { instructionsVisible } = storeToRefs(useUiStore());

const isQuest = computed(() => currentQuest.value?.type === 'quest');

const { t } = useI18n();
// On the last photo, "next" leads to the end-of-level recap
const nextLabel = computed(() => (currentQuestIndex.value === photoCount.value - 1 ? t('quest.finish') : t('quest.next')));

// --- Route → store (direct link, refresh, browser back) ---

function parseLevel(param) {
    if (param === 'all') {
        return 'all';
    }
    const level = parseInt(param);
    return Number.isNaN(level) ? 0 : level;
}

// A level switch opens it where its run is, then the photo of the URL is shown if it exists
function applyRoute(params) {
    const level = parseLevel(params?.difficultyLevel);
    if (level !== currentDifficultyLevel.value) {
        questsStore.openLevel(level);
    }
    questsStore.setCurrentQuestIndex((parseInt(params?.imageIndex) || 1) - 1);
}

applyRoute(route.params);

// --- Current visit on the displayed photo ---
// The run keeps what the earlier visits did; the visit holds what happened since it began,
// until it is committed to the run (Alex found, photo left, page hidden).

const visit = ref({ level: null, questId: null, clueCount: 0, noCount: 0 });
const justFound = ref(false); // found during this visit, not in an earlier one
const previousBest = ref(null); // best time before this find, to tell a new record
const imageLoaded = ref(false);
const gridVisible = ref(false);
const pageVisible = ref(!document.hidden);

const runStat = computed(() => runStats.value[currentQuest.value?.id] ?? null);
const isFound = computed(() => Boolean(runStat.value?.found));
const totalClues = computed(() => (runStat.value?.clueCount ?? 0) + visit.value.clueCount);

// --- Timer: measured with timestamps, the interval only refreshes the display ---

// Counts only while the player is actually searching: the photo on screen, nothing over it
const timerRunning = computed(
    () => isQuest.value && imageLoaded.value && !isFound.value && !instructionsVisible.value && !gridVisible.value && !isIrisRunning.value && pageVisible.value,
);

let visitMs = 0; // searching time of the visit, up to runningSince
let runningSince = null;
const visitSeconds = ref(0);

function elapsedMs() {
    return visitMs + (runningSince === null ? 0 : performance.now() - runningSince);
}

function refreshClock() {
    visitSeconds.value = elapsedMs() / 1000;
}

// Sync: the measure starts and stops at the very moment, not at the next render
watch(
    timerRunning,
    (running) => {
        if (running) {
            runningSince = performance.now();
        } else if (runningSince !== null) {
            visitMs += performance.now() - runningSince;
            runningSince = null;
        }
    },
    { flush: 'sync' },
);

// Time on this photo in the whole run, the current visit included
const clock = computed(() => (runStat.value?.time ?? 0) + visitSeconds.value);

const clockInterval = setInterval(refreshClock, CLOCK_REFRESH);

const photo = ref(null);

function onImageLoad() {
    imageLoaded.value = true;
}

// A photo from the cache can be complete before its load event: no need to wait for it
function checkImageLoaded() {
    if (photo.value?.complete && photo.value.naturalWidth > 0) {
        imageLoaded.value = true;
    }
}

function onVisibilityChange() {
    pageVisible.value = !document.hidden;
    // The tab may never come back (closed, app killed on mobile): save the visit now
    if (document.hidden) {
        commitVisit();
    }
}

// Moves the visit into the run (time, clues, misses), then goes on measuring from zero
function commitVisit(found = false) {
    const { level, questId, clueCount, noCount } = visit.value;
    const time = Math.round(elapsedMs() / 100) / 10;
    visitMs = 0;
    if (runningSince !== null) {
        runningSince = performance.now();
    }
    visit.value = { ...visit.value, clueCount: 0, noCount: 0 };

    // Not even a tenth of a second and nothing done: nothing to record
    if (found || time > 0 || clueCount > 0 || noCount > 0) {
        questsStore.recordAttempt(questId, { time, clueCount, noCount, found }, level);
    }
    refreshClock();
}

function startVisit() {
    // Stops the timer until the new photo is on screen
    imageLoaded.value = false;
    visitMs = 0;
    runningSince = null;
    visit.value = { level: currentDifficultyLevel.value, questId: currentQuest.value?.id ?? null, clueCount: 0, noCount: 0 };
    justFound.value = false;
    clearTimeout(advanceTimeout);
    misses.value = [];
    hideClue();
    // The circle goes on shrinking from where the earlier visits left it
    clueFactor.value = CLUE_SHRINK ** (runStat.value?.clueCount ?? 0);
    refreshClock();
}

// --- Layout: fit the photo in the area between the top pills and the dock ---

const photoArea = ref(null);
const imageWrapper = ref(null);
const wrapperSize = ref({ width: 0, height: 0 });
const clueBase = ref(0);

function updateLayout() {
    const area = photoArea.value;
    if (!area || !isQuest.value) {
        return;
    }

    const style = getComputedStyle(area);
    const availableWidth = area.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
    const availableHeight = area.clientHeight - parseFloat(style.paddingTop) - parseFloat(style.paddingBottom);
    const ratio = currentQuest.value.width / currentQuest.value.height;

    let width = availableWidth;
    let height = availableWidth / ratio;
    if (height > availableHeight) {
        height = availableHeight;
        width = availableHeight * ratio;
    }

    wrapperSize.value = { width, height };
    clueBase.value = Math.min(availableWidth, availableHeight);
}

const resizeObserver = new ResizeObserver(() => updateLayout());

watch(photoArea, (element, previous) => {
    if (previous) {
        resizeObserver.unobserve(previous);
    }
    if (element) {
        resizeObserver.observe(element);
    }
});

// --- Clue: a circle around Alex, smaller at each use ---

const displayClue = ref(false);
const clueFactor = ref(1);
const clueCenter = ref({ x: 0.5, y: 0.5 }); // fraction of the photo
const clueSize = computed(() => Math.max(CLUE_MIN_SIZE, clueBase.value * clueFactor.value));
const suggestClue = computed(() => clock.value >= CLUE_NUDGE_DELAY && totalClues.value === 0 && !isFound.value);

const {
    scale,
    isDragging,
    isSnapping,
    transformStyle,
    resetTransform,
    animateZoomTo,
    onMouseDown,
    onMouseUp,
    onMouseMove,
    onWheel,
    onTouchStart,
    onTouchMove,
    onTouchEnd,
} = useImageZoom(checkAlexFound, imageWrapper);

const wrapperStyle = computed(() => {
    const { width, height } = wrapperSize.value;
    return {
        width: width + 'px',
        height: height + 'px',
        '--clue-size': clueSize.value + 'px',
        '--clue-x': clueCenter.value.x * width - clueSize.value / 2 + 'px',
        '--clue-y': clueCenter.value.y * height - clueSize.value / 2 + 'px',
        '--zoom': scale.value,
        '--clue-duration': CLUE_DURATION + 'ms',
    };
});

function randomizeClueCenter() {
    const { width, height } = wrapperSize.value;
    if (!width || !height) {
        return;
    }
    const alex = alexPosition(currentQuest.value);
    const point = getRandomPointInCircle((alex.x / 100) * width, (alex.y / 100) * height, Math.max(0, clueSize.value / 2 - 20));
    clueCenter.value = { x: point.x / width, y: point.y / height };
}

let clueTimeout = null;

function showClue() {
    playNoob();
    visit.value.clueCount++;
    randomizeClueCenter();
    displayClue.value = true;
    clueTimeout = setTimeout(() => {
        displayClue.value = false;
        if (clueSize.value > CLUE_MIN_SIZE) {
            clueFactor.value *= CLUE_SHRINK;
        }
    }, CLUE_DURATION);
}

// Photo changed or Alex found while the circle is on screen
function hideClue() {
    clearTimeout(clueTimeout);
    displayClue.value = false;
}

// --- Clicks on the photo ---

const isShaking = ref(false);
const misses = ref([]);
let missId = 0;

function addMiss(event) {
    const image = event.target;
    const id = ++missId;
    misses.value = [...misses.value.slice(-4), { id, x: (event.offsetX / image.width) * 100, y: (event.offsetY / image.height) * 100 }];
    setTimeout(() => {
        misses.value = misses.value.filter((miss) => miss.id !== id);
    }, MISS_LIFETIME);
}

function checkAlexFound(event) {
    if (isFound.value) {
        return;
    }

    const xRatio = event.target.naturalWidth / event.target.width;
    const yRatio = event.target.naturalHeight / event.target.height;
    const polygon = toPolygon(currentQuest.value.coords, xRatio, yRatio);

    if (pointInPolygon(polygon, event.offsetX, event.offsetY)) {
        onAlexFound();
    } else {
        playKo();
        visit.value.noCount++;
        addMiss(event);
        isShaking.value = true;
        setTimeout(() => {
            isShaking.value = false;
        }, 400);
    }
}

let advanceTimeout = null;
const closingRing = ref(null); // Its place on the screen, while the photo zooms in on Alex

function onAlexFound() {
    previousBest.value = questsStore.bestTime(currentQuest.value.id);
    // Saved at once: the find is kept even if the tab is closed during the animation
    commitVisit(true);
    justFound.value = true;
    misses.value = [];
    hideClue();
    playOk();
    advanceTimeout = setTimeout(autoAdvance, ADVANCE_DELAY);

    // The zoom brings the ring to the middle of the photo, and the heads spring from there
    const { width, height } = wrapperSize.value;
    const area = photoArea.value.getBoundingClientRect();
    // The ring kept within 70% of the screen's short side
    const zoom = Math.max(1, Math.min(FOUND_ZOOM, (0.7 * Math.min(area.width, area.height)) / ((ring.value.width / 100) * width)));
    const wrapper = imageWrapper.value; // Its layout box, the zoom aside
    const center = { x: wrapper.offsetLeft + wrapper.offsetWidth / 2, y: wrapper.offsetTop + wrapper.offsetHeight / 2 };
    closingRing.value = {
        left: center.x + 'px',
        top: center.y + 'px',
        width: (ring.value.width / 100) * width * zoom + 'px',
        '--from-x': (ring.value.x / 100 - 0.5) * width + 'px',
        '--from-y': (ring.value.y / 100 - 0.5) * height + 'px',
        '--zoom-duration': FOUND_ZOOM_DURATION + 'ms',
    };
    animateZoomTo((ring.value.x / 100) * width, (ring.value.y / 100) * height, zoom, FOUND_ZOOM_DURATION).then(() => {
        closingRing.value = null;
    });
    confetti.burst(area.left + center.x, area.top + center.y);
}

// --- Once found: the card, then the next photo still to search ---

// Found just now, the photo zooms in: the ring hugs Alex. Seen again later, unzoomed, it stays big enough to be seen
const ring = computed(() => alexRing(currentQuest.value, { hug: justFound.value }));

// Compared as displayed (whole seconds), so that a record never reads "0:12, before 0:12"
const shownSeconds = (seconds) => Math.floor(seconds);

const foundDetails = computed(() => {
    const stat = runStat.value;
    if (!stat?.found) {
        return [];
    }

    const parts = [stat.clueCount ? t('quest.clues', stat.clueCount) : t('quest.noClue')];
    if (stat.noCount) {
        parts.push(t('quest.nos', stat.noCount));
    }

    const best = justFound.value ? previousBest.value : questsStore.bestTime(currentQuest.value.id);
    if (justFound.value && best != null && shownSeconds(stat.time) < shownSeconds(best)) {
        parts.push(t('quest.newRecord', { time: formatClock(best) }));
    } else if (best != null && shownSeconds(best) < shownSeconds(stat.time)) {
        parts.push(t('quest.record', { time: formatClock(best) }));
    }
    return parts;
});

const alexRingElement = ref(null);

// The next photo still to search, or the recap when there is none left: it opens from the ring around Alex
function advance() {
    clearTimeout(advanceTimeout);
    openIris(circleOf(alexRingElement.value ?? photoArea.value), () => {
        confetti.clear();
        questsStore.goToNextToSearch();
    });
}

// After a find: not while the photo grid or the help is open, the card then waits for a tap
function autoAdvance() {
    if (!gridVisible.value && !instructionsVisible.value) {
        advance();
    }
}

function preloadUpcomingImage() {
    if (!upcomingQuest.value || upcomingQuest.value.id === currentQuest.value?.id) {
        return;
    }

    const upcomingImage = new Image();
    upcomingImage.src = upcomingQuest.value.url;
}

// --- Quest changes (navigation, found, level change) ---

watch(currentQuest, async () => {
    commitVisit();
    gridVisible.value = false;

    // Replaced, not pushed: the back button leaves the level instead of going back photo by photo
    router.replace({
        name: 'quest',
        params: {
            difficultyLevel: currentDifficultyLevel.value,
            imageIndex: currentQuestIndex.value + 1,
        },
    });

    resetTransform();
    startVisit();
    questsStore.rememberPosition();

    if (isQuest.value) {
        await nextTick();
        updateLayout();
        checkImageLoaded();
    }
});

watch(
    () => route.params,
    (params) => {
        if (route.name === 'quest') {
            applyRoute(params);
        }
    },
);

watch(upcomingQuest, preloadUpcomingImage, { immediate: true });

onMounted(() => {
    startVisit();
    questsStore.rememberPosition();
    checkImageLoaded();

    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('visibilitychange', onVisibilityChange);
});

onUnmounted(() => {
    commitVisit();
    clearInterval(clockInterval);
    clearTimeout(clueTimeout);
    clearTimeout(advanceTimeout);
    resizeObserver.disconnect();
    confetti.clear();
    document.removeEventListener('mouseup', onMouseUp);
    document.removeEventListener('visibilitychange', onVisibilityChange);
});
</script>

<style lang="scss">
.oea-stage {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: hidden;
    background: var(--stage);
    color: var(--on-glass);
    --focus: #fff;

    &--end {
        --focus: var(--ink);

        overflow-y: auto;
        background: var(--paper);
        color: var(--ink);
    }
}

.oea-backdrop {
    position: absolute;
    inset: -48px;
    background-size: cover;
    background-position: center;
    filter: blur(36px) saturate(1.5) brightness(0.72);
    pointer-events: none;
}

// The photo is fitted between the top pills and the dock, but can be zoomed beneath them
.oea-photo-area {
    position: absolute;
    inset: 0;
    display: flex;
    align-items: center;
    justify-content: center;
    // From one edge of a phone to the other: the photo is as large as it can be
    padding: calc(5.25rem + var(--safe-top)) 0 calc(6.25rem + var(--safe-bottom));
    overflow: hidden;

    @media (min-width: 720px) {
        padding-inline: 1.5rem;
    }
}

.oea-image-wrapper {
    position: relative;
    flex: 0 0 auto;
    overflow: hidden;
    touch-action: none;
    box-shadow: 0 24px 70px -20px rgba(8, 8, 10, 0.65);

    @media (min-width: 720px) {
        border-radius: var(--radius-photo);
    }

    .oea-img {
        display: block;
        width: 100%;
        height: 100%;
        cursor: crosshair;
        user-select: none;
        -webkit-user-drag: none;
    }

    &.oea-dragging .oea-img {
        cursor: grabbing;
    }

    &.oea-snapping {
        transition: transform 0.3s cubic-bezier(0.25, 1, 0.5, 1);
    }

    // Clue: red ring, white inner line, and the rest of the photo dimmed
    &::after,
    &::before {
        content: '';
        display: none;
        position: absolute;
        border-radius: 50%;
        pointer-events: none;
    }

    // Fades in, stays long enough to be seen, fades out (duration set from CLUE_DURATION)
    &.oea-display-clue::after,
    &.oea-display-clue::before {
        display: block;
        animation: clueShow var(--clue-duration, 200ms) ease-out forwards;

        // Without motion: shown as is for the same time, no fade
        @media (prefers-reduced-motion: reduce) {
            animation: none;
        }
    }

    &::after {
        top: var(--clue-y);
        left: var(--clue-x);
        width: var(--clue-size);
        height: var(--clue-size);
        border: 4px solid var(--hot);
        box-shadow: 0 0 0 100vmax rgba(16, 17, 20, 0.5);
    }

    &::before {
        z-index: 1;
        top: calc(var(--clue-y) + 4px);
        left: calc(var(--clue-x) + 4px);
        width: calc(var(--clue-size) - 8px);
        height: calc(var(--clue-size) - 8px);
        border: 2px solid #fff;
    }
}

// Wrong click: a cross where it landed, and « Non ! » just above; same size whatever the zoom
.oea-miss {
    position: absolute;
    width: 18px;
    height: 18px;
    pointer-events: none;
    transform: translate(-50%, -50%) scale(calc(1 / var(--zoom, 1)));
    animation: missFade 2.5s ease-out both;

    &::before,
    &::after {
        content: '';
        position: absolute;
        left: 50%;
        top: 0;
        width: 4px;
        height: 100%;
        margin-left: -2px;
        border-radius: 2px;
        background: #fff;
        box-shadow: 0 0 4px rgba(0, 0, 0, 0.7);
    }

    &::before {
        transform: rotate(45deg);
    }

    &::after {
        transform: rotate(-45deg);
    }
}

.oea-miss__no {
    position: absolute;
    left: 50%;
    bottom: calc(100% + 0.5rem);
    font-size: 1.125rem;
    transform: translateX(-50%) rotate(-6deg);
    transform-origin: 50% 160%;
    animation: missNo 1.1s var(--ease-out) both;

    // Close to the top of the photo, which would cut it
    .oea-miss--below & {
        bottom: auto;
        top: calc(100% + 0.5rem);
        transform-origin: 50% -60%;
    }
}

@keyframes missNo {
    0% {
        opacity: 0;
        scale: 0.6;
    }
    14%,
    76% {
        opacity: 1;
        scale: 1;
    }
    100% {
        opacity: 0;
        scale: 0.94;
    }
}

// Alex once found: the ring follows the photo when zoomed, its line stays thin
.oea-alex-ring {
    position: absolute;
    border: calc(3px / var(--zoom, 1)) solid var(--hot);
    border-radius: 50%;
    box-shadow: 0 0 0 calc(2px / var(--zoom, 1)) #fff;
    pointer-events: none;
    transform: translate(-50%, -50%);
    animation: ringIn 400ms var(--ease-out) both;

    @media (prefers-reduced-motion: reduce) {
        animation: none;
    }

    // Found just now: the rest of the photo dimmed, as under a clue
    // Takes over from the closing ring, exactly as it stops
    &--spotlight {
        border-width: calc(7px / var(--zoom, 1));
        box-shadow:
            0 0 0 calc(3px / var(--zoom, 1)) #fff,
            0 0 0 100vmax rgba(16, 17, 20, 0.55);
        animation: none;
    }
}

// Same easing as the zoom (useImageZoom.js): it stays on Alex all the way to the middle of the screen
.oea-closing-ring {
    position: absolute;
    aspect-ratio: 1;
    border: 7px solid var(--hot);
    border-radius: 50%;
    box-shadow:
        0 0 0 3px #fff,
        0 0 0 100vmax rgba(16, 17, 20, 0.55);
    pointer-events: none;
    transform: translate(-50%, -50%);
    animation:
        ringCloses var(--zoom-duration) cubic-bezier(0.25, 1, 0.5, 1) both,
        ringFade 240ms ease both;
}

@keyframes ringCloses {
    from {
        transform: translate(calc(-50% + var(--from-x)), calc(-50% + var(--from-y))) scale(2.6);
    }
}

@keyframes ringFade {
    from {
        opacity: 0;
    }
}

@keyframes ringIn {
    from {
        opacity: 0;
        transform: translate(-50%, -50%) scale(1.3);
    }
}

@keyframes clueShow {
    0% {
        opacity: 0;
        transform: scale(1.08);
    }
    10% {
        opacity: 1;
        transform: scale(1);
    }
    72% {
        opacity: 1;
    }
    100% {
        opacity: 0;
    }
}

@keyframes missFade {
    0% {
        opacity: 0;
    }
    8%,
    70% {
        opacity: 1;
    }
    100% {
        opacity: 0;
    }
}

// Shake animation on wrong answer (applied to img to avoid conflicting with wrapper transform)
.oea-image-wrapper.oea-shaking .oea-img {
    animation: imgShake var(--transition-shake);
}

@keyframes imgShake {
    0%,
    100% {
        transform: translateX(0);
    }
    20% {
        transform: translateX(-8px);
    }
    40% {
        transform: translateX(8px);
    }
    60% {
        transform: translateX(-5px);
    }
    80% {
        transform: translateX(5px);
    }
}

// --- Top: the level's dashes, then the pills ---

.oea-top {
    position: absolute;
    top: 0;
    left: 0;
    right: 0;
    z-index: 2;
    display: grid;
    gap: 0.625rem;
    padding: calc(0.625rem + var(--safe-top)) max(0.75rem, env(safe-area-inset-right, 0px)) 0 max(0.75rem, env(safe-area-inset-left, 0px));
    pointer-events: none;

    @media (min-width: 720px) {
        padding-inline: 1.5rem;
    }
}

.oea-top-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;

    > * {
        pointer-events: auto;
    }
}

.oea-steps {
    display: flex;
    gap: 3px;
}

.oea-steps__step {
    flex: 1 1 0;
    height: 5px;
    border-radius: 3px;
    background: rgba(255, 255, 255, 0.34);
    box-shadow: 0 1px 3px rgba(16, 17, 20, 0.25);
    transition: background-color 300ms ease;

    &.is-found {
        background: var(--hot);
    }

    &.is-current {
        background: #fff;
    }

    &.is-current.is-found {
        background: var(--hot);
        box-shadow: 0 0 0 1.5px #fff;
    }
}

.oea-pill-icon {
    width: 1.1rem;
    height: 1.1rem;
    margin-left: -0.375rem;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.8;
    stroke-linecap: round;
    stroke-linejoin: round;
}

.oea-pill--timer {
    margin-left: auto;
    cursor: default;
}

.oea-pill--round {
    width: 2.75rem;
    padding: 0;
    justify-content: center;
    font-size: 1.0625rem;
    font-weight: 700;
}

// --- Dock ---

.oea-dock {
    position: absolute;
    left: 50%;
    bottom: calc(1rem + var(--safe-bottom));
    z-index: 2;
    transform: translateX(-50%);
    width: min(calc(100% - 1.5rem), 25rem);
    height: 4.5rem;
    padding: 0 0.75rem;
    // Equal gaps between the four buttons
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-radius: 2.25rem;
    background: var(--glass);
    color: var(--on-glass);
    backdrop-filter: blur(18px) saturate(160%);
    -webkit-backdrop-filter: blur(18px) saturate(160%);
    box-shadow:
        inset 0 0 0 1px var(--glass-line),
        0 16px 36px -14px rgba(8, 8, 10, 0.6);

    svg {
        width: 1.375rem;
        height: 1.375rem;
    }

    path {
        fill: none;
        stroke: currentColor;
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    rect {
        fill: currentColor;
    }
}

.oea-dock-btn {
    width: 3rem;
    height: 3rem;
    display: grid;
    place-items: center;
    border: 0;
    border-radius: 50%;
    background: rgba(255, 255, 255, 0.16);
    cursor: pointer;
    transition:
        background-color 150ms ease,
        transform 150ms var(--ease-out);

    &:not(:disabled):hover {
        background: rgba(255, 255, 255, 0.22);
    }

    &:not(:disabled):active {
        transform: scale(0.92);
    }

    &:disabled {
        opacity: 0.3;
        cursor: default;
    }
}

// Clue and photo grid: same box, icon over label. The clue stays discreet on purpose
// (it costs, and the "noob" sound says so); red is kept for Alex.
.oea-dock-tool {
    width: 5rem;
    height: 3.5rem;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 0.3125rem;
    padding: 0;
    border: 0;
    border-radius: 1.25rem;
    background: none;
    font-size: 0.8125rem;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    transition:
        background-color 150ms ease,
        transform 150ms var(--ease-out);

    &:not(:disabled):hover {
        background: rgba(255, 255, 255, 0.12);
    }

    &:not(:disabled):active {
        transform: scale(0.94);
    }

    &:disabled {
        cursor: default;
    }

    // Stuck for a while without any clue: a slow, discreet halo
    &.is-nudging {
        animation: compassNudge 2.4s ease-in-out infinite;

        // Without motion, the halo stays on instead of pulsing
        @media (prefers-reduced-motion: reduce) {
            box-shadow: 0 0 0 3px rgba(255, 255, 255, 0.22);
        }
    }
}

.oea-dock-icon {
    position: relative;
    display: grid;
    place-items: center;
    width: 1.625rem;
    height: 1.625rem;

    img,
    svg {
        width: 1.625rem;
        height: 1.625rem;
    }

    img {
        filter: brightness(0) invert(1);
    }
}

.oea-compass-count {
    position: absolute;
    top: -0.375rem;
    right: -0.75rem;
    min-width: 1.25rem;
    height: 1.25rem;
    padding: 0 0.3rem;
    display: grid;
    place-items: center;
    border-radius: var(--radius-pill);
    background: var(--on-glass);
    color: var(--stage);
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 1;
}

// Nothing left to find on this photo
.oea-dock-tool.is-off {
    opacity: 0.35;
}

// --- Found: « Oui ! », then the card just above the dock ---

.oea-yes {
    position: absolute;
    left: 50%;
    top: calc(5.5rem + var(--safe-top));
    z-index: 2;
    font-size: clamp(3rem, 15vw, 5.5rem);
    transform: translateX(-50%) rotate(-7deg);
    pointer-events: none;
    animation: yesIn 520ms var(--ease-spring) 120ms both;
}

@keyframes yesIn {
    from {
        opacity: 0;
        scale: 0.6;
    }
}

.oea-found {
    position: absolute;
    left: 50%;
    bottom: calc(1rem + 4.5rem + 0.625rem + var(--safe-bottom));
    z-index: 2;
    transform: translateX(-50%);
    width: min(calc(100% - 1.5rem), 25rem);
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.625rem 0.625rem 0.625rem 0.75rem;
    border-radius: 2.25rem;
    background: #fff;
    color: #101114;
    box-shadow: 0 16px 36px -14px rgba(8, 8, 10, 0.6);

    .oea-close-up {
        flex: 0 0 auto;
        width: 3.25rem;
    }
}

.oea-found-text {
    min-width: 0;
    flex: 1;
    display: grid;
    gap: 0.125rem;

    b {
        font-size: 1rem;
        font-weight: 700;
        letter-spacing: -0.015em;
        line-height: 1.2;
    }
}

// Clues, misses, record: each one whole, wrapping between them on narrow screens
.oea-found-details {
    display: flex;
    flex-wrap: wrap;
    column-gap: 0.35em;
    font-size: 0.8125rem;
    line-height: 1.3;
    color: #5d6068;

    span {
        white-space: nowrap;
    }

    span:not(:last-child)::after {
        content: ' ·';
    }
}

.oea-found-next {
    position: relative;
    flex: 0 0 auto;
    display: inline-flex;
    align-items: center;
    gap: 0.375rem;
    height: 3.25rem;
    padding: 0 0.875rem 0 1.125rem;
    border: 0;
    border-radius: var(--radius-pill);
    overflow: hidden;
    background: #101114;
    color: #fff;
    font-size: 0.9375rem;
    font-weight: 650;
    --focus: #101114;
    cursor: pointer;
    transition: transform 150ms var(--ease-out);

    &:active {
        transform: scale(0.96);
    }

    > * {
        position: relative;
    }

    svg {
        width: 1.125rem;
        height: 1.125rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.4;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    // Just found: the button fills up until the next photo comes
    &.is-counting::before {
        content: '';
        position: absolute;
        inset: 0;
        background: rgba(255, 255, 255, 0.22);
        transform-origin: left;
        animation: advanceCountdown var(--advance-delay) linear forwards;
    }
}

@keyframes advanceCountdown {
    from {
        transform: scaleX(0);
    }
    to {
        transform: scaleX(1);
    }
}

.oea-found-enter-active {
    transition:
        opacity 200ms ease,
        transform 420ms var(--ease-spring);
}

.oea-found-leave-active {
    transition: opacity 120ms ease;
}

.oea-found-enter-from {
    opacity: 0;
    transform: translate(-50%, 1rem);
}

.oea-found-leave-to {
    opacity: 0;
}

@keyframes compassNudge {
    0%,
    100% {
        box-shadow: 0 0 0 0 rgba(255, 255, 255, 0);
    }
    50% {
        box-shadow: 0 0 0 5px rgba(255, 255, 255, 0.2);
    }
}

// --- Phone held sideways: the controls on each side, the whole height for the photo ---

@media (max-height: 520px) and (orientation: landscape) {
    .oea-photo-area {
        padding: calc(1.75rem + var(--safe-top)) 6rem calc(0.75rem + var(--safe-bottom));
    }

    .oea-top-row {
        width: fit-content;
        flex-direction: column;
        align-items: flex-start;
    }

    .oea-pill--timer {
        margin-left: 0;
    }

    .oea-dock {
        left: auto;
        right: max(0.75rem, env(safe-area-inset-right, 0px));
        bottom: 50%;
        transform: translateY(50%);
        width: 4.5rem;
        height: min(100% - 3.5rem, 19rem);
        padding: 0.75rem 0;
        flex-direction: column;
    }

    .oea-dock-tool {
        width: 4rem;
    }

    .oea-found {
        bottom: calc(0.75rem + var(--safe-bottom));
    }

    .oea-yes {
        left: max(1.5rem, env(safe-area-inset-left, 0px));
        top: auto;
        bottom: 2.5rem;
        font-size: 2rem;
        transform: rotate(-7deg);
    }
}
</style>
