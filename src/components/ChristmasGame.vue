<script setup>
import { ref, onMounted, onUnmounted, reactive } from 'vue'

// Game Constants
const ROWS = 12
const COLS = 12
const GRID_SIZE = ROWS * COLS
const ICONS = ['🎄', '🎅', '🎁', '🔔', '❄️', '🦌', '🍪']
const MATCH_MIN = 3
const TIME_LIMIT = 120

// State
const grid = ref([])
const score = ref(0)
const timeLeft = ref(TIME_LIMIT)
const isGameOver = ref(false)
const isPaused = ref(false)
const selectedIndex = ref(null)
const isProcessing = ref(false)
let timerInterval = null
let uniqueIdCounter = 0

// Snow State (Static generation to prevent re-render jitter)
const snowflakes = ref([])

// Drag State
const dragState = reactive({
  index: null,
  startX: 0,
  startY: 0,
  dx: 0,
  dy: 0,
  active: false
})

// Initialize Game
const initGame = () => {
  if (timerInterval) clearInterval(timerInterval)
  grid.value = []
  score.value = 0
  timeLeft.value = TIME_LIMIT
  isGameOver.value = false
  isPaused.value = false
  selectedIndex.value = null
  isProcessing.value = false
  uniqueIdCounter = 0
  
  // Fill grid
  for (let i = 0; i < GRID_SIZE; i++) {
    grid.value.push(createRandomItem())
  }
  
  // Resolve initial matches
  resolveMatchesRecursive(true)

  startTimer()
}

// Snow Generation (Run once)
const initSnow = () => {
  snowflakes.value = Array.from({ length: 80 }).map((_, i) => ({
    id: i,
    style: {
      left: Math.random() * 100 + 'vw',
      width: (Math.random() * 6 + 4) + 'px',
      height: (Math.random() * 6 + 4) + 'px',
      opacity: Math.random() * 0.5 + 0.3,
      filter: `blur(${Math.random() * 2}px)`,
      animationDuration: (Math.random() * 5 + 5) + 's', 
      animationDelay: (Math.random() * 5) + 's' 
    }
  }))
}

const togglePause = () => {
  if (isGameOver.value) return
  isPaused.value = !isPaused.value
}

const createRandomItem = () => {
  const type = ICONS[Math.floor(Math.random() * ICONS.length)]
  return {
    id: uniqueIdCounter++,
    type,
    key: uniqueIdCounter
  }
}

const startTimer = () => {
  if (timerInterval) clearInterval(timerInterval)
  timerInterval = setInterval(() => {
    if (!isPaused.value) {
      timeLeft.value--
      if (timeLeft.value <= 0) {
        endGame()
      }
    }
  }, 1000)
}

const endGame = () => {
  clearInterval(timerInterval)
  isGameOver.value = true
}

// --- Interaction: Drag & Drop (Visual Follow) ---

const onPointerDown = (index, e) => {
  if (isGameOver.value || isProcessing.value || isPaused.value) return
  
  // Set drag state
  dragState.index = index
  dragState.startX = e.clientX
  dragState.startY = e.clientY
  dragState.dx = 0
  dragState.dy = 0
  dragState.active = true
  
  // Capture pointer to track outside window if needed (mostly for mouse)
  e.target.setPointerCapture(e.pointerId)
}

const onPointerMove = (e) => {
  if (!dragState.active) return
  
  dragState.dx = e.clientX - dragState.startX
  dragState.dy = e.clientY - dragState.startY
}

const onPointerUp = (e) => {
  if (!dragState.active) return
  
  const { index, dx, dy } = dragState
  const moveThreshold = 30 // pixels to count as a move
  
  // Reset drag visual immediately so it snaps back or swaps
  dragState.active = false
  dragState.dx = 0
  dragState.dy = 0
  e.target.releasePointerCapture(e.pointerId)

  // Check if it was a drag or a click
  if (Math.abs(dx) > moveThreshold || Math.abs(dy) > moveThreshold) {
    // It's a drag
    let targetIndex = -1
    
    if (Math.abs(dx) > Math.abs(dy)) {
      // Horizontal
      if (dx > 0) targetIndex = index + 1
      else targetIndex = index - 1
    } else {
      // Vertical
      if (dy > 0) targetIndex = index + COLS
      else targetIndex = index - COLS
    }
    
    if (isValidNeighbor(index, targetIndex)) {
      handleSwapAttempt(index, targetIndex)
    }
    
    selectedIndex.value = null // Clear selection after drag
  } else {
    // It's a click/tap
    handleItemClick(index)
  }
  
  // Reset State
  dragState.index = null
}

