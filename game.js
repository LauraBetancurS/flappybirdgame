(function(){
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: true });

  const overlay = document.getElementById('overlay');
  const titleTxt = document.getElementById('titleTxt');
  const subtitleTxt = document.getElementById('subtitleTxt');
  const startBtn = document.getElementById('startBtn');

  const scoreEl = document.getElementById('score');
  const restartBtn = document.getElementById('restartBtn');
  const toast = document.getElementById('toast');

  // ===== Settings (EASY) =====
  const GROUND_H = 26;
  const GRAVITY = 0.15;
  const FLAP = -3.6;
  const PIPE_GAP = 220;
  const PIPE_WIDTH = 60;
  const PIPE_SPACING = 350;
  const PIPE_SPEED = 1.3;
  const SAFE_MARGIN = 10;
  const MAX_PIPES_ONSCREEN = 2;

  // Visual settings
  const PIPE_COLOR = '#5a2d82';  // darker purple
  const SKY_TOP = '#f7a1d3';     // pink
  const SKY_MID = '#b56ff0';     // purple
  const SKY_BOT = '#52e0cf';     // teal
  const GROUND_1 = '#2bb89f';
  const GROUND_2 = '#1f9f8a';

  // ===== Small helpers =====
  function showToast(msg){
    toast.textContent = msg;
    toast.classList.add('show');
    setTimeout(()=> toast.classList.remove('show'), 900);
  }
  function rand(min, max){ return Math.random() * (max - min) + min; }

  // ===== World state =====
  let raf = null;
  let running = false;
  let score = 0;
  let bird, pipes, groundY;

  function reset(){
    canvas.width = 360;
    canvas.height = 640;
    groundY = canvas.height - GROUND_H;
    bird = { x: canvas.width * 0.32, y: canvas.height * 0.38, r: 12, vy: 0, alive: true };
    pipes = [];
    score = 0;
    scoreEl.textContent = '0';
    spawnPipe(canvas.width + 40);
    spawnPipe(canvas.width + 40 + PIPE_SPACING);

    // Overlay texts
    titleTxt.textContent = 'Get Ready!';
    subtitleTxt.textContent = 'Tap anywhere to fly through the data tunnels. Easy mode enabled 💫';
    startBtn.textContent = 'Start Game';
  }

  function spawnPipe(x){
    const gapCenter = rand(160, canvas.height - 200);
    pipes.push({
      x,
      topH: Math.max(20, gapCenter - PIPE_GAP/2),
      bottomY: Math.min(groundY, gapCenter + PIPE_GAP/2),
      passed: false
    });
  }

  // ===== Input (robust for Figma embed) =====
  function onPress(e){
    if(e && typeof e.preventDefault === 'function') e.preventDefault(); // avoid iframe scroll/zoom
    if(!running){ start(true); return; }
    bird.vy = FLAP;
  }
  canvas.addEventListener('pointerdown', onPress, { passive:false });
  canvas.addEventListener('touchstart', onPress, { passive:false });
  canvas.addEventListener('mousedown', onPress);

  window.addEventListener('keydown', (e)=>{
    if(e.code === 'Space'){ e.preventDefault(); onPress(e); }
    if(e.key.toLowerCase() === 'r'){ e.preventDefault(); doRestart(true); }
  });
  restartBtn.addEventListener('click', ()=> doRestart(true));
  startBtn.addEventListener('click', ()=>{ if(!running) doRestart(true); });

  // ===== Game flow =====
  function start(firstFlap=false){
    overlay.style.display = 'none';
    overlay.setAttribute('aria-hidden','true');
    running = true;
    last = performance.now();
    if(raf) cancelAnimationFrame(raf);
    raf = requestAnimationFrame(loop);
    if(firstFlap && bird.vy >= 0) bird.vy = FLAP;
  }

  function gameOver(){
    running = false;
    overlay.style.display = 'grid';
    overlay.setAttribute('aria-hidden','false');
    titleTxt.textContent = 'Game Over';
    subtitleTxt.textContent = 'Score: ' + score + ' — Tap Play Again or press ↻';
    startBtn.textContent = 'Play Again';
  }

  function doRestart(autoStart=false){
    reset();
    if(autoStart){ start(); }
    else{
      overlay.style.display = 'grid';
      overlay.setAttribute('aria-hidden','false');
      running = false;
    }
  }

  // ===== Update / Draw =====
  function update(dt){
    // Bird physics
    bird.vy += GRAVITY;
    bird.y += bird.vy;
    if(bird.y < 0 + SAFE_MARGIN){ bird.y = SAFE_MARGIN; bird.vy = 0; }

    // Pipes move / score
    for(const p of pipes){
      p.x -= PIPE_SPEED;
      if(!p.passed && p.x + PIPE_WIDTH < bird.x - bird.r){
        p.passed = true; score++; scoreEl.textContent = String(score);
      }
    }
    if(pipes.length && pipes[0].x + PIPE_WIDTH < -50) pipes.shift();
    while(pipes.length < MAX_PIPES_ONSCREEN){
      const lastX = pipes[pipes.length - 1]?.x ?? canvas.width + 40;
      spawnPipe(Math.max(canvas.width + 40, lastX + PIPE_SPACING));
    }

    // Collision (forgiving)
    const bx = bird.x - bird.r + SAFE_MARGIN;
    const by = bird.y - bird.r + SAFE_MARGIN;
    const bw = bird.r*2 - SAFE_MARGIN*2;
    const bh = bird.r*2 - SAFE_MARGIN*2;
    for(const p of pipes){
      const topRect = { x:p.x, y:0, w:PIPE_WIDTH, h:p.topH };
      const bottomRect = { x:p.x, y:p.bottomY, w:PIPE_WIDTH, h:groundY - p.bottomY };
      if(rectsOverlap(bx,by,bw,bh, topRect.x,topRect.y,topRect.w,topRect.h) ||
         rectsOverlap(bx,by,bw,bh, bottomRect.x,bottomRect.y,bottomRect.w,bottomRect.h)){
        bird.alive = false;
      }
    }
    if(bird.y + bird.r > groundY - 4){ bird.alive = false; }
    if(!bird.alive) gameOver();
  }

  function rectsOverlap(x1,y1,w1,h1,x2,y2,w2,h2){
    return x1 < x2 + w2 && x1 + w1 > x2 && y1 < y2 + h2 && y1 + h1 > y2;
  }

  function draw(){
    // Sky gradient
    const g = ctx.createLinearGradient(0,0,0,canvas.height);
    g.addColorStop(0, SKY_TOP);
    g.addColorStop(0.5, SKY_MID);
    g.addColorStop(1, SKY_BOT);
    ctx.fillStyle = g;
    ctx.fillRect(0,0,canvas.width,canvas.height);

    // Minimal blobs
    drawBlob(70,100, 26); drawBlob(150,160, 20); drawBlob(280,120, 18);

    // Solid darker purple pipes
    ctx.fillStyle = PIPE_COLOR;
    for(const p of pipes){
      roundedRect(p.x, 0, PIPE_WIDTH, p.topH, 8, true);
      const bh = (canvas.height - GROUND_H) - p.bottomY;
      roundedRect(p.x, p.bottomY, PIPE_WIDTH, bh, 8, true);
    }

    // Ground
    const gy = canvas.height - GROUND_H;
    ctx.fillStyle = GROUND_1; ctx.fillRect(0, gy, canvas.width, GROUND_H);
    ctx.fillStyle = GROUND_2; for(let x=0; x<canvas.width; x+=16){ ctx.fillRect(x+2, gy, 8, 3); }

    // Drone
    drawDrone();
  }

  function drawBlob(x,y,r){
    const grd = ctx.createRadialGradient(x,y, r*0.2, x,y, r);
    grd.addColorStop(0, 'rgba(255,255,255,0.85)');
    grd.addColorStop(1, 'rgba(255,255,255,0.10)');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(x,y,r,0,Math.PI*2); ctx.fill();
  }

  function drawDrone(){
    ctx.save();
    ctx.translate(bird.x, bird.y);
    ctx.rotate(Math.min(0.6, Math.max(-0.6, bird.vy * 0.05)));
    roundedRect(-12,-8, 24,16, 6, true, '#7ee2ff');     // body
    ctx.fillStyle = '#0a1222aa';                        // core
    ctx.beginPath(); ctx.arc(0,0,6,0,Math.PI*2); ctx.fill();
    ctx.fillStyle = '#ffffffcc';                        // propellers
    roundedRect(-18,-2, 12,4, 2, true);
    roundedRect(6,-2, 12,4, 2, true);
    ctx.fillStyle = 'rgba(82,224,207,0.7)';             // glow
    ctx.beginPath(); ctx.arc(0,8,3,0,Math.PI*2); ctx.fill();
    ctx.restore();
  }

  function roundedRect(x,y,w,h,r,fill=true,color=null){
    if(color){ ctx.fillStyle = color; }
    ctx.beginPath();
    ctx.moveTo(x+r, y);
    ctx.arcTo(x+w, y, x+w, y+h, r);
    ctx.arcTo(x+w, y+h, x, y+h, r);
    ctx.arcTo(x, y+h, x, y, r);
    ctx.arcTo(x, y, x+w, y, r);
    if(fill) ctx.fill();
  }

  // ===== Main loop =====
  let last = 0;
  function loop(ts=0){
    const dt = Math.min(32, ts - last);
    last = ts;
    update(dt);
    ctx.clearRect(0,0,canvas.width,canvas.height);
    draw();
    if(running) raf = requestAnimationFrame(loop);
  }

  // ===== Init =====
  reset();
  draw();
})();
