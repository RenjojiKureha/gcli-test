<script setup>
import { ref, onMounted, onUnmounted, reactive, nextTick, computed, watch } from 'vue'

// Game Constants
const ROWS = 12
const COLS = 12
const GRID_SIZE = ROWS * COLS
const ICONS = ['🎄', '🎅', '🎁', '🔔', '❄️', '🦌']
const MATCH_MIN = 3
const TIME_LIMIT = 120

// State
const grid = ref([])
const score = ref(0)
const timeLeft = ref(TIME_LIMIT)
const isGameOver = ref(false)
const isPaused = ref(false)
const hasStarted = ref(false) // New state for start screen
const selectedIndex = ref(null)
const isProcessing = ref(false)
let timerInterval = null
let uniqueIdCounter = 0

// Leaderboard State
const leaderboard = ref([])

// Animation Refs
const scoreBoxRef = ref(null)
const flyingItems = ref([])
let flyIdCounter = 0

// Snow State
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

// Watch for Time Over
watch(timeLeft, (newVal) => {
  if (newVal <= 0) {
    if (timerInterval) clearInterval(timerInterval)
    if (!isGameOver.value) {
      endGame()
    }
  }
})

// Start Game Logic
const startGame = () => {
    hasStarted.value = true
    initGame()
}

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
  flyingItems.value = []
  
  // Fill grid
  for (let i = 0; i < GRID_SIZE; i++) {
    grid.value.push(createRandomItem())
  }
  
  // Resolve initial matches immediately
  resolveMatchesRecursive(true)

  startTimer()
}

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
  if (isGameOver.value || !hasStarted.value) return
  isPaused.value = !isPaused.value
}

const createRandomItem = (typeOverride = null, special = null) => {
  const type = typeOverride || ICONS[Math.floor(Math.random() * ICONS.length)]
  return {
    id: uniqueIdCounter++,
    type,
    special,
    key: uniqueIdCounter
  }
}

const startTimer = () => {
  if (timerInterval) clearInterval(timerInterval)
  timerInterval = setInterval(() => {
    // If somehow gameOver is true but interval is running, stop it
    if (isGameOver.value) {
      clearInterval(timerInterval)
      return
    }

    if (!isPaused.value && hasStarted.value) {
      if (timeLeft.value > 0) {
        timeLeft.value--
        // Redundant check to ensure endGame triggers
        if (timeLeft.value <= 0) {
          endGame()
        }
      }
    }
  }, 1000)
}

const endGame = () => {
  isGameOver.value = true
  // Prevent double triggering
  if (isGameOver.value) return
  
  // 1. Stop timer immediately
  if (timerInterval) clearInterval(timerInterval)
  
  // 2. Set game over state immediately to update UI
  isPaused.value = false // Ensure pause is off
  
  // 3. Save score safely
  try {
    saveScore(score.value)
  } catch (e) {
    console.error("Error saving score:", e)
  }
}

// --- Leaderboard Logic ---
const loadLeaderboard = () => {
    const saved = localStorage.getItem('christmasGameLeaderboard')
    if (saved) {
        try {
            leaderboard.value = JSON.parse(saved)
        } catch (e) {
            console.error("Failed to load leaderboard", e)
            leaderboard.value = []
        }
    }
}

const saveScore = (finalScore) => {
    const now = new Date()
    const newEntry = {
        id: Date.now(),
        score: finalScore,
        date: now.toLocaleDateString() + ' ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
    
    leaderboard.value.push(newEntry)
    // Sort descending by score
    leaderboard.value.sort((a, b) => b.score - a.score)
    // Keep top 10
    if (leaderboard.value.length > 10) {
        leaderboard.value = leaderboard.value.slice(0, 10)
    }
    
    localStorage.setItem('christmasGameLeaderboard', JSON.stringify(leaderboard.value))
}


// --- Interaction ---

const onPointerDown = (index, e) => {
  if (isGameOver.value || isProcessing.value || isPaused.value) return
  dragState.index = index
  dragState.startX = e.clientX
  dragState.startY = e.clientY
  dragState.dx = 0
  dragState.dy = 0
  dragState.active = true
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
  const moveThreshold = 30
  
  dragState.active = false
  dragState.dx = 0
  dragState.dy = 0
  e.target.releasePointerCapture(e.pointerId)

  if (Math.abs(dx) > moveThreshold || Math.abs(dy) > moveThreshold) {
    let targetIndex = -1
    if (Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) targetIndex = index + 1
      else targetIndex = index - 1
    } else {
      if (dy > 0) targetIndex = index + COLS
      else targetIndex = index - COLS
    }
    
    if (isValidNeighbor(index, targetIndex)) {
      handleSwapAttempt(index, targetIndex)
    }
    selectedIndex.value = null
  } else {
    handleItemClick(index)
  }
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
  if (selectedIndex.value === null) {
    selectedIndex.value = index
    return
  }
  if (selectedIndex.value === index) {
    selectedIndex.value = null
    return
  }
  if (isValidNeighbor(selectedIndex.value, index)) {
    handleSwapAttempt(selectedIndex.value, index)
    selectedIndex.value = null
  } else {
    selectedIndex.value = index
  }
}