const isValidNeighbor = (idx1, idx2) => {
  if (idx2 < 0 || idx2 >= GRID_SIZE) return false
  const r1 = Math.floor(idx1 / COLS)
  const c1 = idx1 % COLS
  const r2 = Math.floor(idx2 / COLS)
  const c2 = idx2 % COLS
  return (Math.abs(r1 - r2) + Math.abs(c1 - c2)) === 1
}

const handleItemClick = (index) => {
  // If nothing selected, select
  if (selectedIndex.value === null) {
    selectedIndex.value = index
    return
  }

  // If clicked same, deselect
  if (selectedIndex.value === index) {
    selectedIndex.value = null
    return
  }

  // Check adjacency
  if (isValidNeighbor(selectedIndex.value, index)) {
    handleSwapAttempt(selectedIndex.value, index)
    selectedIndex.value = null
  } else {
    // Select new
    selectedIndex.value = index
  }
}

const handleSwapAttempt = async (idx1, idx2) => {
  await swap(idx1, idx2)
  const hasMatch = await findAndRemoveMatches()
  if (hasMatch) {
    await processGravityAndMatches()
  } else {
    // Swap back
    await new Promise(r => setTimeout(r, 300))
    await swap(idx1, idx2)
  }
}

const swap = async (idx1, idx2) => {
  const temp = grid.value[idx1]
  grid.value[idx1] = grid.value[idx2]
  grid.value[idx2] = temp
  await new Promise(r => setTimeout(r, 300))
}

// Match Logic
const findMatches = () => {
  let matchedIndices = new Set()
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS - 2; c++) {
      const i1 = r * COLS + c
      const i2 = r * COLS + c + 1
      const i3 = r * COLS + c + 2
      if (grid.value[i1] && grid.value[i2] && grid.value[i3] &&
          grid.value[i1].type === grid.value[i2].type && 
          grid.value[i1].type === grid.value[i3].type) {
        matchedIndices.add(i1); matchedIndices.add(i2); matchedIndices.add(i3);
        let k = 3
        while (c + k < COLS && grid.value[r * COLS + c + k] && grid.value[r * COLS + c + k].type === grid.value[i1].type) {
          matchedIndices.add(r * COLS + c + k)
          k++
        }
      }
    }
  }
  // Vertical
  for (let c = 0; c < COLS; c++) {
    for (let r = 0; r < ROWS - 2; r++) {
      const i1 = r * COLS + c
      const i2 = (r + 1) * COLS + c
      const i3 = (r + 2) * COLS + c
      if (grid.value[i1] && grid.value[i2] && grid.value[i3] &&
          grid.value[i1].type === grid.value[i2].type && 
          grid.value[i1].type === grid.value[i3].type) {
        matchedIndices.add(i1); matchedIndices.add(i2); matchedIndices.add(i3);
        let k = 3
        while (r + k < ROWS && grid.value[(r + k) * COLS + c] && grid.value[(r + k) * COLS + c].type === grid.value[i1].type) {
          matchedIndices.add((r + k) * COLS + c)
          k++
        }
      }
    }
  }
  return Array.from(matchedIndices).sort((a, b) => a - b)
}

const findAndRemoveMatches = async (initial = false) => {
  const matches = findMatches()
  if (matches.length > 0) {
    if (!initial) score.value += matches.length * 10
    for (const idx of matches) grid.value[idx] = null 
    await new Promise(r => setTimeout(r, 300))
    applyGravity()
    await new Promise(r => setTimeout(r, 500))
    return true
  }
  return false
}

