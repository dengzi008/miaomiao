// 游戏状态
let gameState = {
    score: 0,
    timeLeft: 120, // 2分钟 = 120秒
    isPlaying: false,
    gameInterval: null,
    timerInterval: null,
    currentCats: [],
    difficulty: 1,
    bombProbability: 0.1, // 初始炸弹概率10%
    lives: 3 // 生命值
};

// DOM元素
const gameBoard = document.getElementById('gameBoard');
const scoreDisplay = document.getElementById('score');
const timerDisplay = document.getElementById('timer');
const livesDisplay = document.getElementById('lives');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const restartBtnOverlay = document.getElementById('restartBtnOverlay');
const restartBtnOverlayFail = document.getElementById('restartBtnOverlayFail');
const gameOverlay = document.getElementById('gameOverlay');
const successMessage = document.getElementById('successMessage');
const failMessage = document.getElementById('failMessage');
const failReason = document.getElementById('failReason');
const finalScore = document.getElementById('finalScore');
const failScore = document.getElementById('failScore');

// 音频上下文（全局，避免重复创建）
let audioContext = null;

// 创建游戏格子（九宫格 3x3）
function createGameBoard() {
    gameBoard.innerHTML = '';
    for (let i = 0; i < 9; i++) {
        const hole = document.createElement('div');
        hole.className = 'hole';
        hole.dataset.index = i;
        hole.addEventListener('click', handleHoleClick);
        gameBoard.appendChild(hole);
    }
}

// 更新生命值显示
function updateLivesDisplay() {
    const hearts = '❤️'.repeat(gameState.lives);
    const empty = '🤍'.repeat(3 - gameState.lives);
    livesDisplay.textContent = hearts + empty;
}

// 处理格子点击
function handleHoleClick(event) {
    if (!gameState.isPlaying) return;
    
    const hole = event.currentTarget;
    const cat = hole.querySelector('.cat');
    const bombCat = hole.querySelector('.bomb-cat');
    
    if (bombCat) {
        // 点击了炸弹猫 - 直接失败
        endGame(false, '你点中了炸弹！');
        playBombSound();
    } else if (cat) {
        // 点击了普通猫 - 得分
        gameState.score++;
        scoreDisplay.textContent = gameState.score;
        playMeowSound();
        hole.classList.add('hit');
        setTimeout(() => {
            hole.classList.remove('hit');
        }, 300);
        removeCat(hole);
    } else {
        // 点击了空格子 - 扣生命值
        gameState.lives--;
        updateLivesDisplay();
        
        if (gameState.lives <= 0) {
            endGame(false, '生命值用完了！');
        } else {
            // 显示扣血提示
            hole.classList.add('miss');
            setTimeout(() => {
                hole.classList.remove('miss');
            }, 300);
        }
    }
}

// 移除猫
function removeCat(hole) {
    const cat = hole.querySelector('.cat');
    const bombCat = hole.querySelector('.bomb-cat');
    if (cat) cat.remove();
    if (bombCat) bombCat.remove();
    hole.classList.remove('active');
}

// 随机出现猫
function spawnCat() {
    const holes = Array.from(document.querySelectorAll('.hole'));
    const emptyHoles = holes.filter(hole => !hole.querySelector('.cat') && !hole.querySelector('.bomb-cat'));
    
    if (emptyHoles.length === 0) return;
    
    const randomHole = emptyHoles[Math.floor(Math.random() * emptyHoles.length)];
    const isBomb = Math.random() < gameState.bombProbability;
    
    if (isBomb) {
        // 创建炸弹猫
        const bombCatDiv = document.createElement('div');
        bombCatDiv.className = 'bomb-cat';
        bombCatDiv.innerHTML = '🐱<span class="bomb">💣</span>';
        randomHole.appendChild(bombCatDiv);
        randomHole.classList.add('active');
        
        // 炸弹猫自动消失时间稍长
        setTimeout(() => {
            if (randomHole.contains(bombCatDiv)) {
                removeCat(randomHole);
            }
        }, 2000);
    } else {
        // 创建普通猫
        const catDiv = document.createElement('div');
        catDiv.className = 'cat';
        catDiv.textContent = '🐱';
        randomHole.appendChild(catDiv);
        randomHole.classList.add('active');
        
        // 猫自动消失
        setTimeout(() => {
            if (randomHole.contains(catDiv)) {
                removeCat(randomHole);
            }
        }, 1500);
    }
}

