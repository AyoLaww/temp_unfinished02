(() => {
  const canvas = document.getElementById("gameCanvas");
  const startButton = document.getElementById("startButton");
  const modeSelect = document.getElementById("modeSelect");
  const statusMessage = document.getElementById("statusMessage");
  const playerOneScoreEl = document.getElementById("playerOneScore");
  const playerTwoScoreEl = document.getElementById("playerTwoScore");

  if (!canvas) {
    return;
  }

  const ctx = canvas.getContext("2d");

  const state = {
    running: false,
    paused: false,
    mode: modeSelect ? modeSelect.value : "single",
    frameId: null,
    countdownId: null,
  };

  const keys = {
    ArrowUp: false,
    ArrowDown: false,
    KeyW: false,
    KeyS: false,
  };

  const paddles = {
    left: { x: 0, y: 0, width: 12, height: 90, speed: 6 },
    right: { x: 0, y: 0, width: 12, height: 90, speed: 6 },
  };

  const ball = {
    x: canvas.width / 2,
    y: canvas.height / 2,
    vx: 0,
    vy: 0,
    radius: Math.max(Math.round(canvas.width * 0.015), 8),
  };

  const scores = {
    left: 0,
    right: 0,
  };

  let resizeTimer = null;

  function updateStatus(message) {
    if (statusMessage) {
      statusMessage.textContent = message;
    }
  }

  function baseBallSpeed() {
    return Math.max(canvas.width, canvas.height) * 0.0075;
  }

  function configureGeometry() {
    const horizontalOffset = Math.max(canvas.width * 0.05, 24);
    const paddleWidth = Math.max(Math.round(canvas.width * 0.015), 10);
    const paddleHeight = Math.max(Math.round(canvas.height * 0.22), 70);
    const paddleSpeed = Math.max(canvas.height * 0.012, 5.5);

    paddles.left.width = paddleWidth;
    paddles.left.height = paddleHeight;
    paddles.left.x = horizontalOffset;

    paddles.right.width = paddleWidth;
    paddles.right.height = paddleHeight;
    paddles.right.x = canvas.width - horizontalOffset - paddleWidth;

    paddles.left.speed = paddleSpeed;
    paddles.right.speed = paddleSpeed;

    ball.radius = Math.max(Math.round(canvas.width * 0.015), 8);
  }

  function centerElements() {
    paddles.left.y = (canvas.height - paddles.left.height) / 2;
    paddles.right.y = (canvas.height - paddles.right.height) / 2;
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;
  }

  function clamp(value, min, max) {
    return Math.min(Math.max(value, min), max);
  }

  function resizeCanvas() {
    const prevWidth = canvas.width;
    const prevHeight = canvas.height;

    const leftCenterRatio = prevHeight
      ? (paddles.left.y + paddles.left.height / 2) / prevHeight
      : 0.5;
    const rightCenterRatio = prevHeight
      ? (paddles.right.y + paddles.right.height / 2) / prevHeight
      : 0.5;
    const ballXRatio = prevWidth ? ball.x / prevWidth : 0.5;
    const ballYRatio = prevHeight ? ball.y / prevHeight : 0.5;

    let width = Math.min(window.innerWidth - 40, 900);
    if (width < 320) {
      width = Math.max(window.innerWidth - 20, 280);
    }
    width = Math.max(width, 320);

    const aspect = 16 / 9;
    let height = width / aspect;
    const maxHeight = window.innerHeight - 240;

    if (maxHeight > 320 && height > maxHeight) {
      height = maxHeight;
      width = height * aspect;
    }

    canvas.width = Math.round(width);
    canvas.height = Math.round(height);

    configureGeometry();

    paddles.left.y = clamp(
      leftCenterRatio * canvas.height - paddles.left.height / 2,
      0,
      canvas.height - paddles.left.height
    );
    paddles.right.y = clamp(
      rightCenterRatio * canvas.height - paddles.right.height / 2,
      0,
      canvas.height - paddles.right.height
    );

    ball.x = clamp(ballXRatio * canvas.width, ball.radius, canvas.width - ball.radius);
    ball.y = clamp(ballYRatio * canvas.height, ball.radius, canvas.height - ball.radius);
  }

  function updateScoreboard() {
    if (playerOneScoreEl) {
      playerOneScoreEl.textContent = scores.left.toString();
    }
    if (playerTwoScoreEl) {
      playerTwoScoreEl.textContent = scores.right.toString();
    }
  }

  function cancelCountdown() {
    if (state.countdownId) {
      clearTimeout(state.countdownId);
      state.countdownId = null;
    }
  }

  function modeInstruction() {
    if (state.mode === "single") {
      return "Single player: Move the left paddle with W/S or the Arrow keys.";
    }
    return "Two players: Player 1 uses W/S, Player 2 uses the Arrow keys.";
  }

  function resetGame(resetScores = false) {
    cancelCountdown();
    state.running = false;
    state.paused = false;

    if (resetScores) {
      scores.left = 0;
      scores.right = 0;
      updateScoreboard();
    }

    ball.vx = 0;
    ball.vy = 0;
    centerElements();

    if (startButton) {
      startButton.textContent = "Start Game";
    }

    updateStatus(`Press Start to begin. ${modeInstruction()}`);
  }

  function launchBall(direction = Math.random() < 0.5 ? 1 : -1) {
    const speed = baseBallSpeed();
    const angle = Math.random() * (Math.PI / 3) - Math.PI / 6;
    ball.vx = Math.cos(angle) * speed * direction;
    ball.vy = Math.sin(angle) * speed;
  }

  function beginMatch() {
    cancelCountdown();
    scores.left = 0;
    scores.right = 0;
    updateScoreboard();
    centerElements();
    launchBall();

    state.running = true;
    state.paused = false;

    if (startButton) {
      startButton.textContent = "Restart Game";
    }

    updateStatus(modeInstruction());
  }

  function accelerateBall() {
    const currentSpeed = Math.hypot(ball.vx, ball.vy);
    const targetSpeed = Math.min(
      currentSpeed + baseBallSpeed() * 0.12,
      baseBallSpeed() * 2.4
    );
    const factor = currentSpeed === 0 ? 1 : targetSpeed / currentSpeed;

    ball.vx *= factor;
    ball.vy *= factor;
  }

  function updatePaddlesFromInput() {
    const moveLeftUp = keys.KeyW || (state.mode === "single" && keys.ArrowUp);
    const moveLeftDown = keys.KeyS || (state.mode === "single" && keys.ArrowDown);

    if (moveLeftUp && !moveLeftDown) {
      paddles.left.y -= paddles.left.speed;
    } else if (moveLeftDown && !moveLeftUp) {
      paddles.left.y += paddles.left.speed;
    }

    paddles.left.y = clamp(paddles.left.y, 0, canvas.height - paddles.left.height);

    if (state.mode === "two") {
      const moveRightUp = keys.ArrowUp;
      const moveRightDown = keys.ArrowDown;

      if (moveRightUp && !moveRightDown) {
        paddles.right.y -= paddles.right.speed;
      } else if (moveRightDown && !moveRightUp) {
        paddles.right.y += paddles.right.speed;
      }

      paddles.right.y = clamp(
        paddles.right.y,
        0,
        canvas.height - paddles.right.height
      );
    } else {
      moveAIPaddle();
    }
  }

  function moveAIPaddle() {
    const paddleCenter = paddles.right.y + paddles.right.height / 2;
    const targetCenter = ball.vx > 0 ? ball.y : canvas.height / 2;
    const distance = targetCenter - paddleCenter;

    if (Math.abs(distance) <= 2) {
      return;
    }

    const aiBaseSpeed = paddles.right.speed * 0.85;
    const dynamicBoost = Math.min(Math.abs(ball.vx) * 0.4, paddles.right.speed * 0.7);
    const aiSpeed = aiBaseSpeed + dynamicBoost;
    const movement = clamp(distance, -aiSpeed, aiSpeed);

    paddles.right.y = clamp(
      paddles.right.y + movement,
      0,
      canvas.height - paddles.right.height
    );
  }

  function resolvePaddleCollision(paddle, isLeft) {
    const relativeIntersectY = ball.y - (paddle.y + paddle.height / 2);
    const normalized = clamp(relativeIntersectY / (paddle.height / 2), -1, 1);
    const maxBounceAngle = Math.PI / 3;
    const bounceAngle = normalized * maxBounceAngle;
    const direction = isLeft ? 1 : -1;
    const speed = Math.max(Math.hypot(ball.vx, ball.vy), baseBallSpeed());

    ball.vx = Math.cos(bounceAngle) * speed * direction;
    ball.vy = Math.sin(bounceAngle) * speed;

    ball.x = isLeft
      ? paddle.x + paddle.width + ball.radius
      : paddle.x - ball.radius;

    accelerateBall();
  }

  function awardPoint(player) {
    if (player === "left") {
      scores.left += 1;
    } else {
      scores.right += 1;
    }

    updateScoreboard();
    state.paused = true;

    ball.vx = 0;
    ball.vy = 0;
    ball.x = canvas.width / 2;
    ball.y = canvas.height / 2;

    const scorerLabel =
      player === "left"
        ? "Player 1 scores!"
        : state.mode === "single"
        ? "AI scores!"
        : "Player 2 scores!";

    updateStatus(`${scorerLabel} Preparing next serve...`);

    const serveDirection = player === "left" ? -1 : 1;

    cancelCountdown();
    state.countdownId = window.setTimeout(() => {
      launchBall(serveDirection);
      state.paused = false;
      state.countdownId = null;
      updateStatus(modeInstruction());
    }, 900);
  }

  function updateBall() {
    ball.x += ball.vx;
    ball.y += ball.vy;

    if (ball.y - ball.radius <= 0) {
      ball.y = ball.radius;
      ball.vy *= -1;
    } else if (ball.y + ball.radius >= canvas.height) {
      ball.y = canvas.height - ball.radius;
      ball.vy *= -1;
    }

    if (
      ball.vx < 0 &&
      ball.x - ball.radius <= paddles.left.x + paddles.left.width &&
      ball.y + ball.radius >= paddles.left.y &&
      ball.y - ball.radius <= paddles.left.y + paddles.left.height
    ) {
      resolvePaddleCollision(paddles.left, true);
    } else if (
      ball.vx > 0 &&
      ball.x + ball.radius >= paddles.right.x &&
      ball.y + ball.radius >= paddles.right.y &&
      ball.y - ball.radius <= paddles.right.y + paddles.right.height
    ) {
      resolvePaddleCollision(paddles.right, false);
    }

    if (ball.x + ball.radius < 0) {
      awardPoint("right");
    } else if (ball.x - ball.radius > canvas.width) {
      awardPoint("left");
    }
  }

  function draw() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const gradient = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    gradient.addColorStop(0, "#0b1f33");
    gradient.addColorStop(1, "#04101f");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
    ctx.lineWidth = Math.max(2, canvas.width * 0.003);
    ctx.setLineDash([canvas.height * 0.04, canvas.height * 0.03]);
    ctx.beginPath();
    ctx.moveTo(canvas.width / 2, 0);
    ctx.lineTo(canvas.width / 2, canvas.height);
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = "#f1faee";
    ctx.fillRect(
      paddles.left.x,
      paddles.left.y,
      paddles.left.width,
      paddles.left.height
    );
    ctx.fillRect(
      paddles.right.x,
      paddles.right.y,
      paddles.right.width,
      paddles.right.height
    );

    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
    ctx.fillStyle = "#ffb703";
    ctx.fill();
    ctx.closePath();

    if (!state.running) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.7)";
      ctx.font = `600 ${Math.round(canvas.width * 0.04)}px "Poppins", sans-serif`;
      ctx.textAlign = "center";
      ctx.fillText("Press Start to Play", canvas.width / 2, canvas.height / 2 + 16);
    }
  }

  function gameLoop() {
    if (state.running) {
      updatePaddlesFromInput();

      if (!state.paused) {
        updateBall();
      }
    }

    draw();
    state.frameId = window.requestAnimationFrame(gameLoop);
  }

  document.addEventListener("keydown", (event) => {
    if (["ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(event.code)) {
      keys[event.code] = true;
      event.preventDefault();
    }

    if (event.code === "Space" && !state.running) {
      beginMatch();
    }
  });

  document.addEventListener("keyup", (event) => {
    if (["ArrowUp", "ArrowDown", "KeyW", "KeyS"].includes(event.code)) {
      keys[event.code] = false;
      event.preventDefault();
    }
  });

  window.addEventListener("blur", () => {
    keys.ArrowUp = false;
    keys.ArrowDown = false;
    keys.KeyW = false;
    keys.KeyS = false;
  });

  if (startButton) {
    startButton.addEventListener("click", () => {
      beginMatch();
    });
  }

  if (modeSelect) {
    modeSelect.addEventListener("change", (event) => {
      state.mode = event.target.value;
      resetGame(true);
    });
  }

  window.addEventListener("resize", () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const ballWasMoving = Math.hypot(ball.vx, ball.vy) > 0;
      resizeCanvas();

      if (!state.running || !ballWasMoving) {
        ball.vx = 0;
        ball.vy = 0;
        ball.x = canvas.width / 2;
        ball.y = canvas.height / 2;
      }
    }, 100);
  });

  resizeCanvas();
  resetGame(true);
  gameLoop();
})();
