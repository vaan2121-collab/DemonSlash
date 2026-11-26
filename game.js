const canvas = document.querySelector('#game');
const ctx = canvas.getContext('2d');
const scoreEl = document.querySelector('#score');
const weaponEl = document.querySelector('#weapon');
const healthBar = document.querySelector('#healthBar');
const message = document.querySelector('#message');
const startButton = document.querySelector('#start');
const music = document.querySelector('#music');

let W = 0, H = 0, dpr = 1;
let running = false, last = 0, score = 0, spawn = 0, fire = 0;
let powerupTimer = 20;
let player, demons = [], bullets = [], drops = [], sparks = [];
let pointer = { x: 0, y: 0, active: false };
const powerupEl = document.querySelector('#powerups');

const weapons = [
  { name: 'ПИСТОЛЕТЫ', damage: 1, rate: .48, speed: 620, count: 2, spread: 0, type: 'bullet', color: '#ffe5a3', hero: 'assets/hero-pistols.png', drop: 'assets/weapon-dual.png' },
  { name: 'УЗИ', damage: 1, rate: .12, speed: 680, count: 2, spread: 0, type: 'bullet', color: '#8fe7ff', hero: 'assets/hero-uzi.png', drop: 'assets/weapon-dual.png' },
  { name: 'ДРОБОВИК', damage: 2, rate: .78, speed: 560, count: 3, spread: .24, type: 'shotgun', color: '#ffb15c', hero: 'assets/hero-shotgun-new.png', drop: 'assets/weapon-shotgun.png' },
  { name: 'БАЗУКА', damage: 5, rate: 1.12, speed: 310, count: 1, spread: 0, extraCount: 3, extraSpread: .16, type: 'rocket', color: '#ff713d', splash: 96, hero: 'assets/hero-bazooka.png', drop: 'assets/weapon-rocket.png' }
];
const heroImages = weapons.map(w => { const image = new Image(); image.src = w.hero; return image; });
const weaponImages = weapons.map(w => { const image = new Image(); image.src = w.drop; return image; });
const rocketImage = new Image();
rocketImage.src = 'assets/rocket.png';
const enemyImages = [1, 2, 3, 4, 5].map(number => {
  const image = new Image();
  image.src = `assets/enemy-${number}.png`;
  return image;
});
let weaponIndex = 0;
let powerups = { speed: 0, damage: 0 };

function resize() {
  dpr = Math.min(devicePixelRatio || 1, 2);
  W = canvas.clientWidth; H = canvas.clientHeight;
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  if (player) player.y = Math.min(player.y, H - 100);
}
addEventListener('resize', resize); resize();

function reset() {
  score = 0; weaponIndex = 0; powerupTimer = 20; powerups = { speed: 0, damage: 0 }; demons = []; bullets = []; drops = []; sparks = [];
  player = { x: W / 2, y: H - 118, hp: 100, maxHp: 100, radius: 28 };
  pointer = { x: player.x, y: player.y, active: false }; updateHud();
}
function start() { reset(); running = true; message.classList.add('hidden'); music.volume = .35; music.play().catch(() => {}); last = performance.now(); requestAnimationFrame(loop); }
startButton.onclick = start;
function updateHud() { scoreEl.textContent = score; weaponEl.textContent = weapons[weaponIndex].name; healthBar.style.width = `${Math.max(0, player.hp)}%`; powerupEl.textContent = `⚡${powerups.speed} · ◆${powerups.damage}`; }

function aimPoint(event) { const rect = canvas.getBoundingClientRect(); pointer.x = event.clientX - rect.left; pointer.y = event.clientY - rect.top; pointer.active = true; }
canvas.addEventListener('pointerdown', event => { canvas.setPointerCapture(event.pointerId); aimPoint(event); });
canvas.addEventListener('pointermove', event => { if (pointer.active) aimPoint(event); });
canvas.addEventListener('pointerup', () => { pointer.active = false; });

