<template>
    <div class="oea-level-chooser">
        <header class="oea-landscape">
            <div class="oea-level-chooser__banner"><OeaPeekTitle /></div>
        </header>

        <div class="oea-level-chooser__inner">
            <div class="oea-level-chooser__score">
                <div v-if="portraits.length" class="oea-level-chooser__portraits">
                    <OeaCloseUp v-for="quest in portraits" :key="quest.id" :quest="quest" />
                </div>
                <p class="oea-level-chooser__count">
                    <b>{{ foundLabel }}</b>
                    <span v-if="progress.playTime">{{ $t('home.playTime', { time: formatDuration(progress.playTime) }) }}</span>
                </p>
                <button type="button" class="oea-level-chooser__help" @click="instructionsVisible = true">{{ $t('home.howTo') }}</button>
            </div>

            <div class="oea-level-chooser__board" :class="{ 'oea-level-chooser__board--levels-only': !resume }">
                <button v-if="resume" type="button" class="oea-level-chooser__resume" @click="resumeGame">
                    <img class="oea-level-chooser__photo" :src="resume.photo" :style="{ backgroundImage: `url(${resume.thumb})` }" alt="" />
                    <span class="oea-level-chooser__lens" aria-hidden="true"><img :src="resume.photo" alt="" /></span>
                    <span class="oea-level-chooser__resume-text">
                        <span>{{ $t('home.resume') }}</span>
                        <b>{{ resume.name }}</b>
                        <span>{{ $t('home.photo', { index: resume.index + 1, count: resume.count }) }}</span>
                    </span>
                    <span ref="resumeGo" class="oea-level-chooser__go" aria-hidden="true">
                        <svg viewBox="0 0 24 24"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                    </span>
                </button>

                <section class="oea-level-chooser__levels">
                    <h2 class="oea-visually-hidden">{{ $t('home.levels') }}</h2>
                    <ul>
                        <li v-for="level in levels" :key="level.id">
                            <button type="button" class="oea-level-chooser__level" @click="openLevel(level.id, $event.currentTarget.firstElementChild)">
                                <span class="oea-level-chooser__disc">
                                    <img class="oea-level-chooser__disc-photo" :src="level.thumb" alt="" />
                                    <svg class="oea-level-chooser__ring" viewBox="0 0 100 100" aria-hidden="true">
                                        <circle cx="50" cy="50" r="47" />
                                        <circle v-if="level.percent" cx="50" cy="50" r="47" pathLength="100" :stroke-dasharray="`${level.percent} 100`" />
                                    </svg>
                                    <!-- Every photo found: Alex comes out of the hole -->
                                    <span v-if="level.done" class="oea-level-chooser__winner"><img :src="level.pose" alt="" /></span>
                                </span>
                                <b class="oea-level-chooser__name">{{ level.name }}</b>
                                <span class="oea-digits">{{ level.found }}/{{ level.total }}</span>
                            </button>
                        </li>
                    </ul>
                </section>
            </div>

            <!-- Records and play time go too: asked twice so a stray tap never wipes them -->
            <footer v-if="allFound" class="oea-level-chooser__reset">
                <template v-if="confirmingReset">
                    <p>{{ $t('home.resetConfirm') }}</p>
                    <button type="button" class="oea-button oea-button--ghost" @click="confirmingReset = false">{{ $t('home.resetCancel') }}</button>
                    <button type="button" class="oea-button" @click="resetGame">{{ $t('home.resetYes') }}</button>
                </template>
                <button v-else type="button" class="oea-button oea-button--ghost" @click="confirmingReset = true">{{ $t('home.reset') }}</button>
            </footer>
        </div>
    </div>
</template>

<script setup>
import { computed, ref } from 'vue';
import { storeToRefs } from 'pinia';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import OeaCloseUp from '@/components/OeaCloseUp.vue';
import OeaPeekTitle from '@/components/OeaPeekTitle.vue';
import { circleOf, openIris } from '@/composables/useIris.js';
import { useQuestsStore } from '@/stores/questsStore.js';
import { useUiStore } from '@/stores/uiStore.js';
import { formatDuration, thumbUrl } from '@/utils/utils.js';

const MAX_PORTRAITS = 4;
const isWide = window.matchMedia('(min-width: 720px)').matches;
const WINNER_POSES = [1, 3, 4, 2, 6]; // One pose per completed level

