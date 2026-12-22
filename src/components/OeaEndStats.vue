<template>
    <section class="oea-end-stats">
        <div class="oea-end-stats__landscape oea-landscape" aria-hidden="true"></div>
        <div class="oea-end-stats__inner">
            <header class="oea-end-stats__head">
                <div class="oea-end-stats__title">
                    <p>{{ $t(isRunComplete ? 'end.done' : 'end.inProgress', { level: levelName }) }}</p>
                    <h1>
                        <span class="oea-end-stats__score">{{ runSummary.found }}/{{ runSummary.count }}</span> {{ $t('end.found') }}
                    </h1>
                    <!-- Alex behind the ticket: delighted once they are all found, waiting for the rest until then -->
                    <img class="oea-end-stats__alex" :src="`/images/poses/alex-${isRunComplete ? 3 : 5}.webp`" alt="" />
                </div>
                <div class="oea-end-stats__ticket" :class="{ 'oea-end-stats__ticket--with-stub': isRunComplete }">
                    <dl class="oea-end-stats__stats">
                        <div>
                            <dt>{{ $t('end.statTime') }}</dt>
                            <dd>{{ formatClock(runSummary.time) }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t('end.statClues') }}</dt>
                            <dd>{{ runSummary.clueCount }}</dd>
                        </div>
                        <div>
                            <dt>{{ $t('end.statNos') }}</dt>
                            <dd>{{ runSummary.noCount }}</dd>
                        </div>
                    </dl>
                    <!-- A score to share only once the level is complete -->
                    <div v-if="isRunComplete" class="oea-end-stats__stub">
                        <p ref="shareBlock">
                            <template v-if="copyRefused">{{ shareText }}</template>
                            <template v-else>
                                <b>{{ $t('home.title') }}</b>
                                {{ levelName }} · {{ SITE }}
                            </template>
                        </p>
                        <button type="button" class="oea-button oea-button--small" @click="copyShareText">
                            <svg viewBox="0 0 24 24" aria-hidden="true">
                                <rect x="9" y="9" width="11" height="11" rx="2.5" />
                                <path d="M5.5 15A1.5 1.5 0 0 1 4 13.5V6a2 2 0 0 1 2-2h7.5A1.5 1.5 0 0 1 15 5.5" />
                            </svg>
                            {{ copied ? $t('end.copied') : $t('end.copy') }}
                        </button>
                    </div>
                </div>
            </header>

            <ol class="oea-end-stats__mosaic">
                <li v-for="tile in tiles" :key="tile.quest.id">
                    <button
                        v-tooltip.top="tooltip(tile.ariaLabel)"
                        type="button"
                        class="oea-end-stats__tile"
                        :class="'is-' + tile.status"
                        :aria-label="tile.ariaLabel"
                        @click="questsStore.setCurrentQuestIndex(tile.index)"
                    >
                        <span class="oea-end-stats__photo" :style="tile.style">
                            <OeaCloseUp v-if="tile.status === 'found'" :quest="tile.quest" />
                        </span>
                        <span class="oea-digits">{{ tile.label }}</span>
                    </button>
                </li>
            </ol>

            <!-- The game's dock, at the same place: back on the left, forward on the right -->
            <nav class="oea-dock oea-end-stats__dock" :aria-label="$t('quest.controls')">
                <RouterLink class="oea-dock-tool" :to="{ name: 'levelChooser' }">
                    <span class="oea-dock-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z" /></svg>
                    </span>
                    {{ $t('end.home') }}
                </RouterLink>
                <button type="button" class="oea-dock-tool" @click="questsStore.restartLevel">
                    <span class="oea-dock-icon">
                        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12a8 8 0 1 0 2.6-5.9M4 4v5h5" /></svg>
                    </span>
                    {{ isRunComplete ? $t('end.restart') : $t('end.startOver') }}
                </button>
                <button v-if="forward" type="button" class="oea-end-stats__forward" @click="openIris(circleOf($event.currentTarget), forward.go)">
                    <span>
                        {{ forward.label }}
                        <small v-if="forward.detail">{{ forward.detail }}</small>
                    </span>
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
                </button>
            </nav>
        </div>
    </section>
