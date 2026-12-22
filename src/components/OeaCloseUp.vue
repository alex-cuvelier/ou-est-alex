<template>
    <span class="oea-close-up" aria-hidden="true"><img class="oea-close-up__image" :src="closeUpUrl(quest)" alt="" loading="lazy" draggable="false" /></span>
</template>

<script setup>
import { closeUpUrl } from '@/utils/utils.js';

defineProps({
    quest: {
        type: Object,
        required: true,
    },
});
</script>

<style lang="scss">
// Alex under the magnifying glass; its size comes from where it is used
.oea-close-up {
    display: block;
    width: 3rem;
    aspect-ratio: 1;
    padding: 0.1875rem;
    border-radius: 50%;
    background: var(--hot);
    box-shadow: 0 0 0 2px #fff;
}

.oea-close-up__image {
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    object-fit: cover;
}
</style>