const applyGravity = () => {
  for (let c = 0; c < COLS; c++) {
    let col = []
    for (let r = 0; r < ROWS; r++) {
      col.push(grid.value[r * COLS + c])
    }
    const kept = col.filter(item => item !== null)
    const missingCount = ROWS - kept.length
    const newItems = []
    for (let k = 0; k < missingCount; k++) {
      newItems.push(createRandomItem())
    }
    const newCol = [...newItems, ...kept]
    for (let r = 0; r < ROWS; r++) {
      grid.value[r * COLS + c] = newCol[r]
    }
  }
}

const processGravityAndMatches = async () => {
  isProcessing.value = true
  let keepChecking = true
  while (keepChecking) {
    const found = await findAndRemoveMatches()
    if (!found) keepChecking = false
  }
  isProcessing.value = false
}

const resolveMatchesRecursive = (initial = false) => {
  let loop = true
  let attempts = 0
  const MAX_ATTEMPTS = 50
  while (loop && attempts < MAX_ATTEMPTS) {
    const matches = findMatches()
    if (matches.length === 0) loop = false
    else {
      for (const idx of matches) grid.value[idx] = null
      applyGravity()
      attempts++
    }
  }
}

const beforeLeave = (el) => {
  const { marginLeft, marginTop, width, height } = window.getComputedStyle(el)
  el.style.left = el.offsetLeft - parseFloat(marginLeft) + 'px'
  el.style.top = el.offsetTop - parseFloat(marginTop) + 'px'
  el.style.width = width
  el.style.height = height
}

onMounted(() => {
  initSnow()
  initGame()
  // Global pointer move/up isn't strictly necessary if we use setPointerCapture, 
  // but good for safety. Here we stick to element-based capture logic below.
})

onUnmounted(() => {
  clearInterval(timerInterval)
})
</script>

<template>
  <div class="game-container">
    <div class="snow-container">
        <!-- Render from static snowflakes array -->
        <div 
          v-for="flake in snowflakes" 
          :key="flake.id" 
          class="snowflake" 
          :style="flake.style"
        ></div>
    </div>

    <div class="header">
      <div class="score-box">
        <span class="label">SCORE</span>
        <span class="value">{{ score }}</span>
      </div>
      
      <div class="controls">
        <button class="icon-btn" @click="togglePause">
           {{ isPaused ? '▶️' : '⏸️' }}
        </button>
        <button class="icon-btn" @click="initGame" title="Restart">
           🔄
        </button>
      </div>

      <div class="timer-box" :class="{ urgent: timeLeft < 30 }">
        ⏳ {{ timeLeft }}s
      </div>
    </div>

    <TransitionGroup 
      name="list" 
      tag="div" 
      class="grid-board" 
      :style="{ '--rows': ROWS, '--cols': COLS }"
      @before-leave="beforeLeave"
    >
        <div
          v-for="(item, index) in grid"
          :key="item.key"
          class="grid-cell"
          :class="{ 
            selected: selectedIndex === index,
            dragging: dragState.active && dragState.index === index 
          }"
          :style="dragState.active && dragState.index === index 
            ? { transform: `translate(${dragState.dx}px, ${dragState.dy}px)`, zIndex: 100 } 
            : {}"
          @pointerdown="onPointerDown(index, $event)"
          @pointermove="onPointerMove"
          @pointerup="onPointerUp"
          @pointercancel="onPointerUp"
        >
          <div class="icon">{{ item.type }}</div>
        </div>
    </TransitionGroup>

    <!-- Pause Overlay -->
    <div v-if="isPaused && !isGameOver" class="modal-overlay">
      <div class="modal-content pause-modal">
        <h2>PAUSED</h2>
        <button @click="togglePause">Resume</button>
      </div>
    </div>

    <!-- Game Over Modal -->
    <div v-if="isGameOver" class="modal-overlay">
      <div class="modal-content">
        <h2>🎄 Merry Christmas! 🎄</h2>
        <p>Time's Up!</p>
        <div class="final-score">Final Score: {{ score }}</div>
        <button @click="initGame">Play Again 🔄</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.game-container {
  position: relative;
  width: 100vw;
  height: 100vh;
  background: linear-gradient(to bottom, #0f2027, #203a43, #2c5364);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  color: white;
  touch-action: none; /* Prevent scroll */
}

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
  /* Will-change helps performance */
  will-change: transform;
}

