const GRID_SIZE = 10;
const INITIAL_BUILDINGS = 5;
const INITIAL_WALLS = 15;
const INITIAL_MONSTERS = 1;
const MONSTER_MOVE_INTERVAL = 750; // ms

const TILES = {
    EMPTY: '⬜',
    BUILDING: '🏢',
    WALL: '🧱',
    MONSTER: '👾',
    FIRE: '🔥',
    RUIN: '⬛'
};

const state = {
    grid: [],
    buildings: [],
    monsters: [],
    walls: INITIAL_WALLS,
    cityHealth: INITIAL_BUILDINGS,
    gameOver: false,
    gameWon: false,
    monsterMoveTimer: null,
};

// Sound Effects
let audioContext;
let explosionBuffer;

function initAudio() {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();
    fetch('explosion.mp3')
        .then(response => response.arrayBuffer())
        .then(arrayBuffer => audioContext.decodeAudioData(arrayBuffer))
        .then(audioBuffer => {
            explosionBuffer = audioBuffer;
        })
        .catch(e => console.error("Error with decoding audio data", e));
}

function playSound(buffer) {
    if (!buffer || !audioContext || audioContext.state === 'suspended') return;
    const source = audioContext.createBufferSource();
    source.buffer = buffer;
    source.connect(audioContext.destination);
    source.start(0);
}

// DOM Elements
const gridElement = document.getElementById('game-grid');
const healthElement = document.getElementById('city-health');
const wallCountElement = document.getElementById('wall-count');
const restartButton = document.getElementById('restart-button');
const gameOverElement = document.getElementById('game-over');
const gameWonElement = document.getElementById('game-won');

function setupGame() {
    // Reset state
    state.grid = Array(GRID_SIZE * GRID_SIZE).fill(TILES.EMPTY);
    state.buildings = [];
    state.monsters = [];
    state.walls = INITIAL_WALLS;
    state.cityHealth = INITIAL_BUILDINGS;
    state.gameOver = false;
    state.gameWon = false;
    gameOverElement.classList.add('hidden');
    gameWonElement.classList.add('hidden');
    if (state.monsterMoveTimer) clearInterval(state.monsterMoveTimer);
    
    // Create grid cells
    gridElement.innerHTML = '';
    for (let i = 0; i < GRID_SIZE * GRID_SIZE; i++) {
        const cell = document.createElement('div');
        cell.classList.add('grid-cell');
        cell.dataset.index = i;
        cell.addEventListener('click', onCellClick);
        gridElement.appendChild(cell);
    }

    // Place buildings
    for (let i = 0; i < INITIAL_BUILDINGS; i++) {
        placeItem(TILES.BUILDING);
    }
    
    // Place monsters
    for (let i = 0; i < INITIAL_MONSTERS; i++) {
        placeItem(TILES.MONSTER);
    }
    
    render();
    state.monsterMoveTimer = setInterval(moveMonsters, MONSTER_MOVE_INTERVAL);
    if (!audioContext) {
        initAudio();
    }
}

function getCoords(index) {
    return { x: index % GRID_SIZE, y: Math.floor(index / GRID_SIZE) };
}

function getIndex(x, y) {
    return y * GRID_SIZE + x;
}

function placeItem(itemType) {
    let placed = false;
    while (!placed) {
        const index = Math.floor(Math.random() * GRID_SIZE * GRID_SIZE);
        if (state.grid[index] === TILES.EMPTY) {
            state.grid[index] = itemType;
            const coords = getCoords(index);
            if (itemType === TILES.BUILDING) {
                state.buildings.push(coords);
            } else if (itemType === TILES.MONSTER) {
                state.monsters.push(coords);
            }
            placed = true;
        }
    }
}

function onCellClick(event) {
    if (state.gameOver || state.gameWon) return;
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }

    const index = parseInt(event.target.dataset.index);
    if (state.grid[index] === TILES.EMPTY && state.walls > 0) {
        state.grid[index] = TILES.WALL;
        state.walls--;
        render();
    }
}

function moveMonsters() {
    if (state.gameOver || state.gameWon) return;

    state.monsters.forEach((monster, monsterIndex) => {
        if (!state.buildings.length) return;

        // Simple pathfinding: find closest building
        let closestBuilding = null;
        let minDistance = Infinity;

        state.buildings.forEach(building => {
            const distance = Math.abs(monster.x - building.x) + Math.abs(monster.y - building.y);
            if (distance < minDistance) {
                minDistance = distance;
                closestBuilding = building;
            }
        });
        
        if (!closestBuilding) return;

        // Determine next move
        let nextX = monster.x;
        let nextY = monster.y;
        if (monster.x < closestBuilding.x) nextX++;
        else if (monster.x > closestBuilding.x) nextX--;
        else if (monster.y < closestBuilding.y) nextY++;
        else if (monster.y > closestBuilding.y) nextY--;
        
        const nextIndex = getIndex(nextX, nextY);
        const currentTile = state.grid[nextIndex];
        
        if (currentTile === TILES.EMPTY) {
            const oldIndex = getIndex(monster.x, monster.y);
            state.grid[oldIndex] = TILES.EMPTY;
            state.grid[nextIndex] = TILES.MONSTER;
            state.monsters[monsterIndex] = { x: nextX, y: nextY };
        } else if (currentTile === TILES.BUILDING) {
            // Attack building
            playSound(explosionBuffer);
            state.grid[nextIndex] = TILES.FIRE;
            state.buildings = state.buildings.filter(b => b.x !== nextX || b.y !== nextY);
            state.cityHealth--;
            setTimeout(() => {
                if (state.grid[nextIndex] === TILES.FIRE) {
                    state.grid[nextIndex] = TILES.RUIN;
                    render();
                }
            }, 1000);
        }
    });

    render();
    checkEndConditions();
}

function checkEndConditions() {
    if (state.cityHealth <= 0 && !state.gameOver) {
        state.gameOver = true;
        gameOverElement.classList.remove('hidden');
        clearInterval(state.monsterMoveTimer);
    }
    if (state.buildings.length > 0 && state.monsters.length === 0 && !state.gameWon) {
        // This condition is not met in current logic as monsters don't die
        // Could be extended in the future
    }
}

function render() {
    const cells = gridElement.children;
    for (let i = 0; i < state.grid.length; i++) {
        const tile = state.grid[i];
        cells[i].textContent = tile === TILES.EMPTY ? '' : tile;
        cells[i].className = 'grid-cell'; // Reset classes
        if (tile === TILES.BUILDING) cells[i].classList.add('building');
        if (tile === TILES.WALL) cells[i].classList.add('wall');
        if (tile === TILES.FIRE) cells[i].classList.add('fire');
        if (tile === TILES.RUIN) cells[i].classList.add('ruin');
    }
    
    // Render status
    healthElement.textContent = '❤️'.repeat(state.cityHealth) + '💔'.repeat(INITIAL_BUILDINGS - state.cityHealth);
    wallCountElement.textContent = state.walls;
}

// Event Listeners
restartButton.addEventListener('click', setupGame);

// Initial setup
setupGame();

