<template>
    <!-- The game's name, with Alex hiding behind its letters -->
    <h1 class="oea-peek-title" :style="{ '--line-width': widths.line, '--full-width': widths.full }" :aria-label="$t('home.title')">
        <span v-for="(line, lineIndex) in lines" :key="lineIndex" class="oea-peek-title__line" aria-hidden="true">
            <span v-for="letter in line" :key="letter.index" class="oea-peek-title__letter">
                <span class="oea-peek-title__glyph" :data-char="letter.char" v-text="letter.char"></span>
                <Transition name="oea-peek" :duration="{ enter: 700, leave: 320 }">
                    <button
                        v-if="isOut && spot === letter.index"
                        type="button"
                        tabindex="-1"
                        class="oea-peek-title__alex"
                        :class="{ 'is-caught': isCaught }"
                        @click="catchAlex"
                    >
                        <img class="oea-peek-title__pose" :src="poseUrl(pose)" alt="" draggable="false" />
                    </button>
                </Transition>
                <span v-if="isCaught && spot === letter.index" class="oea-peek-title__yes oea-sticker">{{ $t('quest.yes') }}</span>
            </span>
        </span>
    </h1>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { playOk } from '@/composables/useSounds.js';
import confetti from '@/composables/useConfetti';

const POSES = 6;
const OUT_DURATION = 3200; // ms in sight, time enough to be caught
const HIDDEN_DURATION = 900;
const CAUGHT_DURATION = 1100;

const { t, locale } = useI18n();

// Width of the title in em, its longest line and the whole of it: the type size fills the screen from there
const WIDTHS = { fr: { line: 3.92, full: 7.65 }, en: { line: 5.28, full: 8.88 } };
const widths = computed(() => WIDTHS[locale.value] ?? WIDTHS.fr);

const lines = computed(() => {
    let index = 0;
    return t('home.title')
        .split(/ (?=Alex)/)
        .map((line) => [...line].map((char) => ({ char: char === ' ' ? '\u00a0' : char, index: index++ })));
});

// Low letters with a neighbour on each side: wide enough together to hide his shoulders
const spots = computed(() =>
    lines.value.flatMap((line) =>
        line
            .filter(({ char }, i) => /[aeorsux]/.test(char) && /\p{L}/u.test(line[i - 1]?.char ?? '') && /\p{L}/u.test(line[i + 1]?.char ?? ''))
            .map(({ index }) => index),
    ),
);

const spot = ref(spots.value[0]);
const pose = ref(1);
const isOut = ref(false);
const isCaught = ref(false);
let timer = null;

const poseUrl = (number) => `/images/poses/alex-${number}.webp`;

function show() {
    isOut.value = true;
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        timer = setTimeout(hide, OUT_DURATION);
    }
}

function hide() {
    isOut.value = false;
    isCaught.value = false;
    timer = setTimeout(() => {
        const others = spots.value.filter((index) => index !== spot.value);
        spot.value = others[Math.floor(Math.random() * others.length)] ?? spot.value;
        pose.value = (pose.value % POSES) + 1;
        show();
    }, HIDDEN_DURATION);
    // Already loaded when he comes out again
    new Image().src = poseUrl((pose.value % POSES) + 1);
}

function catchAlex(event) {
    if (isCaught.value) {
        return;
    }
    const { left, top, width, height } = event.currentTarget.getBoundingClientRect();
    clearTimeout(timer);
    isCaught.value = true;
    playOk();
    confetti.burst(left + width / 2, top + height / 2);
    timer = setTimeout(hide, CAUGHT_DURATION);
}

onMounted(() => {
    timer = setTimeout(show, 500);
});

onUnmounted(() => {
    clearTimeout(timer);
    confetti.clear();
});
</script>

<style lang="scss">
.oea-peek-title {
    --size: min(calc(100cqw / var(--line-width)), 9rem);

    position: relative;
    isolation: isolate;
    padding-top: 0.46em;
    color: #fff;
    font-size: var(--size);
    font-weight: 900;
    line-height: 0.94;
    letter-spacing: -0.05em;
    white-space: nowrap;
    // Alex is behind the letters: clicks go through them
    pointer-events: none;
    user-select: none;

    @media (min-width: 720px) {
        --size: min(calc(100cqw / var(--full-width)), 24svh);

        padding-top: 0.54em;
        line-height: 0.85;
    }
}

.oea-peek-title__line {
    display: block;

    @media (min-width: 720px) {
        display: inline-block;

        & + & {
            margin-left: 0.24em;
        }
    }
}

.oea-peek-title__letter {
    position: relative;
}

.oea-peek-title__glyph {
    position: relative;
    display: inline-block;

    // The letters' shadow, under all of them but over Alex: they stay readable whatever he wears
    &::before {
        content: attr(data-char);
        position: absolute;
        left: 0;
        top: 0;
        z-index: -1;
        color: transparent;
        text-shadow:
            0 0 0.05em rgba(5, 16, 19, 0.65),
            0 0.02em 0.16em rgba(5, 16, 19, 0.6);
    }
}

// A window whose sill is behind the letters: he rises from there
.oea-peek-title__alex {
    position: absolute;
    left: 50%;
    bottom: 0.63em;
    z-index: -2;
    height: 0.92em;
    padding: 0;
    border: 0;
    clip-path: inset(-1em -1em 0); // Cut at the sill only: he grows a little when caught
    background: none;
    transform: translateX(-50%);
    cursor: pointer;
    pointer-events: auto;

    // Under another line: lower, his eyes in the gap between the two
    @media (max-width: 719px) {
        .oea-peek-title__line + .oea-peek-title__line & {
            bottom: 0.56em;
            height: 0.72em;

            .oea-peek-title__pose {
                height: 0.98em;
            }
        }
    }
}

.oea-peek-title__pose {
    display: block;
    height: 100%;
    max-width: none;
    transform-origin: 50% 100%;
    transition: transform 160ms var(--ease-out);

    .is-caught & {
        transform: scale(1.06);
    }
}

.oea-peek-title__yes {
    position: absolute;
    left: 50%;
    bottom: 0.7em;
    z-index: 2;
    font-size: 0.3em;
    transform: translateX(-50%) rotate(-7deg);
    animation: stickerIn 380ms var(--ease-spring) both;
}

.oea-peek-enter-active .oea-peek-title__pose {
    transition: transform 700ms var(--ease-spring);
}

.oea-peek-leave-active .oea-peek-title__pose {
    transition: transform 320ms var(--ease-in-out);
}

.oea-peek-enter-from .oea-peek-title__pose,
.oea-peek-leave-to .oea-peek-title__pose {
    transform: translateY(101%);
}

@keyframes stickerIn {
    from {
        opacity: 0;
        scale: 0.6;
    }
}
</style>