function spawnDemon() {
  const types = [
    { color: '#a04cff', hp: 2, speed: 52, size: 17, image: 0, spriteWidth: 48 },
    { color: '#e74e63', hp: 1, speed: 86, size: 14, image: 1, spriteWidth: 43 },
    { color: '#5fd17d', hp: 4, speed: 35, size: 22, image: 2, spriteWidth: 58 },
    { color: '#c64255', hp: 3, speed: 62, size: 18, image: 3, spriteWidth: 50 },
    { color: '#7e4bbf', hp: 3, speed: 70, size: 16, image: 4, spriteWidth: 46 }
  ];
  const type = types[Math.floor(Math.random() * types.length)];
  demons.push({ x: 25 + Math.random() * (W - 50), y: -35, ...type, phase: Math.random() * 6 });
}

function shoot() {
  const weapon = weapons[weaponIndex], baseAngle = -Math.PI / 2;
  const damageMultiplier = 1 + powerups.damage * .25;
  const speedMultiplier = 1 + powerups.speed * .12;

  if (weapon.extraCount) {
    for (let i = 0; i < weapon.extraCount; i++) {
      const extraAngle = baseAngle + (i - (weapon.extraCount - 1) / 2) * weapon.extraSpread;
      const extraSpeed = weapon.speed * 1.9 * speedMultiplier;
      bullets.push({
        x: player.x, y: player.y - 52, vx: Math.cos(extraAngle) * extraSpeed, vy: Math.sin(extraAngle) * extraSpeed,
        damage: 1.5 * damageMultiplier, color: '#ffe5a3', type: 'bullet',
        splash: 0, life: 1.8, angle: extraAngle
      });
    }
  }

  for (let i = 0; i < weapon.count; i++) {
    const offset = weapon.count === 1 ? 0 : (i - (weapon.count - 1) / 2) * weapon.spread;
    const angle = baseAngle + offset;
    const handOffset = weapon.count === 2 ? (i === 0 ? -13 : 13) : 0;
    const damage = weapon.damage * damageMultiplier;
    const speed = weapon.speed * speedMultiplier;
    bullets.push({ x: player.x + handOffset, y: player.y - 52, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, damage, color: weapon.color, type: weapon.type, splash: weapon.splash || 0, life: 2.4, angle });
  }
}

function burst(x, y, color, amount = 7) { for (let i = 0; i < amount; i++) sparks.push({ x, y, vx: (Math.random() - .5) * 150, vy: (Math.random() - .5) * 150, life: .55, color }); }
function explode(x, y, radius, damage) {
  burst(x, y, '#ff8b3d', 28);
  for (let i = demons.length - 1; i >= 0; i--) { const demon = demons[i]; if (Math.hypot(demon.x - x, demon.y - y) <= radius) { demon.hp -= damage; if (demon.hp <= 0) { score += 10; burst(demon.x, demon.y, demon.color, 12); demons.splice(i, 1); } } }
  updateHud();
}