</template>

<script setup>
import { computed, nextTick, ref, onMounted, onUnmounted } from 'vue';
import { storeToRefs } from 'pinia';
import { useI18n } from 'vue-i18n';
import OeaCloseUp from '@/components/OeaCloseUp.vue';
import { useQuestsStore } from '@/stores/questsStore.js';
import { alexPosition, formatClock, thumbUrl } from '@/utils/utils.js';
import { tooltip } from '@/utils/tooltip.js';
import confetti from '@/composables/useConfetti';
import { circleOf, openIris } from '@/composables/useIris.js';

const { t } = useI18n();

const questsStore = useQuestsStore();
const { runSummary, runStats, isRunComplete, levelPhotos, difficultyLevels, currentDifficultyLevel } = storeToRefs(questsStore);

const levelName = computed(() => t('difficulty.' + currentDifficultyLevel.value));

const tiles = computed(() =>
    levelPhotos.value.map((quest, index) => {
        const status = questsStore.questStatus(quest.id);
        const alex = alexPosition(quest);
        const label = status === 'found' ? formatClock(runStats.value[quest.id].time) : t(status === 'missed' ? 'end.missed' : 'end.todo');
        return {
            quest,
            index,
            status,
            label,
            ariaLabel: t('end.open', { index: index + 1, status: label }),
            // Background positioned on Alex: the magnifying glass lands on him whatever the crop
            style: {
                backgroundImage: `url(${thumbUrl(quest)})`,
                backgroundPosition: `${alex.x}% ${alex.y}%`,
                '--alex-x': alex.x + '%',
                '--alex-y': alex.y + '%',
            },
        };
    }),
);

const hasNextLevel = computed(() => typeof currentDifficultyLevel.value === 'number' && difficultyLevels.value.includes(currentDifficultyLevel.value + 1));

const SITE = 'ouestalex.fr';
const shareText = computed(() =>
    [
        t('end.shareTitle', { level: levelName.value }),
        `${runSummary.value.found}/${runSummary.value.count} · ${formatClock(runSummary.value.time)} · ${t('quest.clues', runSummary.value.clueCount)}`,
        SITE,
    ].join('\n'),
);

const copied = ref(false);
const copyRefused = ref(false);
const shareBlock = ref(null);

async function copyShareText() {
    try {
        await navigator.clipboard.writeText(shareText.value);
        copied.value = true;
        setTimeout(() => {
            copied.value = false;
        }, 2000);
    } catch {
        // Clipboard refused: show the whole text, selected, so it can be copied by hand
        copyRefused.value = true;
        await nextTick();
        const range = document.createRange();
        range.selectNodeContents(shareBlock.value);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
    }
}

// The first photo still to search
function continueRun() {
    questsStore.setCurrentQuestIndex(questsStore.nextToSearchIndex(0));
}

// Opens where its run is: its recap if it was already completed
function goToNextDifficultyLevel() {
    questsStore.openLevel(currentDifficultyLevel.value + 1);
}

// The way on: the rest of this level, then the next one
const forward = computed(() => {
    if (!isRunComplete.value) {
        return { label: t('end.continue'), detail: t('end.remaining', runSummary.value.count - runSummary.value.found), go: continueRun };
    }
    return hasNextLevel.value ? { label: t('end.next'), go: goToNextDifficultyLevel } : null;
});

// Everything found: heads shot from both bottom corners
onMounted(() => {
    if (isRunComplete.value) {
        confetti.celebrate();
    }
});

onUnmounted(() => {
    confetti.clear();
});
</script>

<style lang="scss">
.oea-end-stats {
    --title-height: 9.5rem;

    position: relative;

    // Not on a phone held sideways: the scores would be under the dock
    @media (min-width: 720px) and (min-height: 521px) {
        --title-height: 15rem;
    }
}

.oea-end-stats__landscape {
    position: absolute;
    inset: 0 0 auto;
    // Down to the middle of the scores
    height: calc(1.5rem + var(--safe-top) + var(--title-height) + 3rem);
}

