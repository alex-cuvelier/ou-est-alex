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
                </div>
                <!-- Alex behind the stats: delighted once they are all found, waiting for the rest until then -->
                <img class="oea-end-stats__alex" :src="`/images/poses/alex-${isRunComplete ? 3 : 5}.webp`" alt="" />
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

            <!-- A score to share only once the level is complete -->
            <div v-if="isRunComplete" class="oea-end-stats__share">
                <p ref="shareBlock">{{ shareText }}</p>
                <button type="button" class="oea-button oea-button--small" @click="copyShareText">{{ copied ? $t('end.copied') : $t('end.copy') }}</button>
            </div>

            <!-- Back on the left, forward on the right: the main action comes last (full width at the bottom on phones) -->
            <div class="oea-end-stats__actions">
                <RouterLink class="oea-button oea-button--ghost" :to="{ name: 'levelChooser' }">{{ $t('end.home') }}</RouterLink>
                <button type="button" class="oea-button oea-button--ghost" @click="questsStore.restartLevel">
                    {{ isRunComplete ? $t('end.restart') : $t('end.startOver') }}
                </button>
                <button v-if="!isRunComplete" type="button" class="oea-button" @click="openIris(circleOf($event.currentTarget), continueRun)">
                    {{ $t('end.continue', runSummary.count - runSummary.found) }}
                </button>
                <button v-else-if="hasNextLevel" type="button" class="oea-button" @click="openIris(circleOf($event.currentTarget), goToNextDifficultyLevel)">
                    {{ $t('end.next') }}
                </button>
            </div>
        </div>
    </section>
</template>

<script setup>
import { computed, ref, onMounted, onUnmounted } from 'vue';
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

const shareText = computed(() =>
    [
        t('end.shareTitle', { level: levelName.value }),
        `${runSummary.value.found}/${runSummary.value.count} · ${formatClock(runSummary.value.time)} · ${t('quest.clues', runSummary.value.clueCount)}`,
        'ouestalex.fr',
    ].join('\n'),
);

const copied = ref(false);
const shareBlock = ref(null);

async function copyShareText() {
    try {
        await navigator.clipboard.writeText(shareText.value);
        copied.value = true;
        setTimeout(() => {
            copied.value = false;
        }, 2000);
    } catch {
        // Clipboard refused: select the text so it can be copied by hand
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

    @media (min-width: 720px) {
        --title-height: 15rem;
    }
}

.oea-end-stats__landscape {
    position: absolute;
    inset: 0 0 auto;
    // Down to the middle of the stats card
    height: calc(1.5rem + var(--safe-top) + var(--title-height) + 3rem);
}

.oea-end-stats__inner {
    position: relative;
    max-width: 58rem;
    margin: 0 auto;
    padding: calc(1.5rem + var(--safe-top)) max(1.125rem, env(safe-area-inset-right, 0px)) calc(2rem + var(--safe-bottom))
        max(1.125rem, env(safe-area-inset-left, 0px));
    display: grid;
    gap: 1.75rem;
}

.oea-end-stats__head {
    position: relative;
    isolation: isolate;
}

.oea-end-stats__title {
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
    font-size: clamp(2.25rem, 11vw, 7rem);
    font-weight: 900;
    line-height: 0.95;
}

// Behind the stats card, which hides where the picture is cut
.oea-end-stats__alex {
    position: absolute;
    right: 1.25rem;
    bottom: 5rem;
    z-index: -1;
    height: 8.5rem;
    animation: alexRises 700ms var(--ease-spring) both;

    @media (min-width: 720px) {
        right: 1.5rem;
        bottom: 6.5rem;
        height: 17rem;
    }
}

@keyframes alexRises {
    from {
        transform: translateY(60%);
    }
}

// Time, clues and misses: the numbers the player looks for first
.oea-end-stats__stats {
    margin: 0;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    border-radius: var(--radius-card);
    background: var(--surface-1);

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

    @media (min-width: 720px) {
        div {
            padding: 1.5rem 2rem;
        }

        dt {
            font-size: 1rem;
        }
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

.oea-end-stats__share {
    display: flex;
    align-items: center;
    gap: 1rem;
    padding: 1rem 1rem 1rem 1.375rem;
    border-radius: var(--radius-card);
    background: var(--surface-1);

    p {
        flex: 1;
        min-width: 0;
        font-size: 0.9375rem;
        line-height: 1.45;
        white-space: pre-line;
    }
}

.oea-end-stats__actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.625rem;

    .oea-button {
        flex: 1 1 9rem;
    }
}
</style>