function update(dt) {
  if (pointer.active) { player.x += (pointer.x - player.x) * Math.min(1, dt * 12); player.y += (Math.max(H * .48, pointer.y) - player.y) * Math.min(1, dt * 12); }
  player.x = Math.max(35, Math.min(W - 35, player.x)); player.y = Math.max(H * .45, Math.min(H - 75, player.y));
  spawn -= dt; if (spawn <= 0) { spawnDemon(); spawn = Math.max(.25, .8 - score / 1200); }
  powerupTimer -= dt;
  if (powerupTimer <= 0) { drops.push({ x: 35 + Math.random() * Math.max(1, W - 70), y: -35, kind: 'powerup', powerType: ['speed', 'damage', 'bomb'][Math.floor(Math.random() * 3)], life: 16 }); powerupTimer = 20; }
  fire -= dt; if (fire <= 0) { shoot(); fire = Math.max(.035, weapons[weaponIndex].rate / (1 + powerups.speed * .18)); }
  for (const bullet of bullets) { bullet.x += bullet.vx * dt; bullet.y += bullet.vy * dt; bullet.life -= dt; }
  for (const demon of demons) { demon.y += demon.speed * dt; demon.x += Math.sin(demon.phase + demon.y * .015) * 12 * dt; if (demon.y > H + 30) { demon.y = -40; player.hp -= 9; updateHud(); } }
  for (let i = bullets.length - 1; i >= 0; i--) {
    const bullet = bullets[i]; let hit = false;
    for (let j = demons.length - 1; j >= 0; j--) {
      const demon = demons[j];
      if (Math.hypot(demon.x - bullet.x, demon.y - bullet.y) < demon.size + (bullet.type === 'rocket' ? 13 : 7)) {
        if (bullet.type === 'rocket') explode(bullet.x, bullet.y, bullet.splash, bullet.damage);
        else { demon.hp -= bullet.damage; burst(bullet.x, bullet.y, bullet.color, 3); if (demon.hp <= 0) { score += 10; if (Math.random() < .45) drops.push({ x: demon.x, y: demon.y, weaponIndex: Math.floor(Math.random() * weapons.length), life: 8 }); burst(demon.x, demon.y, demon.color, 14); demons.splice(j, 1); updateHud(); } }
        hit = true; break;
      }
    }
    if (hit || bullet.life <= 0 || bullet.y < -80) { if (bullet.type === 'rocket' && !hit && bullet.life <= 0) explode(bullet.x, bullet.y, bullet.splash, bullet.damage); bullets.splice(i, 1); }
  }
  for (let i = drops.length - 1; i >= 0; i--) {
    const drop = drops[i];
    drop.y += drop.kind === 'powerup' ? 42 * dt : 35 * dt;
    drop.life -= dt;
    if (Math.hypot(drop.x - player.x, drop.y - player.y) < 48) {
      if (drop.kind === 'powerup') {
        if (drop.powerType === 'speed') powerups.speed++;
        if (drop.powerType === 'damage') powerups.damage++;
        if (drop.powerType === 'bomb') { const cleared = demons.length; explode(W / 2, H / 2, Math.max(W, H) * 1.2, 999); score += cleared * 10; }
      } else weaponIndex = drop.weaponIndex;
      drops.splice(i, 1); updateHud();
    } else if (drop.life <= 0) drops.splice(i, 1);
  }
  for (const spark of sparks) { spark.x += spark.vx * dt; spark.y += spark.vy * dt; spark.life -= dt; } sparks = sparks.filter(spark => spark.life > 0);
  if (player.hp <= 0) { running = false; message.classList.remove('hidden'); message.querySelector('h1').textContent = 'ОХОТА ОКОНЧЕНА'; message.querySelector('p').textContent = `Ты набрал ${score} очков. Попробуем ещё раз?`; startButton.textContent = 'ИГРАТЬ СНОВА'; }
}