.oea-end-stats__inner {
    position: relative;
    max-width: 58rem;
    margin: 0 auto;
    // The dock floats over the bottom
    padding: calc(1.5rem + var(--safe-top)) max(1.125rem, env(safe-area-inset-right, 0px)) calc(7rem + var(--safe-bottom))
        max(1.125rem, env(safe-area-inset-left, 0px));
    display: grid;
    gap: 1.75rem;
}

.oea-end-stats__head {
    position: relative;
    isolation: isolate;
}

.oea-end-stats__title {
    position: relative;
    min-height: var(--title-height);
    padding-right: 42%;
    padding-bottom: 1.25rem;
    display: flex;
    flex-direction: column;
    justify-content: flex-end;
    gap: 0.375rem;
    color: #fff;
    text-shadow: 0 0.02em 0.4em rgba(5, 16, 19, 0.55);

    p {
        font-size: 1rem;
        font-weight: 600;
    }

    h1 {
        font-size: clamp(1.25rem, 6vw, 2.25rem);
        text-shadow: var(--relief);
    }

    @media (min-width: 720px) {
        padding-bottom: 1.75rem;

        p {
            font-size: 1.25rem;
        }
    }
}

.oea-end-stats__score {
    display: block;
    font-size: clamp(2.25rem, min(11vw, 17svh), 7rem);
    font-weight: 900;
    line-height: 0.95;
    text-shadow: var(--relief);
}

// Behind the ticket, which hides where the picture is cut
.oea-end-stats__alex {
    position: absolute;
    right: 1.25rem;
    bottom: -0.5rem;
    z-index: -1;
    height: 8.5rem;
    animation: alexRises 700ms var(--ease-spring) both;

    @media (min-width: 720px) and (min-height: 521px) {
        right: 1.5rem;
        height: 17rem;
    }
}

@keyframes alexRises {
    from {
        transform: translateY(60%);
    }
}

// The score as a ticket, with a stub to share. The shadow follows its notches
.oea-end-stats__ticket {
    --notch: 0.6875rem;

    filter: drop-shadow(0 1px 2px rgba(12, 34, 38, 0.18)) drop-shadow(0 10px 22px rgba(12, 34, 38, 0.18));
}

