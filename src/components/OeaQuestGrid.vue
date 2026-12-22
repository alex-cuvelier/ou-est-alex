<template>
    <Drawer v-model:visible="isVisible" position="bottom" :header="$t('grid.title')" class="oea-quest-grid" style="height: auto">
        <ol class="oea-quest-grid__list">
            <li v-for="tile in tiles" :key="tile.quest.id">
                <button
                    v-tooltip.top="tooltip($t('grid.tile', { index: tile.index + 1, status: $t('grid.' + tile.status) }))"
                    type="button"
                    class="oea-quest-grid__tile"
                    :class="['is-' + tile.status, { 'is-current': tile.index === currentQuestIndex }]"
                    :aria-current="tile.index === currentQuestIndex ? 'true' : undefined"
                    :aria-label="$t('grid.tile', { index: tile.index + 1, status: $t('grid.' + tile.status) })"
                    @click="goToQuest(tile.index)"
                >
                    <img class="oea-quest-grid__photo" :src="thumbUrl(tile.quest)" alt="" loading="lazy" />
                    <span class="oea-quest-grid__number oea-digits">{{ tile.index + 1 }}</span>
                    <OeaCloseUp v-if="tile.status === 'found'" :quest="tile.quest" />
                </button>
            </li>
        </ol>
    </Drawer>
</template>

<script setup>
import { computed } from 'vue';
import { storeToRefs } from 'pinia';
import OeaCloseUp from '@/components/OeaCloseUp.vue';
import { useQuestsStore } from '@/stores/questsStore.js';
import { thumbUrl } from '@/utils/utils.js';
import { tooltip } from '@/utils/tooltip.js';

const props = defineProps({
    visible: {
        type: Boolean,
        default: false,
    },
});

const emit = defineEmits(['update:visible']);

const questsStore = useQuestsStore();
const { levelPhotos, currentQuestIndex } = storeToRefs(questsStore);

const isVisible = computed({
    get: () => props.visible,
    set: (value) => emit('update:visible', value),
});

// The state of the current run, the one the game follows to pick the next photo
const tiles = computed(() => levelPhotos.value.map((quest, index) => ({ quest, index, status: questsStore.questStatus(quest.id) })));

function goToQuest(index) {
    isVisible.value = false;
    questsStore.setCurrentQuestIndex(index);
}
</script>

<style lang="scss">
.oea-quest-grid.p-drawer {
    max-height: 82svh;
    border: 0;
    border-radius: 2rem 2rem 0 0;
    background: var(--sheet);
    color: var(--ink);
    box-shadow: 0 -20px 60px -20px rgba(8, 8, 10, 0.6);

    .p-drawer-header {
        width: 100%;
        max-width: 62rem;
        margin: 0 auto;
        padding: 1.5rem 1.125rem 0.75rem;
    }

    .p-drawer-title {
        font-family: var(--font-display);
        font-size: 1.375rem;
        font-weight: 800;
        letter-spacing: -0.035em;
    }

    .p-drawer-content {
        padding: 0 1.125rem calc(1.5rem + var(--safe-bottom));
    }
}

.oea-quest-grid__list {
    max-width: 59.75rem;
    margin: 0 auto;
    // Room for the current tile outline: the drawer content scrolls and would clip it
    padding: 0.375rem 0.25rem 0.25rem;
    list-style: none;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(5.5rem, 1fr));
    gap: 0.625rem;

    @media (min-width: 720px) {
        grid-template-columns: repeat(auto-fill, minmax(8.5rem, 1fr));
        gap: 0.875rem;
    }
}

.oea-quest-grid__tile {
    position: relative;
    display: block;
    width: 100%;
    aspect-ratio: 1;
    padding: 0;
    border: 0;
    border-radius: var(--radius-photo);
    background: var(--hair);
    cursor: pointer;
    transition: transform 150ms var(--ease-out);

    &:active {
        transform: scale(0.96);
    }

    &.is-missed .oea-quest-grid__photo {
        filter: grayscale(1) brightness(0.8);
    }

    &.is-current {
        outline: 3.5px solid var(--ink);
        outline-offset: 2px;
    }

    // His face in the corner: this one is done
    .oea-close-up {
        position: absolute;
        right: 0.3125rem;
        bottom: 0.3125rem;
        width: 52%;
        max-width: 4rem;
    }
}

.oea-quest-grid__photo {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: inherit;
    object-fit: cover;
}

.oea-quest-grid__number {
    position: absolute;
    left: 0.375rem;
    top: 0.375rem;
    min-width: 1.5rem;
    padding: 0.125rem 0.375rem;
    border-radius: var(--radius-pill);
    background: rgba(16, 17, 20, 0.72);
    color: #fff;
    font-size: 0.75rem;
    font-weight: 700;
    line-height: 1.25rem;
    text-align: center;
}

@media (hover: hover) and (pointer: fine) {
    .oea-quest-grid__tile:hover {
        transform: scale(1.03);
    }
}
</style>