// 更新难度
function updateDifficulty() {
    const elapsed = 120 - gameState.timeLeft;
    // 每30秒增加一次难度
    gameState.difficulty = Math.floor(elapsed / 30) + 1;
    // 炸弹概率逐渐增加，最高30%
    gameState.bombProbability = Math.min(0.1 + (elapsed / 120) * 0.2, 0.3);
}

// 游戏主循环
function gameLoop() {
    if (!gameState.isPlaying) return;
    
    updateDifficulty();
    
    // 根据难度调整出现频率
    const spawnRate = Math.max(800 - (gameState.difficulty - 1) * 150, 300);
    
    // 每次可能同时出现多只猫（最多3只）
    const numCats = Math.min(gameState.difficulty, 3);
    for (let i = 0; i < numCats; i++) {
        setTimeout(() => {
            if (gameState.isPlaying) {
                spawnCat();
            }
        }, i * 200);
    }
    
    // 设置下一次出现
    if (gameState.isPlaying) {
        gameState.gameInterval = setTimeout(gameLoop, spawnRate);
    }
}

// 计时器
function startTimer() {
    gameState.timerInterval = setInterval(() => {
        gameState.timeLeft--;
        
        const minutes = Math.floor(gameState.timeLeft / 60);
        const seconds = gameState.timeLeft % 60;
        timerDisplay.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
        
        if (gameState.timeLeft <= 0) {
            endGame(true);
        }
    }, 1000);
}

// 初始化音频上下文
function initAudioContext() {
    if (!audioContext) {
        try {
            audioContext = new (window.AudioContext || window.webkitAudioContext)();
        } catch (e) {
            console.log('音频上下文初始化失败:', e);
        }
    }
    // 如果音频上下文被暂停（某些浏览器需要用户交互），尝试恢复
    if (audioContext && audioContext.state === 'suspended') {
        audioContext.resume();
    }
}

// 播放真实的猫叫声
function playMeowSound() {
    try {
        initAudioContext();
        
        if (!audioContext) return;
        
        const now = audioContext.currentTime;
        const masterGain = audioContext.createGain();
        masterGain.connect(audioContext.destination);
        
        // 主音调（基频）- 模拟猫叫的主要音调
        const mainOsc = audioContext.createOscillator();
        const mainGain = audioContext.createGain();
        mainOsc.connect(mainGain);
        mainGain.connect(masterGain);
        
        // 泛音1 - 增加真实感
        const harmonic1 = audioContext.createOscillator();
        const harmGain1 = audioContext.createGain();
        harmonic1.connect(harmGain1);
        harmGain1.connect(masterGain);
        
        // 泛音2 - 增加丰富度
        const harmonic2 = audioContext.createOscillator();
        const harmGain2 = audioContext.createGain();
        harmonic2.connect(harmGain2);
        harmGain2.connect(masterGain);
        
        // 主音调：从高到低再到高，模拟"喵"的音调变化
        mainOsc.type = 'sine';
        const baseFreq = 320; // 基础频率
        mainOsc.frequency.setValueAtTime(baseFreq * 1.3, now); // 起始高音
        mainOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.7, now + 0.12); // 快速下降
        mainOsc.frequency.exponentialRampToValueAtTime(baseFreq * 1.1, now + 0.22); // 回升
        mainOsc.frequency.exponentialRampToValueAtTime(baseFreq * 0.85, now + 0.35); // 最后下降
        
        // 泛音1：八度音
        harmonic1.type = 'sine';
        harmonic1.frequency.setValueAtTime(baseFreq * 1.3 * 2, now);
        harmonic1.frequency.exponentialRampToValueAtTime(baseFreq * 0.7 * 2, now + 0.12);
        harmonic1.frequency.exponentialRampToValueAtTime(baseFreq * 1.1 * 2, now + 0.22);
        harmonic1.frequency.exponentialRampToValueAtTime(baseFreq * 0.85 * 2, now + 0.35);
        
        // 泛音2：五度音
        harmonic2.type = 'sine';
        harmonic2.frequency.setValueAtTime(baseFreq * 1.3 * 1.5, now);
        harmonic2.frequency.exponentialRampToValueAtTime(baseFreq * 0.7 * 1.5, now + 0.12);
        harmonic2.frequency.exponentialRampToValueAtTime(baseFreq * 1.1 * 1.5, now + 0.22);
        harmonic2.frequency.exponentialRampToValueAtTime(baseFreq * 0.85 * 1.5, now + 0.35);
        
        // 主音调音量包络
        mainGain.gain.setValueAtTime(0, now);
        mainGain.gain.linearRampToValueAtTime(0.5, now + 0.03);
        mainGain.gain.linearRampToValueAtTime(0.4, now + 0.12);
        mainGain.gain.linearRampToValueAtTime(0.35, now + 0.22);
        mainGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        
        // 泛音1音量（较小）
        harmGain1.gain.setValueAtTime(0, now);
        harmGain1.gain.linearRampToValueAtTime(0.15, now + 0.03);
        harmGain1.gain.linearRampToValueAtTime(0.1, now + 0.12);
        harmGain1.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        
        // 泛音2音量（更小）
        harmGain2.gain.setValueAtTime(0, now);
        harmGain2.gain.linearRampToValueAtTime(0.08, now + 0.03);
        harmGain2.gain.linearRampToValueAtTime(0.05, now + 0.12);
        harmGain2.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        
        // 主音量控制
        masterGain.gain.setValueAtTime(0.6, now);
        masterGain.gain.exponentialRampToValueAtTime(0.01, now + 0.4);
        
        // 启动所有振荡器
        mainOsc.start(now);
        harmonic1.start(now);
        harmonic2.start(now);
        
        mainOsc.stop(now + 0.4);
        harmonic1.stop(now + 0.4);
        harmonic2.stop(now + 0.4);
        
    } catch (e) {
        console.log('播放音效失败:', e);
    }
}