const { t } = useI18n();
const router = useRouter();
const questsStore = useQuestsStore();
const { difficultyLevels, progress, currentQuestIndex } = storeToRefs(questsStore);
const { instructionsVisible } = storeToRefs(useUiStore());

// Each disc shows its level's run, the one a tap resumes
const levels = computed(() =>
    [...difficultyLevels.value, 'all'].map((id, index) => {
        const photos = questsStore.getLevelPhotos(id);
        const { found, total } = questsStore.runProgress(id);
        return {
            id,
            name: t('difficulty.' + id),
            // "All" would repeat the first level's photo: take the most recent one instead
            thumb: thumbUrl(id === 'all' ? photos.at(-1) : photos[0]),
            found,
            total,
            percent: total ? (found / total) * 100 : 0,
            done: total > 0 && found === total,
            pose: `/images/poses/alex-${WINNER_POSES[index % WINNER_POSES.length]}.webp`,
        };
    }),
);

const foundLabel = computed(() => {
    const total = questsStore.getTotalCount('all');
    const found = questsStore.getCompletedCount('all');
    return found || progress.value.playTime ? t('home.found', { found, total }) : t('home.fresh', { total });
});

const portraits = computed(() =>
    questsStore
        .getLevelPhotos('all')
        .filter((quest) => questsStore.isEverFound(quest.id))
        .slice(-MAX_PORTRAITS),
);

// The last level played, on the photo it will open: the next one still to search
const resume = computed(() => {
    const last = progress.value.last;
    if (!last) {
        return null;
    }
    const index = questsStore.resumeIndex(last.level);
    const quest = questsStore.getLevelPhotos(last.level)[index];
    if (!quest) {
        return null;
    }
    const thumb = thumbUrl(quest);
    return {
        level: last.level,
        thumb,
        // The full photo where its thumbnail would look blurred: it is the next one to load anyway
        photo: isWide ? quest.url : thumb,
        name: t('difficulty.' + last.level),
        index,
        count: questsStore.getTotalCount(last.level),
    };
});

// Resumes the level's run (its recap if it is complete, its first photo if never played), opening from the circle tapped
function openLevel(level, circle) {
    openIris(circleOf(circle), () => {
        questsStore.openLevel(level);
        return router.push({ name: 'quest', params: { difficultyLevel: level, imageIndex: currentQuestIndex.value + 1 } });
    });
}

const resumeGo = ref(null);

function resumeGame() {
    openLevel(resume.value.level, resumeGo.value);
}

const allFound = computed(() => {
    const total = questsStore.getTotalCount('all');
    return total > 0 && questsStore.getCompletedCount('all') === total;
});

const confirmingReset = ref(false);

function resetGame() {
    questsStore.resetProgress();
    confirmingReset.value = false;
}
</script>

<style lang="scss">
.oea-level-chooser {
    flex: 1;
    overflow: hidden auto;
    background: var(--paper);
    color: var(--ink);
}

.oea-level-chooser__banner,
.oea-level-chooser__inner {
    max-width: 84rem;
    margin: 0 auto;
    padding-inline: max(1.125rem, env(safe-area-inset-left, 0px)) max(1.125rem, env(safe-area-inset-right, 0px));

    @media (min-width: 720px) {
        padding-inline: 2.5rem;
    }
}

.oea-level-chooser__banner {
    // The title takes its size from this width
    container-type: inline-size;
    padding-top: calc(0.5rem + var(--safe-top));
    padding-bottom: 1.375rem;

    @media (min-width: 720px) {
        padding-bottom: 2rem;
    }
}

.oea-level-chooser__inner {
    padding-top: 1.25rem;
    padding-bottom: calc(2rem + var(--safe-bottom));
    display: grid;
    gap: 1.375rem;

    @media (min-width: 720px) {
        padding-top: 1.5rem;
        padding-bottom: calc(2.5rem + var(--safe-bottom));
        gap: 1.5rem;
    }
}

.oea-level-chooser__score {
    display: flex;
    align-items: center;
    gap: 0.75rem;
}

.oea-level-chooser__portraits {
    display: flex;

    .oea-close-up {
        width: 2.625rem;
        box-shadow: 0 0 0 3px var(--paper);

        & + .oea-close-up {
            margin-left: -0.875rem;
        }

        // Three faces on a phone, two on a small one: the count and the help link share the line
        &:nth-child(4) {
            display: none;
        }

        @media (max-width: 389px) {
            &:nth-child(3) {
                display: none;
            }
        }
    }

    @media (min-width: 720px) {
        .oea-close-up:nth-child(n) {
            display: block;
            width: 3.5rem;
        }
    }
}