const handleSwapAttempt = async (idx1, idx2) => {
  const item1 = grid.value[idx1]
  const item2 = grid.value[idx2]

  if (!item1 || !item2) return

  // Color Bomb Interaction
  if (item1.special === 'color' || item2.special === 'color') {
    const colorBombIdx = item1.special === 'color' ? idx1 : idx2
    const targetIdx = item1.special === 'color' ? idx2 : idx1
    const targetItem = grid.value[targetIdx]

    await swap(idx1, idx2)
    
    if (targetItem.special === 'color') {
      await triggerBoardClear()
    } else {
      await triggerColorClear(targetItem.type, colorBombIdx)
    }
    
    await processGravityAndMatches()
    return
  }

  // Normal Swap
  await swap(idx1, idx2)
  const hasMatch = await findAndRemoveMatches([idx1, idx2]) 
  
  if (hasMatch) {
    await processGravityAndMatches()
  } else {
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

// --- Animation: Flying Stars ---

const spawnFlyingStar = (gridIndex, iconType) => {
  const cellEl = document.querySelector(`[data-index="${gridIndex}"]`)
  const scoreEl = scoreBoxRef.value
  
  if (!cellEl || !scoreEl) return

  const startRect = cellEl.getBoundingClientRect()
  const endRect = scoreEl.getBoundingClientRect()

  const startX = startRect.left + startRect.width / 2
  const startY = startRect.top + startRect.height / 2
  const endX = endRect.left + endRect.width / 2
  const endY = endRect.top + endRect.height / 2

  const flyId = flyIdCounter++
  
  // Use reactive to ensure updates propagate
  const star = reactive({
    id: flyId,
    icon: '⭐',
    style: {
      left: `${startX}px`,
      top: `${startY}px`,
      transform: 'translate(-50%, -50%) scale(1)',
      opacity: 1
    }
  })

  flyingItems.value.push(star)

  // Use simple setTimeout to trigger the move in the next "frame" logic
  setTimeout(() => {
    const target = flyingItems.value.find(s => s.id === flyId)
    if (target) {
        target.style.left = `${endX}px`
        target.style.top = `${endY}px`
        target.style.transform = 'translate(-50%, -50%) scale(0.5) rotate(360deg)'
        target.style.opacity = 0
    }
  }, 50) 

  setTimeout(() => {
    flyingItems.value = flyingItems.value.filter(s => s.id !== flyId)
  }, 800)
}


// --- Matching & Explosion ---

const findMatchGroups = () => {
  const groups = []
  // Horizontal
  for (let r = 0; r < ROWS; r++) {
    let match = []
    for (let c = 0; c < COLS; c++) {
      const idx = r * COLS + c
      const item = grid.value[idx]
      const canMatch = item && item.special !== 'color'
      if (canMatch) {
        if (match.length === 0 || item.type === match[0].type) {
          match.push({ index: idx, type: item.type })
        } else {
          if (match.length >= 3) groups.push([...match])
          match = [{ index: idx, type: item.type }]
        }
      } else {
        if (match.length >= 3) groups.push([...match])
        match = []
      }
    }
    if (match.length >= 3) groups.push([...match])
  }
  // Vertical
  for (let c = 0; c < COLS; c++) {
    let match = []
    for (let r = 0; r < ROWS; r++) {
      const idx = r * COLS + c
      const item = grid.value[idx]
      const canMatch = item && item.special !== 'color'
      if (canMatch) {
        if (match.length === 0 || item.type === match[0].type) {
          match.push({ index: idx, type: item.type })
        } else {
          if (match.length >= 3) groups.push([...match])
          match = [{ index: idx, type: item.type }]
        }
      } else {
        if (match.length >= 3) groups.push([...match])
        match = []
      }
    }
    if (match.length >= 3) groups.push([...match])
  }
  return groups
}

const executeExplosions = async (indicesSet) => {
  let activeWave = Array.from(indicesSet)
  const processed = new Set()
  
  while (activeWave.length > 0) {
    const nextWave = []
    const currentWaveIndices = []

    for (const idx of activeWave) {
      if (processed.has(idx)) continue
      processed.add(idx)

      const item = grid.value[idx]
      if (!item) continue

      currentWaveIndices.push(idx)

      if (item.special === 'cross') {
        const r = Math.floor(idx / COLS)
        const c = idx % COLS
        for (let i = 0; i < COLS; i++) {
          const target = r * COLS + i
          const targetItem = grid.value[target]
          // Don't blow up other bombs recursively or rainbows blindly if desired, 
          // but specifically protecting Rainbows from Cross bombs here:
          if (targetItem && targetItem.special === 'color') continue

          if (!processed.has(target)) nextWave.push(target)
        }
        for (let i = 0; i < ROWS; i++) {
          const target = i * COLS + c
          const targetItem = grid.value[target]
          // Protect Rainbows
          if (targetItem && targetItem.special === 'color') continue
          
          if (!processed.has(target)) nextWave.push(target)
        }
      }
    }

    if (currentWaveIndices.length > 6) {
      currentWaveIndices.sort((a, b) => a - b)
      const chunkSize = 4
      for (let i = 0; i < currentWaveIndices.length; i += chunkSize) {
        const chunk = currentWaveIndices.slice(i, i + chunkSize)
        chunk.forEach(idx => {
            const item = grid.value[idx]
            if (item) spawnFlyingStar(idx, item.type)
            grid.value[idx] = null
        })
        await new Promise(r => setTimeout(r, 30))
      }
    } else {
      currentWaveIndices.forEach(idx => {
          const item = grid.value[idx]
          if (item) spawnFlyingStar(idx, item.type)
          grid.value[idx] = null
      })
      if (nextWave.length > 0) {
        await new Promise(r => setTimeout(r, 150))
      }
    }
    activeWave = nextWave
  }
}

const triggerColorClear = async (type, bombIndex) => {
  isProcessing.value = true
  const toExplode = new Set([bombIndex]) 
  for (let i = 0; i < GRID_SIZE; i++) {
    if (grid.value[i] && (grid.value[i].type === type || grid.value[i].special === 'color')) {
      toExplode.add(i)
    }
  }
  await executeExplosions(toExplode)
  score.value += toExplode.size * 20
  await new Promise(r => setTimeout(r, 300))
  applyGravity()
  await new Promise(r => setTimeout(r, 500))
  isProcessing.value = false
}

const triggerBoardClear = async () => {
  isProcessing.value = true
  const toExplode = new Set()
  for (let i = 0; i < GRID_SIZE; i++) {
    if (grid.value[i]) toExplode.add(i)
  }
  await executeExplosions(toExplode)
  score.value += 500
  await new Promise(r => setTimeout(r, 300))
  applyGravity()
  await new Promise(r => setTimeout(r, 500))
  isProcessing.value = false
}

const findAndRemoveMatches = async (userSwapIndices = [], initial = false) => {
  const groups = findMatchGroups()
  if (groups.length === 0) return false

  const toExplode = new Set()
  // Collect all indices to explode from all match groups
  groups.forEach(g => g.forEach(x => toExplode.add(x.index)))

  const bombsToSpawn = []

  if (!initial) {
    // CLUSTERING LOGIC: Group connected matched items
    const processedIndices = new Set()
    const clusters = []
    
    const getCoords = (idx) => ({ r: Math.floor(idx / COLS), c: idx % COLS })

    for (const idx of toExplode) {
      if (processedIndices.has(idx)) continue

      const type = grid.value[idx].type
      const clusterIndices = []
      const queue = [idx]
      processedIndices.add(idx)
      clusterIndices.push(idx)

      let head = 0
      while (head < queue.length) {
        const curr = queue[head++]
        const { r, c } = getCoords(curr)

        // Check 4 neighbors
        const neighbors = []
        if (r > 0) neighbors.push((r - 1) * COLS + c) // Up
        if (r < ROWS - 1) neighbors.push((r + 1) * COLS + c) // Down
        if (c > 0) neighbors.push(r * COLS + c - 1) // Left
        if (c < COLS - 1) neighbors.push(r * COLS + c + 1) // Right

        for (const n of neighbors) {
          if (toExplode.has(n) && !processedIndices.has(n)) {
             // Verify type match to be part of same cluster
             if (grid.value[n].type === type) {
               processedIndices.add(n)
               clusterIndices.push(n)
               queue.push(n)
             }
          }
        }
      }
      clusters.push({ indices: clusterIndices, type })
    }

    // Determine bombs based on cluster size
    for (const cluster of clusters) {
      const len = cluster.indices.length
      if (len >= 4) {
        let spawnIndex = cluster.indices[0]
        
        // 1. Prioritize user interaction point
        const relevant = cluster.indices.filter(idx => userSwapIndices.includes(idx))
        if (relevant.length > 0) {
          spawnIndex = relevant[0]
        } else {
           // 2. Find "center" (index with most connections within cluster)
           let bestIdx = cluster.indices[0]
           let maxNeighbors = -1
           
           for (const idx of cluster.indices) {
               let count = 0
               const { r, c } = getCoords(idx)
               const neighbors = [
                   (r - 1) * COLS + c, (r + 1) * COLS + c,
                   r * COLS + c - 1, r * COLS + c + 1
               ]
               for (const n of neighbors) {
                   if (cluster.indices.includes(n)) count++
               }
               if (count > maxNeighbors) {
                   maxNeighbors = count
                   bestIdx = idx
               }
           }
           spawnIndex = bestIdx
        }

        // 5+ items -> Color Bomb (Rainbow), 4 items -> Cross Bomb
        const specialType = len >= 5 ? 'color' : 'cross'
        
        bombsToSpawn.push({
          index: spawnIndex,
          type: specialType,
          itemType: specialType === 'color' ? '🌈' : cluster.type
        })
      }
    }
    
    score.value += toExplode.size * 10
  }

  if (initial) {
    toExplode.forEach(idx => grid.value[idx] = null)
  } else {
    await executeExplosions(toExplode)
  }

  await new Promise(r => setTimeout(r, 100))

  for (const b of bombsToSpawn) {
    grid.value[b.index] = createRandomItem(b.itemType, b.type)
  }

  applyGravity()
  await new Promise(r => setTimeout(r, 500))
  return true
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
  let safetyCounter = 0
  const MAX_CASCADE = 20
  while (keepChecking && safetyCounter < MAX_CASCADE) {
    await new Promise(r => setTimeout(r, 50))
    const found = await findAndRemoveMatches([], false)
    if (!found) keepChecking = false
    safetyCounter++
  }
  isProcessing.value = false
}

const resolveMatchesRecursive = (initial = false) => {
  let loop = true
  let attempts = 0
  const MAX_ATTEMPTS = 50
  while (loop && attempts < MAX_ATTEMPTS) {
    const groups = findMatchGroups()
    if (groups.length === 0) {
      loop = false
    } else {
      const toRemove = new Set()
      groups.forEach(g => g.forEach(x => toRemove.add(x.index)))
      for (const idx of toRemove) grid.value[idx] = null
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

const onGlobalPointerUp = (e) => {
   if (dragState.active) {
     onPointerUp(e)
   }
}

onMounted(() => {

  initSnow()

  loadLeaderboard()

  // initGame() // Removed to wait for user start

  window.addEventListener('pointerup', onGlobalPointerUp)

  window.addEventListener('touchend', onGlobalPointerUp)

})



onUnmounted(() => {

  clearInterval(timerInterval)

  window.removeEventListener('pointerup', onGlobalPointerUp)

  window.removeEventListener('touchend', onGlobalPointerUp)

})

</script>



<template>

  <div class="game-container">

    <div class="snow-container">

        <div v-for="flake in snowflakes" :key="flake.id" class="snowflake" :style="flake.style"></div>

    </div>



    <!-- Flying Stars Layer -->

    <div class="effects-layer">

        <div 

            v-for="star in flyingItems" 

            :key="star.id" 

            class="flying-star"

            :style="star.style"

        >

            {{ star.icon }}

        </div>

    </div>



    <div class="layout-wrapper">

                <!-- Main Game Area -->

                <div class="game-area">

                    <div class="header">

                      <div class="score-box" ref="scoreBoxRef">

                        <span class="label">得分</span>

                        <span class="value">{{ score }}</span>

                      </div>

                      

                      <div class="controls">

                        <button class="icon-btn" @click="togglePause">{{ isPaused ? '▶️' : '⏸️' }}</button>

                        <button class="icon-btn" @click="initGame" title="重新开始">🔄</button>

                      </div>

        

                      <div class="timer-box" :class="{ urgent: timeLeft < 30 }">⏳ {{ timeLeft }}s</div>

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

        

                                      :key="item ? item.key : ('empty-' + index)"

        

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

                </div>

        

                <!-- Leaderboard Sidebar -->

                <div class="leaderboard-panel">

                    <h3 class="lb-title">🎅 圣诞榜单 📜</h3>

                    <div class="lb-list-container">

                        <div v-if="leaderboard.length === 0" class="no-scores">

                            暂无记录。快来玩一局吧！ 🎄

                        </div>

                        <ul v-else class="lb-list">

                            <li v-for="(entry, idx) in leaderboard" :key="entry.id" class="lb-item">

                                <div class="lb-rank">#{{ idx + 1 }}</div>

                                <div class="lb-info">

                                    <span class="lb-score">{{ entry.score }} 分</span>

                                    <span class="lb-date">{{ entry.date }}</span>

                                </div>

                            </li>

                        </ul>

                    </div>

                </div>

                </div>

        

            <!-- Start Screen Modal -->

            <div v-if="!hasStarted" class="modal-overlay">

              <div class="modal-content welcome-modal">

                <h1>🎄 圣诞消消乐 🎄</h1>

                <p>消除节日图标，创造连击，冲击圣诞老人榜单！</p>

                <button class="start-btn" @click="startGame">开始游戏 🎁</button>

              </div>

            </div>

        

            <div v-if="isPaused && !isGameOver && hasStarted" class="modal-overlay">

              <div class="modal-content pause-modal">

                <h2>已暂停</h2>

                <button @click="togglePause">继续游戏</button>

              </div>

            </div>

        

            <div v-if="isGameOver" class="modal-overlay">

              <div class="modal-content">

                <h2>🎄 圣诞快乐! 🎄</h2>

                <p>时间到!</p>

                <div class="final-score">最终得分: {{ score }}</div>

                <button @click="initGame">再来一局 🔄</button>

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

  touch-action: none;

}



.layout-wrapper {

    display: flex;

    gap: 2rem;

    align-items: center;

    justify-content: center;

    width: 100%;

    max-width: 1200px;

    height: 100%;

    padding: 20px;

    flex-direction: row-reverse; /* This will put leaderboard on the left */

}



.game-area {

    display: flex;

    flex-direction: column;

    align-items: center;

}



/* Leaderboard Styles */

.leaderboard-panel {

    background: rgba(255, 255, 255, 0.1);

    backdrop-filter: blur(10px);

    border: 2px solid rgba(212, 175, 55, 0.5); /* Gold border */

    border-radius: 16px;

    padding: 20px;

    width: 300px;

    height: min(600px, 80vh);

    display: flex;

    flex-direction: column;

    box-shadow: 0 8px 32px rgba(0,0,0,0.3);

}



.lb-title {

    text-align: center;

    color: #ffd700;

    margin: 0 0 15px 0;

    font-size: 1.5rem;

    text-shadow: 0 2px 4px rgba(0,0,0,0.5);

    border-bottom: 2px dashed rgba(255,255,255,0.2);

    padding-bottom: 10px;

}



.lb-list-container {

    flex: 1;

    overflow-y: auto;

    /* Custom Scrollbar */

    scrollbar-width: thin;

    scrollbar-color: rgba(255,255,255,0.3) transparent;

}



.lb-list-container::-webkit-scrollbar { width: 6px; }

.lb-list-container::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.3); border-radius: 3px; }



.lb-list {

    list-style: none;

    padding: 0;

    margin: 0;

}



.lb-item {

    display: flex;

    align-items: center;

    background: rgba(0,0,0,0.2);

    margin-bottom: 8px;

    padding: 10px;

    border-radius: 8px;

    border: 1px solid rgba(255,255,255,0.05);

    transition: transform 0.2s;

}



.lb-item:hover {

    background: rgba(255,255,255,0.1);

    transform: translateX(5px);

}



.lb-rank {

    font-size: 1.2rem;

    font-weight: bold;

    color: #e74c3c; /* Red */

    width: 40px;

    text-align: center;

    margin-right: 10px;

}



.lb-item:nth-child(1) .lb-rank { color: #ffd700; font-size: 1.5rem; } /* Gold */

.lb-item:nth-child(2) .lb-rank { color: #c0c0c0; font-size: 1.4rem; } /* Silver */

.lb-item:nth-child(3) .lb-rank { color: #cd7f32; font-size: 1.3rem; } /* Bronze */



.lb-info {

    display: flex;

    flex-direction: column;

    flex: 1;

}



.lb-score {

    font-weight: bold;

    color: #2ecc71; /* Green */

    font-size: 1.1rem;

}



.lb-date {

    font-size: 0.8rem;

    color: rgba(255,255,255,0.6);

}



.no-scores {

    text-align: center;

    color: rgba(255,255,255,0.5);

    margin-top: 50px;

    font-style: italic;

}



/* Responsive adjustments */

@media (max-width: 900px) {

    .layout-wrapper {

        flex-direction: column;

        overflow-y: auto;

    }

    .leaderboard-panel {

        width: 90%;

        max-width: 600px;

        height: auto;

        min-height: 200px;

        margin-top: 20px;

    }

    .game-container {

        overflow-y: auto;

        height: auto;

        min-height: 100vh;

    }

}



.welcome-modal h1 {

  color: #c0392b;

  font-size: 2.5rem;

  margin-bottom: 10px;

  text-shadow: 2px 2px 0px rgba(0,0,0,0.1);

}



.welcome-modal p {

  font-size: 1.2rem;

  color: #555;

  margin-bottom: 30px;

}



.start-btn {

  font-size: 1.5rem;

  padding: 15px 40px;

  background: linear-gradient(to bottom, #2ecc71, #27ae60);

  border: none;

  border-bottom: 4px solid #219150;

  box-shadow: 0 4px 15px rgba(46, 204, 113, 0.4);

  transition: all 0.2s;

}



.start-btn:hover {

  background: linear-gradient(to bottom, #27ae60, #219150);

  transform: translateY(2px);

  border-bottom-width: 2px;

  box-shadow: 0 2px 10px rgba(46, 204, 113, 0.3);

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

/* Flying Star Styles */
.effects-layer {
    position: fixed;
    top: 0; left: 0; width: 100%; height: 100%;
    pointer-events: none;
    z-index: 999;
}
.flying-star {
    position: absolute;
    font-size: 1.5rem;
    transition: all 0.8s cubic-bezier(0.19, 1, 0.22, 1);
    filter: drop-shadow(0 0 5px gold);
    pointer-events: none;
}

.header { display: flex; gap: 20px; margin-bottom: 20px; z-index: 5; align-items: center; }
.controls { display: flex; gap: 10px; }
.icon-btn { background: rgba(255,255,255,0.2); border: 1px solid rgba(255,255,255,0.4); color: white; padding: 8px 12px; border-radius: 8px; cursor: pointer; font-size: 1.5rem; transition: background 0.2s; }
.icon-btn:hover { background: rgba(255,255,255,0.4); }
.score-box { background: linear-gradient(135deg, #d4af37, #f7e98e, #d4af37); padding: 8px 16px; border-radius: 8px; border: 2px solid #b8860b; box-shadow: 0 4px 10px rgba(0,0,0,0.3); color: #5c4004; font-weight: bold; display: flex; flex-direction: column; align-items: center; min-width: 80px; position: relative; }
.timer-box { background: rgba(0,0,0,0.5); padding: 8px 16px; border-radius: 8px; border: 1px solid rgba(255,255,255,0.3); display: flex; align-items: center; font-size: 1.2rem; font-weight: bold; }
.timer-box.urgent { color: #ff4444; border-color: #ff4444; animation: pulse 1s infinite; }
@keyframes pulse { 0% { transform: scale(1); } 50% { transform: scale(1.05); } 100% { transform: scale(1); } }
.modal-overlay { position: fixed; top: 0; left: 0; right: 0; bottom: 0; background: rgba(0,0,0,0.8); display: flex; justify-content: center; align-items: center; z-index: 9999 !important; backdrop-filter: blur(5px); }
.modal-content { background: white; color: #333; padding: 30px; border-radius: 16px; text-align: center; box-shadow: 0 10px 30px rgba(0,0,0,0.5); border: 4px solid #c0392b; }
.pause-modal { border-color: #2c3e50; }
.modal-content h2 { color: #c0392b; margin-top: 0; }
.pause-modal h2 { color: #2c3e50; }
.final-score { font-size: 2rem; margin: 20px 0; font-weight: bold; color: #27ae60; }
button { background: #c0392b; color: white; border: none; padding: 10px 20px; font-size: 1.1rem; border-radius: 8px; cursor: pointer; transition: background 0.2s; }
button:hover { background: #e74c3c; }
.snowflake { position: absolute; top: -10px; width: 10px; height: 10px; background: white; border-radius: 50%; opacity: 0.8; animation: fall linear infinite; pointer-events: none; }
@keyframes fall { to { transform: translateY(105vh); } }
</style>