function draw() { ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#182a25'; ctx.fillRect(0, 0, W, H); drawBackground(); for (const demon of demons) drawDemon(demon); for (const drop of drops) drawDrop(drop); for (const bullet of bullets) drawBullet(bullet); drawPlayer(); for (const spark of sparks) { ctx.globalAlpha = Math.max(0, spark.life * 2); ctx.fillStyle = spark.color; ctx.fillRect(spark.x, spark.y, 4, 4); ctx.globalAlpha = 1; } }
function drawBackground() { ctx.strokeStyle = '#274138'; ctx.lineWidth = 2; for (let y = 0; y < H; y += 48) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); } for (let x = 18; x < W; x += 65) { ctx.fillStyle = '#20372e'; ctx.beginPath(); ctx.arc(x, 70 + (x % 3) * 60, 18, 0, Math.PI * 2); ctx.fill(); } }
function drawPlayer() { if (!player) return; const image = heroImages[weaponIndex]; const width = Math.min(142, W * .33); const height = image.naturalWidth ? width * image.naturalHeight / image.naturalWidth : width * 1.5; if (image.complete && image.naturalWidth) ctx.drawImage(image, player.x - width / 2, player.y - height * .56, width, height); else { ctx.fillStyle = '#b82942'; ctx.beginPath(); ctx.arc(player.x, player.y, 25, 0, Math.PI * 2); ctx.fill(); } }
function drawBullet(bullet) {
  if (bullet.type === 'rocket' && rocketImage.complete && rocketImage.naturalWidth) {
    ctx.save(); ctx.translate(bullet.x, bullet.y); ctx.rotate(-Math.PI / 2); ctx.drawImage(rocketImage, -34, -16, 68, 32); ctx.restore(); return;
  }
  ctx.save(); ctx.translate(bullet.x, bullet.y); ctx.rotate(bullet.angle + Math.PI / 2);
  ctx.fillStyle = bullet.color; ctx.shadowBlur = bullet.type === 'shotgun' ? 15 : 12; ctx.shadowColor = bullet.color;
  if (bullet.type === 'shotgun') { ctx.fillRect(-3, -12, 6, 24); ctx.fillStyle = '#fff1b0'; ctx.fillRect(-2, -8, 4, 13); }
  else { ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill(); }
  ctx.shadowBlur = 0; ctx.restore();
}
function drawDemon(demon) {
  const image = enemyImages[demon.image];
  if (image.complete && image.naturalWidth) {
    const width = demon.spriteWidth;
    const height = width * image.naturalHeight / image.naturalWidth;
    ctx.drawImage(image, demon.x - width / 2, demon.y - height * .52, width, height);
    return;
  }
  ctx.save(); ctx.translate(demon.x, demon.y); ctx.fillStyle = demon.color; ctx.beginPath(); ctx.arc(0, 0, demon.size, 0, Math.PI * 2); ctx.fill(); ctx.fillStyle = '#20151f'; ctx.beginPath(); ctx.moveTo(-demon.size * .65, -demon.size * .5); ctx.lineTo(-demon.size * .35, -demon.size * 1.2); ctx.lineTo(-2, -demon.size * .75); ctx.moveTo(demon.size * .65, -demon.size * .5); ctx.lineTo(demon.size * .35, -demon.size * 1.2); ctx.lineTo(2, -demon.size * .75); ctx.fill(); ctx.fillStyle = '#ffe774'; ctx.fillRect(-demon.size * .45, -3, 6, 5); ctx.fillRect(demon.size * .15, -3, 6, 5); ctx.restore();
}
function drawDrop(drop) {
  ctx.save(); ctx.translate(drop.x, drop.y); ctx.rotate(Math.sin(performance.now() / 500) * .08);
  if (drop.kind === 'powerup') {
    const colors = { speed: '#58e8ff', damage: '#ff6d7c', bomb: '#ffd35a' };
    const symbols = { speed: '⚡', damage: '◆', bomb: '✹' };
    ctx.fillStyle = colors[drop.powerType]; ctx.shadowBlur = 18; ctx.shadowColor = ctx.fillStyle;
    ctx.beginPath(); ctx.arc(0, 0, 17, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0; ctx.fillStyle = '#15232a'; ctx.font = 'bold 20px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(symbols[drop.powerType], 0, 1);
  } else {
    const image = weaponImages[drop.weaponIndex]; ctx.shadowBlur = 16; ctx.shadowColor = weapons[drop.weaponIndex].color;
    if (image.complete && image.naturalWidth) ctx.drawImage(image, -30, -22, 60, 44); else { ctx.fillStyle = weapons[drop.weaponIndex].color; ctx.fillRect(-12, -12, 24, 24); }
  }
  ctx.shadowBlur = 0; ctx.restore();
}
function loop(now) { if (!running) return; const dt = Math.min(.033, (now - last) / 1000); last = now; update(dt); draw(); requestAnimationFrame(loop); }
draw();