.oea-level-chooser__count {
    min-width: 0;
    display: grid;
    font-size: 0.875rem;
    line-height: 1.3;
    color: var(--mid);

    b {
        font-size: 0.9375rem;
        font-weight: 650;
        color: var(--ink);
    }

    @media (min-width: 720px) {
        font-size: 1rem;

        b {
            font-size: 1.1875rem;
        }
    }
}

// Padded to a finger's height without moving the line
.oea-level-chooser__help {
    flex: 0 0 auto;
    margin: -0.75rem 0 -0.75rem auto;
    padding: 0.75rem 0;
    border: 0;
    background: none;
    font-size: 0.875rem;
    font-weight: 650;
    text-decoration: underline;
    text-decoration-thickness: 2px;
    text-underline-offset: 5px;
    cursor: pointer;

    @media (min-width: 720px) {
        font-size: 1.0625rem;
    }
}

.oea-level-chooser__board {
    display: grid;
    gap: 1.5rem;

    @media (min-width: 960px) {
        grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
        gap: 2.5rem;

        &--levels-only {
            grid-template-columns: minmax(0, 1fr);
        }
    }
}

// --- Resume: the photo to search, a magnifying glass wandering over it ---

.oea-level-chooser__resume {
    --lens: 5.5rem;
    --lens-zoom: 1.9;
    --lens-step: 0.7cqh; // Unit of its height: kept above the text on a phone

    position: relative;
    container-type: size;
    display: block;
    width: 100%;
    height: 11.5rem;
    padding: 0;
    border: 0;
    border-radius: var(--radius-card);
    overflow: hidden;
    isolation: isolate;
    background: var(--stage);
    color: #fff;
    text-align: left;
    cursor: pointer;
    transition: transform 200ms var(--ease-out);

    &:active {
        transform: scale(0.985);
    }

    // Under the text only: the photo keeps its light
    &::before {
        content: '';
        position: absolute;
        inset: 0;
        z-index: 1;
        background: linear-gradient(to top, rgba(16, 17, 20, 0.8), rgba(16, 17, 20, 0) 62%);
    }

    @media (min-width: 720px) {
        --lens: 10rem;
        --lens-step: 1cqh;

        height: 20rem;
    }

    @media (min-width: 960px) {
        height: 100%;
        min-height: 20rem;
    }
}

.oea-level-chooser__photo {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
    background-size: cover;
    background-position: center;
}

// The lens moves over the photo while its own copy, enlarged, moves the other way: both stay on the same spot
.oea-level-chooser__lens {
    position: absolute;
    left: 0;
    top: 0;
    z-index: 2;
    width: var(--lens);
    height: var(--lens);
    border-radius: 50%;
    overflow: hidden;
    box-shadow:
        0 0 0 5px #fff,
        0 14px 34px rgba(16, 17, 20, 0.45);
    animation: lensMove 17s ease-in-out infinite alternate;

    img {
        display: block;
        width: 100cqw;
        height: 100cqh;
        max-width: none;
        object-fit: cover;
        transform-origin: 0 0;
        animation: lensView 17s ease-in-out infinite alternate;
    }
}