// Time, clues and misses: the numbers the player looks for first
.oea-end-stats__stats {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-radius: 1.375rem;
    background: var(--ticket);

    .oea-end-stats__ticket--with-stub & {
        border-radius: 1.375rem 1.375rem 0 0;
        mask:
            radial-gradient(circle at 0 100%, transparent var(--notch), #000 calc(var(--notch) + 0.5px)) left / 51% 100% no-repeat,
            radial-gradient(circle at 100% 100%, transparent var(--notch), #000 calc(var(--notch) + 0.5px)) right / 51% 100% no-repeat;
    }

    div {
        display: grid;
        gap: 0.25rem;
        padding: 1.125rem 1rem 1.125rem 1.375rem;
    }

    dt {
        font-size: 0.875rem;
        font-weight: 500;
        color: var(--mid);
    }

    dd {
        margin: 0;
        font-family: var(--font-display);
        font-size: clamp(1.375rem, 6vw, 2.5rem);
        font-weight: 800;
        letter-spacing: -0.035em;
        line-height: 1.05;
    }

    @media (min-width: 720px) and (min-height: 521px) {
        div {
            padding: 1.5rem 2rem;
        }

        dt {
            font-size: 1rem;
        }
    }
}

.oea-end-stats__stub {
    position: relative;
    // Over the scores by a hair: no line of light between the two parts
    margin-top: -1px;
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem 1rem 1rem 1.375rem;
    border-radius: 0 0 1.375rem 1.375rem;
    background: var(--ticket);
    mask:
        radial-gradient(circle at 0 0, transparent var(--notch), #000 calc(var(--notch) + 0.5px)) left / 51% 100% no-repeat,
        radial-gradient(circle at 100% 0, transparent var(--notch), #000 calc(var(--notch) + 0.5px)) right / 51% 100% no-repeat;

    // Where it tears off
    &::before {
        content: '';
        position: absolute;
        inset: 0 1.25rem auto;
        border-top: 2px dashed currentColor;
        opacity: 0.2;
    }

    p {
        flex: 1;
        min-width: 0;
        font-size: 0.9375rem;
        line-height: 1.4;
        color: var(--mid);
        white-space: pre-line;
    }

    b {
        display: block;
        font-family: var(--font-display);
        font-weight: 800;
        letter-spacing: -0.03em;
        line-height: 1.25;
        color: var(--ink);
    }

    svg {
        width: 1.125rem;
        height: 1.125rem;
        fill: none;
        stroke: currentColor;
        stroke-width: 2.2;
        stroke-linecap: round;
        stroke-linejoin: round;
    }

    @media (min-width: 720px) and (min-height: 521px) {
        padding: 1.25rem 1.5rem 1.25rem 2rem;
    }
}

.oea-end-stats__mosaic {
    margin: 0;
    padding: 0;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(6.25rem, 1fr));
    gap: 0.875rem 0.625rem;

    @media (min-width: 720px) {
        grid-template-columns: repeat(auto-fill, minmax(9.5rem, 1fr));
        gap: 1.25rem 1rem;
    }
}

.oea-end-stats__tile {
    display: grid;
    gap: 0.375rem;
    width: 100%;
    padding: 0;
    border: 0;
    border-radius: var(--radius-photo);
    background: none;
    font-size: 0.9375rem;
    font-weight: 650;
    line-height: 1.3;
    cursor: pointer;
    transition: transform 150ms var(--ease-out);

    &:active {
        transform: scale(0.96);
    }

    &:not(.is-found) {
        font-weight: 500;
        color: var(--mid);
    }

    &.is-missed .oea-end-stats__photo {
        filter: grayscale(1) brightness(0.8);
    }

    &.is-todo .oea-end-stats__photo {
        opacity: 0.5;
    }

    // Over the very spot where he was hiding, kept inside the photo
    .oea-close-up {
        position: absolute;
        left: clamp(31%, var(--alex-x), 69%);
        top: clamp(31%, var(--alex-y), 69%);
        width: 54%;
        transform: translate(-50%, -50%);
        animation: closeUpIn 480ms var(--ease-spring) both;
    }
}

.oea-end-stats__photo {
    position: relative;
    display: block;
    aspect-ratio: 1;
    border-radius: var(--radius-photo);
    background-color: var(--hair);
    background-size: cover;
    background-repeat: no-repeat;
}

@for $i from 1 through 12 {
    .oea-end-stats__mosaic li:nth-child(#{$i}) .oea-close-up {
        animation-delay: #{180 + $i * 45}ms;
    }
}

@keyframes closeUpIn {
    from {
        opacity: 0;
        scale: 0.6;
    }
}

@media (hover: hover) and (pointer: fine) {
    .oea-end-stats__tile:hover {
        transform: scale(1.03);
    }
}

.oea-end-stats__dock {
    position: fixed;
    gap: 0.25rem;
    padding: 0 0.625rem 0 0.75rem;
    background: var(--page-dock);

    .oea-dock-tool {
        width: auto;
        min-width: 4rem;
        padding: 0 0.625rem;
        color: inherit;
        text-decoration: none;
    }

    // Nothing after this level: only the two tools
    &:not(:has(.oea-end-stats__forward)) {
        width: max-content;
    }
}

.oea-end-stats__forward {
    flex: 1;
    height: 3.25rem;
    padding: 0 0.875rem;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 0.5rem;
    border: 0;
    border-radius: var(--radius-pill);
    background: #fff;
    color: #101114;
    font-size: 0.9375rem;
    font-weight: 650;
    line-height: 1.2;
    white-space: nowrap;
    cursor: pointer;
    transition: transform 150ms var(--ease-out);

    &:active {
        transform: scale(0.97);
    }

    small {
        display: block;
        font-size: 0.8125rem;
        font-weight: 500;
        color: #5d6068;
    }

    svg {
        flex: none;
        width: 1.25rem;
        height: 1.25rem;
    }
}
</style>
