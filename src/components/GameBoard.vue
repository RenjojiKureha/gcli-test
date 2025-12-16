<script setup>
defineProps({
  grid: Array,
  selectedIndex: Number,
  dragState: Object,
  rows: Number,
  cols: Number
})

const emit = defineEmits(['pointerDown', 'pointerMove', 'pointerUp'])

// Helper to keep template clean
const getKey = (item, index) => item ? item.key : ('empty-' + index)

const onPointerDown = (index, event) => emit('pointerDown', index, event)
const onPointerMove = (event) => emit('pointerMove', event)
const onPointerUp = (event) => emit('pointerUp', event)

const beforeLeave = (el) => {
  const { marginLeft, marginTop, width, height } = window.getComputedStyle(el)
  el.style.left = el.offsetLeft - parseFloat(marginLeft) + 'px'
  el.style.top = el.offsetTop - parseFloat(marginTop) + 'px'
  el.style.width = width
  el.style.height = height
}
</script>

<template>
  <TransitionGroup 
    name="list" 
    tag="div" 
    class="grid-board" 
    :style="{ '--rows': rows, '--cols': cols }"
    @before-leave="beforeLeave"
  >
      <div
        v-for="(item, index) in grid"
        :key="getKey(item, index)"
        class="grid-cell"
        :data-index="index"
        :class="{ 
          selected: selectedIndex === index,
          dragging: dragState.active && dragState.index === index,
          'special-cross': item && item.special === 'cross',
          'special-color': item && item.special === 'color',
          'empty-cell': !item
        }"
        :style="dragState.active && dragState.index === index 
          ? { transform: `translate(${dragState.dx}px, ${dragState.dy}px)`, zIndex: 100 } 
          : {}"
        @pointerdown="item ? onPointerDown(index, $event) : null"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      >
        <template v-if="item">
          <div class="icon">{{ item.type }}</div>
          <div v-if="item.special === 'cross'" class="overlay-cross">💣</div>
        </template>
      </div>
  </TransitionGroup>
</template>

<style scoped>
.grid-board {
  display: grid;
  grid-template-columns: repeat(var(--cols), 1fr);
  grid-template-rows: repeat(var(--rows), 1fr);
  gap: 4px;
  background: rgba(255, 255, 255, 0.1);
  backdrop-filter: blur(10px);
  padding: 10px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.2);
  width: min(90vw, 600px);
  aspect-ratio: 1;
  box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.37);
  position: relative;
  touch-action: none;
}

.grid-cell {
  background: rgba(255, 255, 255, 0.15);
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  user-select: none;
  font-size: clamp(1rem, 2.5vw, 2rem);
  z-index: 1;
  will-change: transform;
  position: relative;
}

.special-cross {
  background: rgba(255, 100, 100, 0.4);
  box-shadow: 0 0 10px red;
  animation: pulse-border 1.5s infinite;
}
.special-color {
  background: radial-gradient(circle, rgba(255,0,0,0.5) 0%, rgba(0,255,0,0.5) 50%, rgba(0,0,255,0.5) 100%);
  box-shadow: 0 0 15px white;
  animation: spin-bg 3s linear infinite;
}

.overlay-cross {
  position: absolute;
  font-size: 0.8em;
  bottom: 2px;
  right: 2px;
}

.grid-cell.dragging {
  transition: none !important;
  box-shadow: 0 0 15px rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.4);
}

.grid-cell:hover { background: rgba(255, 255, 255, 0.3); }

.grid-cell.selected {
  background: rgba(255, 215, 0, 0.4);
  box-shadow: 0 0 10px gold;
  transform: scale(1.1);
  z-index: 10;
}

.icon { filter: drop-shadow(0 2px 2px rgba(0,0,0,0.3)); }

.list-move, .list-enter-active, .list-leave-active { transition: all 0.5s ease; }
.list-enter-from, .list-leave-to { opacity: 0; transform: scale(0.01); }
.list-leave-active { position: absolute; z-index: 0; }

@keyframes pulse-border {
  0% { box-shadow: 0 0 5px red; }
  50% { box-shadow: 0 0 15px red; }
  100% { box-shadow: 0 0 5px red; }
}

@keyframes spin-bg {
  0% { filter: hue-rotate(0deg); }
  100% { filter: hue-rotate(360deg); }
}
</style>