/* While dragging, disable transition so it follows mouse instantly */
.grid-cell.dragging {
  transition: none !important;
  box-shadow: 0 0 15px rgba(255, 255, 255, 0.6);
  background: rgba(255, 255, 255, 0.4);
}

.grid-cell:hover {
  background: rgba(255, 255, 255, 0.3);
}

.grid-cell.selected {
  background: rgba(255, 215, 0, 0.4);
  box-shadow: 0 0 10px gold;
  transform: scale(1.1);
  z-index: 10;
}

.icon {
  filter: drop-shadow(0 2px 2px rgba(0,0,0,0.3));
}

/* Animations */
.list-move,
.list-enter-active,
.list-leave-active {
  transition: all 0.5s ease;
}

.list-enter-from,
.list-leave-to {
  opacity: 0;
  transform: scale(0.01);
}

.list-leave-active {
  position: absolute;
  z-index: 0; 
}

/* Header */
.header {
  display: flex;
  gap: 20px;
  margin-bottom: 20px;
  z-index: 5;
  align-items: center;
}

.controls {
  display: flex;
  gap: 10px;
}

.icon-btn {
  background: rgba(255, 255, 255, 0.2);
  border: 1px solid rgba(255, 255, 255, 0.4);
  color: white;
  font-size: 1.5rem;
  padding: 8px 12px;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}
.icon-btn:hover {
  background: rgba(255, 255, 255, 0.4);
}

.score-box {
  background: linear-gradient(135deg, #d4af37, #f7e98e, #d4af37);
  padding: 8px 16px;
  border-radius: 8px;
  border: 2px solid #b8860b;
  box-shadow: 0 4px 10px rgba(0,0,0,0.3);
  color: #5c4004;
  font-weight: bold;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 80px;
}

.timer-box {
  background: rgba(0,0,0,0.5);
  padding: 8px 16px;
  border-radius: 8px;
  border: 1px solid rgba(255,255,255,0.3);
  display: flex;
  align-items: center;
  font-size: 1.2rem;
  font-weight: bold;
}
.timer-box.urgent {
  color: #ff4444;
  border-color: #ff4444;
  animation: pulse 1s infinite;
}

@keyframes pulse {
  0% { transform: scale(1); }
  50% { transform: scale(1.05); }
  100% { transform: scale(1); }
}

/* Modal */
.modal-overlay {
  position: absolute;
  top: 0; left: 0; right: 0; bottom: 0;
  background: rgba(0,0,0,0.8);
  display: flex;
  justify-content: center;
  align-items: center;
  z-index: 100;
  backdrop-filter: blur(5px);
}

.modal-content {
  background: white;
  color: #333;
  padding: 30px;
  border-radius: 16px;
  text-align: center;
  box-shadow: 0 10px 30px rgba(0,0,0,0.5);
  border: 4px solid #c0392b;
}

.pause-modal {
  border-color: #2c3e50;
}

.modal-content h2 { color: #c0392b; margin-top: 0; }
.pause-modal h2 { color: #2c3e50; }

.final-score { font-size: 2rem; margin: 20px 0; font-weight: bold; color: #27ae60; }

button {
  background: #c0392b;
  color: white;
  border: none;
  padding: 10px 20px;
  font-size: 1.1rem;
  border-radius: 8px;
  cursor: pointer;
  transition: background 0.2s;
}
button:hover { background: #e74c3c; }

/* Snow CSS */
.snowflake {
  position: absolute;
  top: -10px;
  width: 10px;
  height: 10px;
  background: white;
  border-radius: 50%;
  opacity: 0.8;
  animation: fall linear infinite;
  pointer-events: none;
}

@keyframes fall {
  to { transform: translateY(105vh); }
}
</style>