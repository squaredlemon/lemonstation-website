(() => {
    'use strict';

    const WIDTH = 960;
    const HEIGHT = 540;
    const RUN_SECONDS = 60;
    const MAX_LIVES = 3;
    const PLAYER_Y = HEIGHT - 76;
    const SCORE_KEY = 'lemon-arcade-v1';
    const ZONES = [
        { name: 'Sunny Grove', skyTop: '#eaf2c9', skyMiddle: '#d7e8b3', ground: '#9cc18a', far: '#b2d291', near: '#8fba79', floor: '#82ad6d', orb: 'rgba(255,239,153,.72)', orbGlow: 'rgba(255,239,153,.28)', orbFade: 'rgba(255,239,153,0)' },
        { name: 'Golden Hour', skyTop: '#f9e3b1', skyMiddle: '#edc59d', ground: '#c99576', far: '#e0b08a', near: '#c28e70', floor: '#ad785f', orb: 'rgba(255,221,144,.72)', orbGlow: 'rgba(255,221,144,.28)', orbFade: 'rgba(255,221,144,0)' },
        { name: 'Berry Twilight', skyTop: '#e7d4e7', skyMiddle: '#cbb5d6', ground: '#9685ae', far: '#c2a8d1', near: '#9880b2', floor: '#806c9a', orb: 'rgba(255,223,203,.65)', orbGlow: 'rgba(255,223,203,.25)', orbFade: 'rgba(255,223,203,0)' },
        { name: 'Moonlit Grove', skyTop: '#bfd8d1', skyMiddle: '#86b0a7', ground: '#56877c', far: '#82a99f', near: '#5e897f', floor: '#47756d', orb: 'rgba(228,248,219,.75)', orbGlow: 'rgba(228,248,219,.24)', orbFade: 'rgba(228,248,219,0)' }
    ];
    const canvas = document.getElementById('gameCanvas');
    const context = canvas.getContext('2d');
    const overlay = document.getElementById('gameOverlay');
    const overlayEyebrow = document.getElementById('overlayEyebrow');
    const overlayTitle = document.getElementById('overlayTitle');
    const overlayCopy = document.getElementById('overlayCopy');
    const overlayPrimary = document.getElementById('overlayPrimary');
    const overlayHint = document.getElementById('overlayHint');
    const shareButton = document.getElementById('shareButton');
    const scoreValue = document.getElementById('scoreValue');
    const timeValue = document.getElementById('timeValue');
    const streakValue = document.getElementById('streakValue');
    const streakTrack = document.getElementById('streakTrack');
    const streakProgress = document.getElementById('streakProgress');
    const heroStartButton = document.getElementById('heroStartButton');
    const livesValue = document.getElementById('livesValue');
    const livesText = livesValue.querySelector('span');
    const zoneName = document.getElementById('zoneName');
    const zoneNumber = document.getElementById('zoneNumber');
    const runProgress = document.getElementById('runProgress');
    const runProgressFill = document.getElementById('runProgressFill');
    const boostButton = document.getElementById('boostButton');
    const boostLabel = document.getElementById('boostLabel');
    const pauseButton = document.getElementById('pauseButton');
    const soundButton = document.getElementById('soundButton');
    const message = document.getElementById('gameMessage');
    const challengeLabel = document.getElementById('challengeLabel');
    const dailyDate = document.getElementById('dailyDate');
    const dailyBestLabel = document.getElementById('dailyBestLabel');
    const challengeFreshness = document.getElementById('challengeFreshness');
    const dailyBest = document.getElementById('dailyBest');
    const allTimeBest = document.getElementById('allTimeBest');
    const storageNote = document.getElementById('storageNote');
    const sharedChallenge = document.getElementById('sharedChallenge');
    const modeButtons = Array.from(document.querySelectorAll('.mode-button'));
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const mascotImage = new Image();
    mascotImage.src = '../assets/lemon-dash-mascot.svg';

    const query = new URLSearchParams(window.location.search);
    const sharedMode = query.get('mode') === 'practice' ? 'practice' : 'daily';
    const scoreParameter = query.get('score');
    const parsedScore = scoreParameter === null ? Number.NaN : Number(scoreParameter);
    const sharedScore = Number.isSafeInteger(parsedScore) && parsedScore >= 0 && parsedScore <= 10000000 ? parsedScore : null;
    const sharedDay = isValidDate(query.get('day')) ? query.get('day') : null;

    let challengeDate = sharedDay || utcDateString(new Date());
    let selectedMode = sharedMode;
    let gameState = 'ready';
    let finishReason = 'time';
    let score = 0;
    let streak = 0;
    let lives = MAX_LIVES;
    let timeLeft = RUN_SECONDS;
    let elapsed = 0;
    let spawnClock = 0;
    let playerX = WIDTH / 2;
    let playerFacing = 1;
    let pointerTarget = null;
    let shieldUntil = 0;
    let boostTimer = 0;
    let boostCooldown = 0;
    let zoneIndex = 0;
    let screenShake = 0;
    let lastTimestamp = 0;
    let frameId = 0;
    let soundEnabled = false;
    let audioContext = null;
    let spawnRandom = Math.random;
    let storageAvailable = true;
    let memoryBest = 0;
    let memoryDailyBest = 0;
    let messageTimer = 0;
    const keys = { left: false, right: false };
    const entities = [];
    const particles = [];
    const floaters = [];

    function utcDateString(date) {
        return date.toISOString().slice(0, 10);
    }

    function isValidDate(value) {
        if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const date = new Date(`${value}T00:00:00Z`);
        return !Number.isNaN(date.getTime()) && utcDateString(date) === value;
    }

    function formatDate(value) {
        const date = new Date(`${value}T12:00:00Z`);
        return new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', timeZone: 'UTC' }).format(date);
    }

    function formatScore(value) {
        return new Intl.NumberFormat().format(value);
    }

    function hashString(value) {
        let hash = 2166136261;
        for (let index = 0; index < value.length; index += 1) {
            hash ^= value.charCodeAt(index);
            hash = Math.imul(hash, 16777619);
        }
        return hash >>> 0;
    }

    function seededRandom(seed) {
        let state = seed >>> 0;
        return function nextRandom() {
            state += 0x6D2B79F5;
            let value = state;
            value = Math.imul(value ^ (value >>> 15), value | 1);
            value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
            return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
        };
    }

    function setMessage(text, duration = 2600) {
        message.textContent = text;
        window.clearTimeout(messageTimer);
        if (duration > 0) {
            messageTimer = window.setTimeout(() => {
                if (gameState === 'playing') message.textContent = '';
            }, duration);
        }
    }

    function storageFailure() {
        storageAvailable = false;
        storageNote.textContent = 'Browser storage is unavailable, so scores last only for this visit.';
    }

    function readBest(key) {
        try {
            const value = Number(window.localStorage.getItem(`${SCORE_KEY}:${key}`));
            return Number.isSafeInteger(value) && value >= 0 ? value : 0;
        } catch (error) {
            storageFailure();
            return 0;
        }
    }

    function writeBest(key, value) {
        try {
            window.localStorage.setItem(`${SCORE_KEY}:${key}`, String(value));
        } catch (error) {
            storageFailure();
        }
    }

    function updateRecords() {
        const dailyValue = Math.max(memoryDailyBest, readBest(`daily:${challengeDate}`));
        const bestValue = Math.max(memoryBest, readBest('all-time'));
        dailyBest.textContent = formatScore(dailyValue).padStart(4, '0');
        allTimeBest.textContent = formatScore(bestValue).padStart(4, '0');
    }

    function saveRecords() {
        memoryBest = Math.max(memoryBest, score);
        memoryDailyBest = Math.max(memoryDailyBest, score);
        const previousBest = readBest('all-time');
        const previousDaily = readBest(`daily:${challengeDate}`);
        if (score > previousBest) writeBest('all-time', score);
        if (score > previousDaily) writeBest(`daily:${challengeDate}`, score);
        updateRecords();
    }

    function updateModeUI() {
        modeButtons.forEach((button) => {
            const active = button.dataset.mode === selectedMode;
            button.classList.toggle('is-active', active);
            button.setAttribute('aria-pressed', String(active));
        });

        const dateText = formatDate(challengeDate);
        const isToday = challengeDate === utcDateString(new Date());
        dailyDate.textContent = isToday ? 'Today’s Daily Dash' : `Daily Dash · ${dateText}`;
        dailyBestLabel.textContent = isToday ? 'Your best today' : 'Your best on this challenge';
        challengeFreshness.innerHTML = `<i></i> ${isToday ? 'FRESH TODAY' : 'CHALLENGE REPLAY'}`;
        if (selectedMode === 'daily') {
            challengeLabel.textContent = `${isToday ? 'TODAY’S' : dateText.toUpperCase()} DAILY CHALLENGE`;
            overlayEyebrow.textContent = isToday ? 'TODAY’S CHALLENGE' : `${dateText.toUpperCase()} CHALLENGE`;
        } else {
            challengeLabel.textContent = 'PRACTICE MODE · RANDOM PATTERN';
            overlayEyebrow.textContent = 'PRACTICE MODE';
        }
        dailyStartButtonLabel();
        if (gameState === 'ready') showOverlay('ready');
        updateRecords();
        updateSharedChallenge();
    }

    function dailyStartButtonLabel() {
        const button = document.getElementById('dailyStartButton');
        const isToday = challengeDate === utcDateString(new Date());
        const label = isToday ? 'Play today’s dash' : `Replay ${formatDate(challengeDate)}’s dash`;
        button.innerHTML = `${label} <span aria-hidden="true">→</span>`;
        heroStartButton.innerHTML = `${isToday ? 'Play today’s challenge' : `Replay ${formatDate(challengeDate)} challenge`} <span aria-hidden="true">→</span>`;
    }

    function updateSharedChallenge() {
        if (sharedScore === null) {
            sharedChallenge.hidden = true;
            sharedChallenge.textContent = '';
            return;
        }
        sharedChallenge.hidden = false;
        const modeText = sharedMode === 'daily' ? `${formatDate(challengeDate)}’s Daily Dash` : 'Lemon Dash practice';
        sharedChallenge.textContent = `A friend scored ${formatScore(sharedScore)} points on ${modeText}. Your challenge is ready—can you beat it?`;
    }

    function updateHUD() {
        scoreValue.textContent = formatScore(score).padStart(4, '0');
        timeValue.firstChild.nodeValue = String(Math.max(0, Math.ceil(timeLeft)));
        timeValue.classList.toggle('is-urgent', timeLeft <= 10);
        streakValue.textContent = `×${streak}`;
        const streakStep = streak % 5 || (streak > 0 ? 5 : 0);
        streakProgress.style.width = `${streakStep * 20}%`;
        streakTrack.setAttribute('aria-valuenow', String(streakStep));
        livesText.textContent = `${'♥ '.repeat(lives)}${'♡ '.repeat(MAX_LIVES - lives)}`.trim();
        livesValue.setAttribute('aria-label', `${lives} ${lives === 1 ? 'life' : 'lives'} remaining`);
        updateBoostControl();
    }

    function updateBoostControl() {
        const active = gameState === 'playing';
        const ready = active && boostCooldown <= 0;
        boostButton.disabled = !ready;
        boostButton.classList.toggle('is-ready', ready);
        boostLabel.textContent = !active
            ? 'Boost · Shift'
            : boostTimer > 0
                ? 'Boosting!'
                : boostCooldown > 0
                    ? `Boost ${Math.ceil(boostCooldown)}s`
                    : 'Boost · Shift';
        boostButton.setAttribute('aria-label', ready ? 'Use zest boost, press Shift' : `Zest boost${boostCooldown > 0 ? ` recharges in ${Math.ceil(boostCooldown)} seconds` : ''}`);
    }

    function updateRunProgress() {
        const nextZone = Math.min(ZONES.length - 1, Math.floor(elapsed / (RUN_SECONDS / ZONES.length)));
        const progress = Math.min(RUN_SECONDS, elapsed);
        if (nextZone !== zoneIndex) {
            zoneIndex = nextZone;
            if (gameState === 'playing') setMessage(`${ZONES[zoneIndex].name}! Keep dashing.`);
        }
        zoneName.textContent = ZONES[zoneIndex].name;
        zoneNumber.textContent = `ZONE ${String(zoneIndex + 1).padStart(2, '0')} / ${String(ZONES.length).padStart(2, '0')}`;
        runProgressFill.style.width = `${(progress / RUN_SECONDS) * 100}%`;
        runProgress.setAttribute('aria-valuenow', String(Math.floor(progress)));
        runProgress.setAttribute('aria-valuetext', `${ZONES[zoneIndex].name}, ${Math.floor(progress)} seconds elapsed`);
    }

    function showOverlay(screen) {
        const isReady = screen === 'ready';
        const isPaused = screen === 'paused';
        const isOver = screen === 'over';
        overlay.hidden = false;
        shareButton.hidden = !isOver;

        if (isReady) {
            overlayTitle.textContent = 'Ready for a run?';
            overlayCopy.textContent = selectedMode === 'daily'
                ? 'Catch lemons, scoop up mint leaves, and grab golden stars for a shield. Use your squeeze boost to zip out of trouble.'
                : 'Practice is a fresh random run. Catch lemons, find mint leaves and golden stars, and boost past rotten fruit.';
            overlayPrimary.innerHTML = `${selectedMode === 'daily' ? 'Start today’s dash' : 'Start practice run'} <span aria-hidden="true">→</span>`;
            overlayHint.textContent = '← → or A / D to move · Shift to boost · Space to pause';
        } else if (isPaused) {
            overlayTitle.textContent = 'Catch your breath.';
            overlayCopy.textContent = 'Your run is paused. The clock is stopped until you jump back in.';
            overlayPrimary.innerHTML = 'Resume run <span aria-hidden="true">→</span>';
            overlayHint.textContent = 'Press Space or choose Resume when you’re ready.';
        } else if (isOver) {
            overlayTitle.textContent = finishReason === 'lives' ? 'Run over' : 'Time’s up!';
            overlayCopy.textContent = `You scored ${formatScore(score)} points${streak >= 5 ? ` and reached a ×${streak} streak` : ''}. Your best is saved on this device.`;
            overlayPrimary.innerHTML = 'Run it back <span aria-hidden="true">↻</span>';
            overlayHint.textContent = selectedMode === 'daily' ? 'Send today’s pattern to a friend and see who gets the zest.' : 'Practice scores count toward your personal best.';
        }
    }

    function selectMode(mode) {
        if (gameState === 'playing' || gameState === 'paused') return;
        selectedMode = mode;
        if (gameState === 'over') {
            gameState = 'ready';
            resetRun();
        }
        updateModeUI();
    }

    function resetRun() {
        score = 0;
        streak = 0;
        lives = MAX_LIVES;
        timeLeft = RUN_SECONDS;
        elapsed = 0;
        spawnClock = 0.45;
        playerX = WIDTH / 2;
        playerFacing = 1;
        pointerTarget = null;
        shieldUntil = 0;
        boostTimer = 0;
        boostCooldown = 0;
        zoneIndex = 0;
        screenShake = 0;
        lastTimestamp = 0;
        entities.length = 0;
        particles.length = 0;
        floaters.length = 0;
        keys.left = false;
        keys.right = false;
        spawnRandom = selectedMode === 'daily' ? seededRandom(hashString(`lemon-dash:${challengeDate}`)) : Math.random;
        updateHUD();
        updateRunProgress();
        setMessage('', 0);
        draw(0);
    }

    function startGame() {
        if (gameState === 'paused') {
            resumeGame();
            return;
        }
        if (gameState === 'playing') return;
        resetRun();
        gameState = 'playing';
        modeButtons.forEach((button) => { button.disabled = true; });
        overlay.hidden = true;
        pauseButton.disabled = false;
        pauseButton.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pause';
        updateBoostControl();
        canvas.focus({ preventScroll: true });
        lastTimestamp = 0;
        frameId = window.requestAnimationFrame(frame);
    }

    function pauseGame() {
        if (gameState !== 'playing') return;
        gameState = 'paused';
        if (frameId) window.cancelAnimationFrame(frameId);
        frameId = 0;
        clearMovement();
        pauseButton.innerHTML = '<span aria-hidden="true">▶</span> Resume';
        updateBoostControl();
        showOverlay('paused');
    }

    function resumeGame() {
        if (gameState !== 'paused') return;
        gameState = 'playing';
        overlay.hidden = true;
        pauseButton.innerHTML = '<span aria-hidden="true">Ⅱ</span> Pause';
        updateBoostControl();
        lastTimestamp = 0;
        frameId = window.requestAnimationFrame(frame);
        canvas.focus({ preventScroll: true });
    }

    function finishGame(reason) {
        if (gameState !== 'playing') return;
        finishReason = reason;
        gameState = 'over';
        frameId = 0;
        clearMovement();
        pauseButton.disabled = true;
        updateBoostControl();
        modeButtons.forEach((button) => { button.disabled = false; });
        saveRecords();
        showOverlay('over');
        setMessage('Run complete. Share the challenge if you think a friend can beat you.', 0);
        draw(0);
    }

    function frame(timestamp) {
        frameId = 0;
        if (gameState !== 'playing') return;
        const delta = lastTimestamp ? Math.min((timestamp - lastTimestamp) / 1000, 0.05) : 0;
        lastTimestamp = timestamp;
        update(delta);
        draw(timestamp);
        if (gameState === 'playing') frameId = window.requestAnimationFrame(frame);
    }

    function update(delta) {
        elapsed += delta;
        timeLeft = Math.max(0, RUN_SECONDS - elapsed);
        updateRunProgress();
        const boosting = boostTimer > 0;
        boostTimer = Math.max(0, boostTimer - delta);
        boostCooldown = Math.max(0, boostCooldown - delta);
        updateBoostControl();
        const direction = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
        if (pointerTarget !== null) {
            const pointerDirection = Math.sign(pointerTarget - playerX);
            if (pointerDirection) playerFacing = pointerDirection;
            playerX += (pointerTarget - playerX) * Math.min(1, delta * (boosting ? 22 : 11));
        } else {
            if (direction) playerFacing = direction;
            playerX += direction * (440 + Math.min(elapsed * 2.2, 95)) * delta * (boosting ? 2.15 : 1);
        }
        playerX = Math.max(52, Math.min(WIDTH - 52, playerX));

        const difficulty = Math.floor(elapsed / 12);
        const spawnEvery = Math.max(0.39, 0.82 - difficulty * 0.075);
        spawnClock += delta;
        while (spawnClock >= spawnEvery) {
            spawnClock -= spawnEvery;
            spawnFruit(difficulty);
        }

        for (let index = entities.length - 1; index >= 0; index -= 1) {
            const fruit = entities[index];
            fruit.y += fruit.speed * delta;
            fruit.x += fruit.drift * delta;
            fruit.rotation += fruit.spin * delta;
            if (fruit.x < 38 || fruit.x > WIDTH - 38) fruit.drift *= -1;

            const inCatchZone = fruit.y >= PLAYER_Y - 36 && fruit.y <= PLAYER_Y + 38;
            if (inCatchZone && Math.abs(fruit.x - playerX) < 56) {
                collectFruit(fruit);
                entities.splice(index, 1);
                if (lives <= 0) {
                    finishGame('lives');
                    return;
                }
            } else if (fruit.y > HEIGHT + fruit.radius) {
                entities.splice(index, 1);
            }
        }

        for (let index = particles.length - 1; index >= 0; index -= 1) {
            const particle = particles[index];
            particle.x += particle.vx * delta;
            particle.y += particle.vy * delta;
            particle.vy += 100 * delta;
            particle.life -= delta;
            if (particle.life <= 0) particles.splice(index, 1);
        }
        for (let index = floaters.length - 1; index >= 0; index -= 1) {
            const floater = floaters[index];
            floater.y -= 30 * delta;
            floater.life -= delta;
            if (floater.life <= 0) floaters.splice(index, 1);
        }
        screenShake = Math.max(0, screenShake - delta * 2.8);

        const shownTime = String(Math.max(0, Math.ceil(timeLeft)));
        if (timeValue.firstChild.nodeValue !== shownTime) updateHUD();
        if (lives <= 0) finishGame('lives');
        else if (timeLeft <= 0) finishGame('time');
    }

    function spawnFruit(difficulty) {
        const roll = spawnRandom();
        const type = roll < 0.58 ? 'lemon' : roll < 0.79 ? 'rotten' : roll < 0.91 ? 'gold' : 'mint';
        const radius = type === 'gold' ? 23 : type === 'rotten' ? 26 : type === 'mint' ? 22 : 25;
        entities.push({
            type,
            x: 48 + spawnRandom() * (WIDTH - 96),
            y: -radius - spawnRandom() * 42,
            radius,
            speed: (175 + difficulty * 34 + spawnRandom() * 55) * (type === 'mint' ? 0.92 : 1),
            drift: (spawnRandom() - 0.5) * (38 + difficulty * 5),
            rotation: spawnRandom() * Math.PI * 2,
            spin: (spawnRandom() - 0.5) * 2.4
        });
    }

    function collectFruit(fruit) {
        if (fruit.type === 'lemon') {
            streak += 1;
            const bonus = Math.floor(streak / 5) * 5;
            const points = 10 + bonus;
            score += points;
            burst(fruit.x, fruit.y, ['#ffe878', '#f4d447', '#fff8c8', '#94b45c'], 13);
            addFloater(fruit.x, fruit.y - 12, `+${points}${bonus ? ' STREAK' : ''}`, '#526a43');
            setMessage(streak % 5 === 0 ? `Zesty streak ×${streak}! Bonus points added.` : `Fresh catch +${points}.`);
            playSound('catch');
        } else if (fruit.type === 'gold') {
            score += 50;
            shieldUntil = elapsed + 4.2;
            burst(fruit.x, fruit.y, ['#fff0a0', '#f5d33e', '#fffbe3', '#f4a85d'], 22);
            addFloater(fruit.x, fruit.y - 12, 'GOLDEN +50', '#a17a18');
            setMessage('Golden star! +50 points and a short shield.');
            playSound('gold');
        } else if (fruit.type === 'mint') {
            score += 25;
            const restored = lives < MAX_LIVES;
            lives = Math.min(MAX_LIVES, lives + 1);
            burst(fruit.x, fruit.y, ['#c5ed91', '#83b86d', '#efffc4', '#fff8d2'], 18);
            addFloater(fruit.x, fruit.y - 12, restored ? 'HEART +25' : 'FRESH +25', '#4b8055');
            setMessage(restored ? 'Mint leaf collected. Heart restored, +25 points.' : 'Mint leaf collected. +25 points.');
            playSound('mint');
        } else if (elapsed < shieldUntil) {
            burst(fruit.x, fruit.y, ['#d8f39a', '#f3d54e', '#ffffff'], 15);
            addFloater(fruit.x, fruit.y - 8, 'SHIELDED!', '#476d50');
            setMessage('Shield saved you from the rotten fruit.');
            playSound('shield');
        } else {
            lives -= 1;
            streak = 0;
            screenShake = reduceMotion ? 0 : 0.34;
            burst(fruit.x, fruit.y, ['#dc7964', '#8e615b', '#f6c6a9'], 14);
            addFloater(fruit.x, fruit.y - 8, 'ROTTEN!', '#96594d');
            setMessage(lives === 0 ? 'Oh no—the last heart is gone.' : 'Rotten fruit! Watch your hearts.');
            playSound('rotten');
        }
        updateHUD();
    }

    function addFloater(x, y, text, color) {
        floaters.push({ x, y, text, color, life: 0.95, total: 0.95 });
    }

    function burst(x, y, colors, count) {
        for (let index = 0; index < count; index += 1) {
            const angle = Math.random() * Math.PI * 2;
            const speed = 45 + Math.random() * 190;
            particles.push({
                x,
                y,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed - 35,
                color: colors[Math.floor(Math.random() * colors.length)],
                radius: 2 + Math.random() * 4,
                life: 0.38 + Math.random() * 0.55
            });
        }
    }

    function draw(timestamp) {
        if (!context) return;
        context.save();
        if (screenShake > 0) {
            const shake = screenShake * 12;
            context.translate(Math.sin(timestamp * 0.1) * shake, Math.cos(timestamp * 0.13) * shake * 0.55);
        }
        drawBackground(timestamp);
        entities.forEach(drawFruit);
        particles.forEach(drawParticle);
        floaters.forEach(drawFloater);
        drawPlayer(timestamp);
        context.restore();
    }

    function drawBackground(timestamp) {
        const palette = ZONES[zoneIndex];
        const sky = context.createLinearGradient(0, 0, 0, HEIGHT);
        sky.addColorStop(0, palette.skyTop);
        sky.addColorStop(0.58, palette.skyMiddle);
        sky.addColorStop(1, palette.ground);
        context.fillStyle = sky;
        context.fillRect(0, 0, WIDTH, HEIGHT);

        context.save();
        context.globalAlpha = zoneIndex === 3 ? 0.2 : 0.46;
        for (let index = 0; index < 12; index += 1) {
            const drift = reduceMotion ? 0 : Math.sin(elapsed * 0.24 + index) * 8;
            const x = (index * 103 + drift) % (WIDTH + 100) - 30;
            const y = 52 + ((index * 47) % 206);
            drawCloud(x, y, 0.44 + (index % 3) * 0.11);
        }
        context.restore();

        const sun = context.createRadialGradient(WIDTH * 0.78, HEIGHT * 0.19, 3, WIDTH * 0.78, HEIGHT * 0.19, 150);
        sun.addColorStop(0, palette.orb);
        sun.addColorStop(0.6, palette.orbGlow);
        sun.addColorStop(1, palette.orbFade);
        context.fillStyle = sun;
        context.fillRect(WIDTH * 0.57, 0, WIDTH * 0.42, HEIGHT * 0.48);
        context.beginPath();
        context.arc(WIDTH * 0.78, HEIGHT * 0.19, 49, 0, Math.PI * 2);
        context.fillStyle = palette.orb;
        context.fill();
        if (zoneIndex >= 2) {
            context.save();
            for (let index = 0; index < 28; index += 1) {
                const x = (index * 137 + 41) % WIDTH;
                const y = 25 + ((index * 71) % 255);
                context.globalAlpha = 0.25 + (Math.sin(timestamp * 0.002 + index) + 1) * 0.17;
                context.beginPath();
                context.arc(x, y, index % 4 === 0 ? 2.2 : 1.2, 0, Math.PI * 2);
                context.fillStyle = '#fff9df';
                context.fill();
            }
            context.restore();
        }

        context.beginPath();
        context.moveTo(0, 360);
        context.bezierCurveTo(180, 273, 310, 391, 480, 328);
        context.bezierCurveTo(685, 253, 781, 345, WIDTH, 286);
        context.lineTo(WIDTH, HEIGHT);
        context.lineTo(0, HEIGHT);
        context.closePath();
        context.fillStyle = palette.far;
        context.fill();

        context.beginPath();
        context.moveTo(0, 411);
        context.bezierCurveTo(182, 336, 312, 441, 497, 380);
        context.bezierCurveTo(698, 320, 811, 423, WIDTH, 352);
        context.lineTo(WIDTH, HEIGHT);
        context.lineTo(0, HEIGHT);
        context.closePath();
        context.fillStyle = palette.near;
        context.fill();

        context.fillStyle = 'rgba(73,119,70,.19)';
        for (let index = 0; index < 14; index += 1) {
            const x = index * 75 + 15;
            const y = 404 + Math.sin(index * 2.1) * 20;
            context.beginPath();
            context.ellipse(x, y, 25, 9, -0.3, 0, Math.PI * 2);
            context.fill();
        }

        context.fillStyle = palette.floor;
        context.fillRect(0, HEIGHT - 34, WIDTH, 34);
        context.fillStyle = 'rgba(250,255,225,.2)';
        context.fillRect(0, HEIGHT - 34, WIDTH, 2);
        context.globalAlpha = 0.27;
        for (let x = 20; x < WIDTH; x += 38) {
            context.beginPath();
            context.ellipse(x + ((timestamp / 180) % 38), HEIGHT - 12, 9, 2.5, 0, 0, Math.PI * 2);
            context.fillStyle = zoneIndex === 3 ? '#cce7c9' : '#e9f2cd';
            context.fill();
        }
        context.globalAlpha = 1;
    }

    function drawCloud(x, y, scale) {
        context.save();
        context.translate(x, y);
        context.scale(scale, scale);
        context.fillStyle = 'rgba(255,255,245,.74)';
        context.beginPath();
        context.ellipse(0, 12, 45, 14, 0, 0, Math.PI * 2);
        context.ellipse(-20, 7, 18, 19, 0, 0, Math.PI * 2);
        context.ellipse(2, -1, 23, 24, 0, 0, Math.PI * 2);
        context.ellipse(24, 9, 19, 16, 0, 0, Math.PI * 2);
        context.fill();
        context.restore();
    }

    function drawFruit(fruit) {
        context.save();
        context.translate(fruit.x, fruit.y);
        context.rotate(fruit.rotation);
        if (fruit.type === 'gold') {
            context.shadowColor = 'rgba(255,213,74,.68)';
            context.shadowBlur = 20;
            drawStar(0, 0, fruit.radius, fruit.radius * 0.48, 5);
            context.fillStyle = '#fff3a1';
            context.fill();
            context.shadowBlur = 0;
            context.strokeStyle = '#d4a92c';
            context.lineWidth = 2;
            context.stroke();
        } else if (fruit.type === 'mint') {
            drawMintLeaf(fruit.radius);
        } else if (fruit.type === 'rotten') {
            drawRottenFruit(fruit.radius);
        } else {
            drawLemonShape(fruit.radius * 0.94, fruit.radius * 0.94);
        }
        context.restore();
    }

    function drawLemonShape(rx, ry) {
        const gradient = context.createLinearGradient(-rx, -ry, rx, ry);
        gradient.addColorStop(0, '#fff28b');
        gradient.addColorStop(0.58, '#f4d448');
        gradient.addColorStop(1, '#e8be2e');
        context.beginPath();
        context.moveTo(-rx * 0.53, -ry);
        context.quadraticCurveTo(-rx, -ry, -rx, -ry * 0.52);
        context.lineTo(-rx, -ry * 0.4);
        context.quadraticCurveTo(-rx * 1.05, -ry * 0.28, -rx, -ry * 0.12);
        context.lineTo(-rx, ry * 0.52);
        context.quadraticCurveTo(-rx, ry, -rx * 0.53, ry);
        context.lineTo(rx * 0.53, ry);
        context.quadraticCurveTo(rx, ry, rx, ry * 0.52);
        context.lineTo(rx, -ry * 0.52);
        context.quadraticCurveTo(rx, -ry, rx * 0.53, -ry);
        context.closePath();
        context.closePath();
        context.fillStyle = gradient;
        context.fill();
        context.lineWidth = Math.max(1.4, rx * 0.07);
        context.strokeStyle = 'rgba(176,132,27,.56)';
        context.stroke();
        context.beginPath();
        context.ellipse(-rx * 0.26, -ry * 0.35, rx * 0.29, ry * 0.11, -0.42, 0, Math.PI * 2);
        context.fillStyle = 'rgba(255,255,235,.64)';
        context.fill();
        context.beginPath();
        context.moveTo(rx * 0.08, -ry * 0.91);
        context.quadraticCurveTo(rx * 0.22, -ry * 1.14, rx * 0.5, -ry * 1.08);
        context.quadraticCurveTo(rx * 0.39, -ry * 0.89, rx * 0.08, -ry * 0.91);
        context.fillStyle = '#6f9955';
        context.fill();
        context.fillStyle = 'rgba(172,127,25,.34)';
        [[-0.42, 0.16], [-0.24, 0.58], [0.18, 0.69], [0.45, 0.3], [0.38, -0.33], [-0.08, -0.56]].forEach(([x, y]) => {
            context.beginPath();
            context.arc(x * rx, y * ry, Math.max(0.7, rx * 0.035), 0, Math.PI * 2);
            context.fill();
        });
    }

    function drawMintLeaf(radius) {
        context.save();
        context.rotate(-0.15);
        context.shadowColor = 'rgba(69,130,79,.32)';
        context.shadowBlur = 12;
        const gradient = context.createLinearGradient(-radius, -radius, radius, radius);
        gradient.addColorStop(0, '#dbf29a');
        gradient.addColorStop(0.55, '#8fc778');
        gradient.addColorStop(1, '#5c9b68');
        context.fillStyle = gradient;
        context.strokeStyle = '#4d875a';
        context.lineWidth = 2;
        [-1, 1].forEach((side) => {
            context.beginPath();
            context.moveTo(-2, 4);
            context.quadraticCurveTo(side * radius * 0.18, -radius * 1.05, side * radius, -radius * 0.72);
            context.quadraticCurveTo(side * radius * 0.82, -radius * 0.1, -2, 4);
            context.fill();
            context.stroke();
            context.beginPath();
            context.moveTo(-1, 3);
            context.quadraticCurveTo(side * radius * 0.42, -radius * 0.34, side * radius * 0.82, -radius * 0.67);
            context.strokeStyle = 'rgba(244,255,205,.8)';
            context.lineWidth = 1.5;
            context.stroke();
            context.strokeStyle = '#4d875a';
        });
        context.restore();
    }

    function drawRottenFruit(radius) {
        const gradient = context.createLinearGradient(-radius, -radius, radius, radius);
        gradient.addColorStop(0, '#b96f64');
        gradient.addColorStop(1, '#76544f');
        context.beginPath();
        context.moveTo(-radius * 0.53, -radius);
        context.quadraticCurveTo(-radius, -radius, -radius, -radius * 0.52);
        context.lineTo(-radius, radius * 0.48);
        context.quadraticCurveTo(-radius, radius, -radius * 0.52, radius);
        context.lineTo(radius * 0.52, radius);
        context.quadraticCurveTo(radius, radius, radius, radius * 0.52);
        context.lineTo(radius, -radius * 0.5);
        context.quadraticCurveTo(radius, -radius, radius * 0.52, -radius);
        context.closePath();
        context.fillStyle = gradient;
        context.fill();
        context.lineWidth = 2;
        context.strokeStyle = 'rgba(92,62,54,.52)';
        context.stroke();
        context.fillStyle = 'rgba(72,49,47,.42)';
        [[-12, -11, 5], [-3, -4, 3], [11, -8, 3], [13, 3, 6], [-9, 9, 2.5], [1, 14, 4]].forEach(([x, y, size]) => {
            context.beginPath();
            context.arc(x, y, size, 0, Math.PI * 2);
            context.fill();
        });
        context.beginPath();
        context.moveTo(-3, -radius * 0.7);
        context.quadraticCurveTo(3, -radius * 1.12, 12, -radius * 0.98);
        context.strokeStyle = '#597b46';
        context.lineWidth = 4;
        context.lineCap = 'round';
        context.stroke();
    }

    function drawPlayer(timestamp) {
        const bob = gameState === 'playing' && !reduceMotion ? Math.sin(timestamp * 0.006) * 3 : 0;
        const y = PLAYER_Y + bob;
        context.save();
        context.translate(playerX, y);
        if (elapsed < shieldUntil) {
            context.beginPath();
            context.ellipse(0, 0, 66, 49, 0, 0, Math.PI * 2);
            context.strokeStyle = `rgba(236,247,176,${0.58 + Math.sin(timestamp * 0.012) * 0.2})`;
            context.lineWidth = 4;
            context.stroke();
            context.beginPath();
            context.ellipse(0, 0, 73, 54, 0, 0, Math.PI * 2);
            context.strokeStyle = 'rgba(255,255,239,.32)';
            context.lineWidth = 2;
            context.stroke();
        }
        context.beginPath();
        context.ellipse(0, 28, 48, 9, 0, 0, Math.PI * 2);
        context.fillStyle = 'rgba(51,82,45,.18)';
        context.fill();
        if (boostTimer > 0 && !reduceMotion) {
            context.save();
            context.globalAlpha = Math.min(0.9, boostTimer * 1.5);
            context.strokeStyle = '#fff1a3';
            context.lineWidth = 7;
            context.lineCap = 'round';
            for (let index = 0; index < 3; index += 1) {
                context.beginPath();
                context.moveTo(-playerFacing * 39, -17 + index * 16);
                context.lineTo(-playerFacing * (62 + index * 5), -17 + index * 16);
                context.stroke();
            }
            context.restore();
        }
        context.rotate(playerFacing * (keys.left || keys.right ? 0.055 : 0));
        if (mascotImage.complete && mascotImage.naturalWidth > 0) {
            context.drawImage(mascotImage, -61, -58, 122, 116);
        } else {
            drawLemonShape(43, 30);
        }
        context.restore();
    }

    function drawStar(x, y, outer, inner, points) {
        context.beginPath();
        for (let index = 0; index < points * 2; index += 1) {
            const radius = index % 2 === 0 ? outer : inner;
            const angle = -Math.PI / 2 + index * Math.PI / points;
            const pointX = x + Math.cos(angle) * radius;
            const pointY = y + Math.sin(angle) * radius;
            if (index === 0) context.moveTo(pointX, pointY);
            else context.lineTo(pointX, pointY);
        }
        context.closePath();
    }

    function drawParticle(particle) {
        context.globalAlpha = Math.max(0, particle.life / 0.9);
        context.beginPath();
        context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
        context.fillStyle = particle.color;
        context.fill();
        context.globalAlpha = 1;
    }

    function drawFloater(floater) {
        context.save();
        context.globalAlpha = Math.min(1, floater.life / 0.3);
        context.font = '800 18px "DM Sans", sans-serif';
        context.textAlign = 'center';
        context.lineWidth = 4;
        context.strokeStyle = 'rgba(255,255,244,.8)';
        context.strokeText(floater.text, floater.x, floater.y);
        context.fillStyle = floater.color;
        context.fillText(floater.text, floater.x, floater.y);
        context.restore();
    }

    function getAudioContext() {
        const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
        if (!AudioContextConstructor) return null;
        if (!audioContext) audioContext = new AudioContextConstructor();
        return audioContext;
    }

    function playTone(frequency, duration, type = 'sine', volume = 0.035, delay = 0) {
        if (!soundEnabled) return;
        try {
            const audio = getAudioContext();
            if (!audio) throw new Error('Audio is not supported in this browser.');
            const oscillator = audio.createOscillator();
            const gain = audio.createGain();
            const startAt = audio.currentTime + delay;
            oscillator.type = type;
            oscillator.frequency.setValueAtTime(frequency, startAt);
            gain.gain.setValueAtTime(volume, startAt);
            gain.gain.exponentialRampToValueAtTime(0.001, startAt + duration);
            oscillator.connect(gain);
            gain.connect(audio.destination);
            oscillator.start(startAt);
            oscillator.stop(startAt + duration);
        } catch (error) {
            soundEnabled = false;
            soundButton.setAttribute('aria-pressed', 'false');
            soundButton.innerHTML = '<span aria-hidden="true">♫</span> Sound off';
            setMessage(error.message || 'Sound could not be played in this browser.', 4000);
        }
    }

    function playSound(kind) {
        if (kind === 'catch') {
            playTone(580, 0.09, 'sine', 0.026);
            playTone(830, 0.12, 'sine', 0.02, 0.045);
        } else if (kind === 'gold') {
            playTone(740, 0.15, 'triangle', 0.04);
            playTone(990, 0.2, 'triangle', 0.035, 0.08);
            playTone(1240, 0.25, 'sine', 0.025, 0.16);
        } else if (kind === 'rotten') {
            playTone(190, 0.2, 'sawtooth', 0.028);
        } else if (kind === 'shield') {
            playTone(520, 0.11, 'triangle', 0.025);
        } else if (kind === 'mint') {
            playTone(660, 0.11, 'triangle', 0.028);
            playTone(920, 0.14, 'sine', 0.02, 0.06);
        } else if (kind === 'boost') {
            playTone(360, 0.08, 'sawtooth', 0.018);
            playTone(720, 0.14, 'triangle', 0.025, 0.05);
        }
    }

    function activateBoost() {
        if (gameState !== 'playing' || boostCooldown > 0) return;
        boostTimer = 0.62;
        boostCooldown = 5;
        burst(playerX - playerFacing * 38, PLAYER_Y, ['#fff0a0', '#f4d447', '#fffbe3', '#91b66e'], 16);
        addFloater(playerX, PLAYER_Y - 49, 'ZEST BOOST!', '#647b43');
        setMessage('Boost activated. Cross the grove faster.');
        updateBoostControl();
        playSound('boost');
    }

    function setSound(enabled) {
        soundEnabled = enabled;
        soundButton.setAttribute('aria-pressed', String(enabled));
        soundButton.innerHTML = `<span aria-hidden="true">♫</span> Sound ${enabled ? 'on' : 'off'}`;
        if (enabled) {
            const audio = getAudioContext();
            if (!audio) {
                soundEnabled = false;
                soundButton.setAttribute('aria-pressed', 'false');
                soundButton.innerHTML = '<span aria-hidden="true">♫</span> Sound off';
                setMessage('Sound is not supported in this browser.');
                return;
            }
            if (audio.state === 'suspended') {
                audio.resume().catch((error) => {
                    soundEnabled = false;
                    soundButton.setAttribute('aria-pressed', 'false');
                    soundButton.innerHTML = '<span aria-hidden="true">♫</span> Sound off';
                    setMessage(error.message || 'Sound could not be started.');
                });
            }
            playTone(660, 0.08, 'sine', 0.02);
        }
    }

    async function shareScore() {
        const url = new URL(window.location.href);
        url.search = '';
        url.hash = '';
        url.searchParams.set('mode', selectedMode);
        if (selectedMode === 'daily') url.searchParams.set('day', challengeDate);
        url.searchParams.set('score', String(score));
        const text = selectedMode === 'daily'
            ? `I scored ${formatScore(score)} on Lemon Dash’s ${formatDate(challengeDate)} Daily Challenge. Can you beat me?`
            : `I scored ${formatScore(score)} on Lemon Dash practice. Think you can top it?`;
        try {
            if (navigator.share) {
                await navigator.share({ title: 'Lemon Dash challenge', text, url: url.toString() });
                setMessage('Challenge shared. Let’s see who gets the zest.', 0);
                return;
            }
            await navigator.clipboard.writeText(`${text} ${url.toString()}`);
            setMessage('Challenge copied. Drop it in Discord and call someone out.', 0);
        } catch (error) {
            if (error.name === 'AbortError') return;
            try {
                await navigator.clipboard.writeText(`${text} ${url.toString()}`);
                setMessage('Challenge copied. Drop it in Discord and call someone out.', 0);
            } catch (clipboardError) {
                window.prompt('Copy your Lemon Dash challenge:', `${text} ${url.toString()}`);
            }
        }
    }

    function clearMovement() {
        keys.left = false;
        keys.right = false;
        pointerTarget = null;
    }

    function setPointerTarget(event) {
        const bounds = canvas.getBoundingClientRect();
        pointerTarget = Math.max(52, Math.min(WIDTH - 52, ((event.clientX - bounds.left) / bounds.width) * WIDTH));
    }

    function onKeyDown(event) {
        if (event.target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)) return;
        const key = event.key.toLowerCase();
        if (gameState === 'playing' && key === 'shift' && !event.repeat) {
            event.preventDefault();
            activateBoost();
        } else if (gameState === 'playing' && ['arrowleft', 'arrowright', 'a', 'd'].includes(key)) {
            event.preventDefault();
            if (key === 'arrowleft' || key === 'a') keys.left = true;
            if (key === 'arrowright' || key === 'd') keys.right = true;
        } else if ((event.code === 'Space' || key === ' ') && !event.repeat && !event.target.closest('button, a')) {
            if (gameState === 'playing') {
                event.preventDefault();
                pauseGame();
            } else if (gameState === 'paused') {
                event.preventDefault();
                resumeGame();
            }
        }
    }

    function onKeyUp(event) {
        const key = event.key.toLowerCase();
        if (key === 'arrowleft' || key === 'a') keys.left = false;
        if (key === 'arrowright' || key === 'd') keys.right = false;
    }

    function resizeCanvas() {
        const ratio = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = Math.round(WIDTH * ratio);
        canvas.height = Math.round(HEIGHT * ratio);
        context.setTransform(ratio, 0, 0, ratio, 0, 0);
        draw(0);
    }

    modeButtons.forEach((button) => {
        button.addEventListener('click', () => selectMode(button.dataset.mode));
    });
    [heroStartButton, document.getElementById('dailyStartButton')].forEach((button) => {
        button.addEventListener('click', () => {
            if (gameState === 'playing' || gameState === 'paused') {
                setMessage('Finish or resume your current run before starting a new daily dash.');
                return;
            }
            selectedMode = 'daily';
            updateModeUI();
            document.getElementById('game').scrollIntoView({ behavior: 'smooth', block: 'start' });
            startGame();
        });
    });
    document.getElementById('bottomStartButton').addEventListener('click', () => {
        document.getElementById('game').scrollIntoView({ behavior: 'smooth', block: 'start' });
        startGame();
    });
    overlayPrimary.addEventListener('click', startGame);
    shareButton.addEventListener('click', shareScore);
    pauseButton.addEventListener('click', () => {
        if (gameState === 'playing') pauseGame();
        else if (gameState === 'paused') resumeGame();
    });
    boostButton.addEventListener('click', activateBoost);
    soundButton.addEventListener('click', () => setSound(!soundEnabled));
    canvas.addEventListener('pointerdown', (event) => {
        if (gameState !== 'playing') return;
        setPointerTarget(event);
        canvas.setPointerCapture(event.pointerId);
    });
    canvas.addEventListener('pointermove', (event) => {
        if (gameState === 'playing' && canvas.hasPointerCapture(event.pointerId)) setPointerTarget(event);
    });
    canvas.addEventListener('pointerup', () => { pointerTarget = null; });
    canvas.addEventListener('pointercancel', () => { pointerTarget = null; });
    document.querySelectorAll('.move-button').forEach((button) => {
        const direction = button.dataset.move;
        button.addEventListener('pointerdown', (event) => {
            event.preventDefault();
            if (gameState !== 'playing') return;
            keys[direction] = true;
            button.setPointerCapture(event.pointerId);
        });
        ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((eventName) => {
            button.addEventListener(eventName, () => { keys[direction] = false; });
        });
    });
    document.addEventListener('keydown', onKeyDown, { passive: false });
    document.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearMovement);
    document.addEventListener('visibilitychange', () => {
        if (document.hidden && gameState === 'playing') pauseGame();
    });
    window.addEventListener('resize', resizeCanvas, { passive: true });

    if (!context) {
        overlayCopy.textContent = 'This browser cannot run the game canvas. Try opening Lemon Arcade in a recent browser.';
        overlayPrimary.disabled = true;
        pauseButton.disabled = true;
        return;
    }
    if (sharedDay) challengeDate = sharedDay;
    updateModeUI();
    updateHUD();
    resizeCanvas();
})();