@mixin lens-at($x, $y) {
    transform: translate(calc(#{$x} * 1cqw - var(--lens) / 2), calc(#{$y} * var(--lens-step) - var(--lens) / 2));
}

@mixin lens-view($x, $y) {
    transform: translate(calc(var(--lens) / 2 - var(--lens-zoom) * #{$x} * 1cqw), calc(var(--lens) / 2 - var(--lens-zoom) * #{$y} * var(--lens-step)))
        scale(var(--lens-zoom));
}

@keyframes lensMove {
    0% {
        @include lens-at(72, 36);
    }
    22% {
        @include lens-at(46, 30);
    }
    45% {
        @include lens-at(24, 42);
    }
    70% {
        @include lens-at(58, 48);
    }
    100% {
        @include lens-at(82, 32);
    }
}

@keyframes lensView {
    0% {
        @include lens-view(72, 36);
    }
    22% {
        @include lens-view(46, 30);
    }
    45% {
        @include lens-view(24, 42);
    }
    70% {
        @include lens-view(58, 48);
    }
    100% {
        @include lens-view(82, 32);
    }
}

.oea-level-chooser__resume-text {
    position: absolute;
    left: 1.25rem;
    bottom: 1.125rem;
    z-index: 3;
    display: grid;
    gap: 0.125rem;
    font-size: 0.9375rem;
    font-weight: 500;
    line-height: 1.3;

    b {
        font-family: var(--font-display);
        font-size: 1.625rem;
        font-weight: 800;
        letter-spacing: -0.035em;
        line-height: 1.1;
    }

    @media (min-width: 720px) {
        left: 2rem;
        bottom: 1.75rem;
        gap: 0.25rem;
        font-size: 1.0625rem;

        b {
            font-size: 2.75rem;
        }
    }
}

.oea-level-chooser__go {
    position: absolute;
    right: 1.125rem;
    bottom: 1.125rem;
    z-index: 3;
    width: 3.5rem;
    height: 3.5rem;
    display: grid;
    place-items: center;
    border-radius: 50%;
    background: #fff;
    color: #101114;
    transition: transform 200ms var(--ease-out);

    svg {
        width: 1.5rem;
        height: 1.5rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.6;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    @media (min-width: 720px) {
        right: 1.75rem;
        bottom: 1.75rem;
        width: 4.75rem;
        height: 4.75rem;

        svg {
            width: 2rem;
            height: 2rem;
        }
    }
}

// --- Levels: portholes ringed by their progress, all visible at once ---

.oea-level-chooser__levels ul {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 1.25rem 0.875rem;

    @media (min-width: 720px) {
        gap: 1.5rem;
    }

    .oea-level-chooser__board--levels-only & {
        @media (min-width: 960px) {
            grid-template-columns: repeat(6, minmax(0, 1fr));
        }
    }
}

.oea-level-chooser__level {
    width: 100%;
    display: grid;
    justify-items: center;
    padding: 0;
    border: 0;
    border-radius: 1rem;
    background: none;
    font-size: 0.875rem;
    line-height: 1.3;
    color: var(--mid);
    cursor: pointer;

    @media (min-width: 720px) {
        font-size: 1rem;
    }
}

.oea-level-chooser__disc {
    position: relative;
    width: 100%;
    max-width: min(12rem, 21svh);
    aspect-ratio: 1;
    margin-bottom: 0.5rem;
    transition: transform 240ms var(--ease-spring);

    .oea-level-chooser__level:active & {
        transform: scale(0.95);
        transition: transform 120ms var(--ease-out);
    }
}

.oea-level-chooser__disc-photo {
    position: absolute;
    inset: 8%;
    width: 84%;
    height: 84%;
    border-radius: 50%;
    object-fit: cover;
}

.oea-level-chooser__ring {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    transform: rotate(-90deg);

    circle {
        fill: none;
        stroke: var(--track);
        stroke-width: 5.5;

        & + circle {
            stroke: var(--hot);
        }
    }
}

// As wide as the hole and rounded like its bottom, but open at the top: he sticks out of it
.oea-level-chooser__winner {
    position: absolute;
    left: 8%;
    right: 8%;
    bottom: 8%;
    height: 98%;
    border-radius: 0 0 50% 50% / 0 0 43% 43%;
    overflow: hidden;

    img {
        position: absolute;
        left: 50%;
        bottom: 0;
        height: 100%;
        max-width: none;
        transform: translateX(-50%);
        transition: transform 300ms var(--ease-spring);
    }
}

.oea-level-chooser__name {
    font-family: var(--font-display);
    font-size: 0.8125rem;
    font-weight: 750;
    letter-spacing: -0.03em;
    line-height: 1.2;
    text-align: center;
    color: var(--ink);

    @media (min-width: 720px) {
        font-size: 1.0625rem;
    }
}

@media (hover: hover) and (pointer: fine) {
    .oea-level-chooser__resume:hover .oea-level-chooser__go {
        transform: scale(1.08);
    }

    .oea-level-chooser__level:hover .oea-level-chooser__disc:not(:active) {
        transform: scale(1.04);
    }

    .oea-level-chooser__level:hover .oea-level-chooser__winner img {
        transform: translateX(-50%) rotate(-5deg);
    }
}

.oea-level-chooser__reset {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 0.75rem;

    p {
        flex-basis: 100%;
        text-align: center;
        color: var(--mid);
    }
}
</style>