// 播放炸弹声音
function playBombSound() {
    try {
        initAudioContext();
        
        if (!audioContext) return;
        
        const now = audioContext.currentTime;
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.type = 'sawtooth';
        oscillator.frequency.setValueAtTime(100, now);
        oscillator.frequency.exponentialRampToValueAtTime(50, now + 0.5);
        
        gainNode.gain.setValueAtTime(0.5, now);
        gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.5);
        
        oscillator.start(now);
        oscillator.stop(now + 0.5);
    } catch (e) {
        console.log('播放音效失败:', e);
    }
}

// 开始游戏
function startGame() {
    // 初始化音频上下文（在用户交互时）
    initAudioContext();
    
    gameState.score = 0;
    gameState.timeLeft = 120;
    gameState.isPlaying = true;
    gameState.difficulty = 1;
    gameState.bombProbability = 0.1;
    gameState.lives = 3;
    
    scoreDisplay.textContent = '0';
    timerDisplay.textContent = '02:00';
    updateLivesDisplay();
    gameOverlay.style.display = 'none';
    successMessage.style.display = 'none';
    failMessage.style.display = 'none';
    
    startBtn.style.display = 'none';
    restartBtn.style.display = 'none';
    
    // 清空所有猫
    document.querySelectorAll('.cat, .bomb-cat').forEach(cat => cat.remove());
    document.querySelectorAll('.hole').forEach(hole => hole.classList.remove('active', 'miss'));
    
    startTimer();
    gameLoop();
}

// 结束游戏
function endGame(success, reason = '') {
    gameState.isPlaying = false;
    
    if (gameState.gameInterval) {
        clearTimeout(gameState.gameInterval);
    }
    if (gameState.timerInterval) {
        clearInterval(gameState.timerInterval);
    }
    
    gameOverlay.style.display = 'flex';
    
    if (success) {
        successMessage.style.display = 'block';
        failMessage.style.display = 'none';
        finalScore.textContent = gameState.score;
    } else {
        successMessage.style.display = 'none';
        failMessage.style.display = 'block';
        failScore.textContent = gameState.score;
        if (reason) {
            failReason.textContent = reason;
        }
    }
    
    restartBtn.style.display = 'inline-block';
}

// 事件监听
startBtn.addEventListener('click', startGame);
restartBtn.addEventListener('click', startGame);
restartBtnOverlay.addEventListener('click', startGame);
restartBtnOverlayFail.addEventListener('click', startGame);

// 初始化
createGameBoard();

