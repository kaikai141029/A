const Engine = (() => {
  const canvas = document.getElementById('battle-canvas');
  const ctx = canvas.getContext('2d');

  let width = 360;
  let height = 640;

  const MAX_PROJECTILES = 280;
  const MAX_PARTICLES = 180;
  const MAX_TEXTS = 35;

  const projectiles = [];
  const particles = [];
  const floatingTexts = [];

  const fx = {
    shake: 0,
    timeStop: false,
    timeErase: false,
    slowMotionTimer: 0,
    magicCircleAlpha: 0,
    magicCircleColor: '#ff4d00',
    magicCircleRotation: 0
  };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resize);
  resize();

  function getGroundY() {
    return height - 165;
  }

  function spawnText(x, y, text, color = '#ffffff', scale = 1.0) {
    if (floatingTexts.length >= MAX_TEXTS) floatingTexts.shift();
    const label = typeof text === 'number' ? text.toLocaleString('ja-JP') : String(text);
    floatingTexts.push({
      x,
      y,
      vy: -1.4,
      text: label,
      color,
      scale,
      life: 1.0
    });
  }

  function spawnParticles(x, y, color, count = 12, speed = 5) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.7) * speed;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 2 + Math.random() * 4,
        color,
        life: 1.0,
        decay: 0.025 + Math.random() * 0.025
      });
    }
  }

  function spawnProjectile(proj) {
    if (projectiles.length >= MAX_PROJECTILES) projectiles.shift();
    projectiles.push({
      owner: proj.owner || 'p1',
      kind: proj.kind || 'orb',
      x: proj.x,
      y: proj.y,
      vx: proj.vx || 0,
      vy: proj.vy || 0,
      radius: proj.radius || 10,
      damage: proj.damage || 10,
      color: proj.color || '#00a8ff',
      subColor: proj.subColor || '#ffffff',
      life: proj.life || 120,
      frozen: proj.frozen || false,
      homing: proj.homing || false,
      pierce: proj.pierce || false,
      angle: proj.angle || 0,
      hitSet: new Set()
    });
  }

  function triggerMagicCircle(color) {
    fx.magicCircleColor = color;
    fx.magicCircleAlpha = 1.0;
  }

  function triggerShake(amount = 10) {
    fx.shake = Math.max(fx.shake, amount);
  }

  function triggerSlowMotion(seconds = 0.42) {
    fx.slowMotionTimer = seconds;
  }

  function drawWeapon(x, y, facing, rankIdx, element, isSwordMode, weaponId, swingTimer) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);

    const swingAngle = swingTimer > 0 ? Math.sin((1 - swingTimer) * Math.PI) * 1.45 - 0.35 : -0.35;
    ctx.rotate(swingAngle);

    const rankScale = 1.0 + rankIdx * 0.055;
    ctx.scale(rankScale, rankScale);

    ctx.shadowColor = element.color;
    ctx.shadowBlur = 8 + rankIdx * 2.2;

    if (!isSwordMode) {
      ctx.strokeStyle = rankIdx >= 7 ? '#ffd43b' : '#ced4da';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 14);
      ctx.lineTo(0, -34);
      ctx.stroke();

      ctx.strokeStyle = element.subColor;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-10, -30);
      ctx.quadraticCurveTo(0, -42, 10, -30);
      ctx.stroke();

      ctx.fillStyle = element.color;
      ctx.beginPath();
      ctx.arc(0, -38, 6 + rankIdx * 0.35, 0, Math.PI * 2);
      ctx.fill();

      if (rankIdx >= 6) {
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(0, -38, 12 + rankIdx * 0.4, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else {
      const bladeLen = weaponId === 'spear' ? 54 : weaponId === 'dagger' ? 30 : 44;

      ctx.fillStyle = '#2b2d42';
      ctx.fillRect(-2.5, 0, 5, 14);
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(-11, 0);
      ctx.lineTo(0, -4);
      ctx.lineTo(11, 0);
      ctx.lineTo(0, 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = element.subColor;
      ctx.strokeStyle = element.color;
      ctx.lineWidth = 2;

      if (weaponId === 'axe') {
        ctx.fillRect(-2, -bladeLen, 4, bladeLen);
        ctx.fillStyle = element.color;
        ctx.beginPath();
        ctx.moveTo(2, -bladeLen + 4);
        ctx.quadraticCurveTo(22, -bladeLen + 14, 2, -bladeLen + 26);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        const w = weaponId === 'spear' ? 5 : weaponId === 'dagger' ? 4 : 6.5;
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.lineTo(-w * 0.7, -bladeLen + 10);
        ctx.lineTo(0, -bladeLen);
        ctx.lineTo(w * 0.7, -bladeLen + 10);
        ctx.lineTo(w, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      if (rankIdx >= 8) {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(0, -bladeLen * 0.5, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }
  function drawFighter(fighter, element, rankIdx, isSwordMode, weaponId, isKingCrimson) {
    ctx.save();
    if (isKingCrimson) ctx.globalAlpha = 0.45;

    const cx = fighter.x + fighter.w / 2;
    const cy = fighter.y + fighter.h / 2;

    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath();
    ctx.ellipse(cx, getGroundY(), fighter.w * 0.55, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowColor = element.color;
    ctx.shadowBlur = fighter.isBoss ? 22 : 12;
    ctx.fillStyle = fighter.color;
    ctx.beginPath();
    ctx.roundRect(fighter.x, fighter.y, fighter.w, fighter.h, 8);
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    const eyeX = fighter.facing === 1 ? fighter.x + fighter.w - 14 : fighter.x + 6;
    ctx.fillRect(eyeX, fighter.y + 12, 8, 5);

    if (fighter.guarding) {
      ctx.strokeStyle = '#4dabf7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, fighter.h * 0.68, 0, Math.PI * 2);
      ctx.stroke();
    }

    const handX = cx + fighter.facing * 12;
    const handY = cy + 2;
    drawWeapon(handX, handY, fighter.facing, rankIdx, element, isSwordMode, weaponId, fighter.swingTimer);

    ctx.restore();
  }

  function updateAndRender(state, p1, p2, onHitCallback) {
    try {
      let timeScale = 1.0;
      if (fx.slowMotionTimer > 0) {
        fx.slowMotionTimer = Math.max(0, fx.slowMotionTimer - 0.016);
        timeScale = 0.16;
      }

      ctx.save();

      if (fx.shake > 0.2) {
        const sx = (Math.random() - 0.5) * fx.shake;
        const sy = (Math.random() - 0.5) * fx.shake;
        ctx.translate(sx, sy);
        fx.shake *= 0.86;
      } else {
        fx.shake = 0;
      }

      if (fx.timeErase) {
        ctx.fillStyle = '#1f040b';
      } else if (fx.timeStop) {
        ctx.fillStyle = '#12151c';
      } else {
        ctx.fillStyle = '#070913';
      }
      ctx.fillRect(0, 0, width, height);

      const groundY = getGroundY();
      ctx.strokeStyle = fx.timeErase ? 'rgba(255,60,90,0.22)' : 'rgba(90,140,255,0.14)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < width; gx += 48) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, groundY);
        ctx.stroke();
      }

      const grad = ctx.createLinearGradient(0, groundY, 0, height);
      grad.addColorStop(0, '#1c2b4d');
      grad.addColorStop(1, '#060812');
      ctx.fillStyle = grad;
      ctx.fillRect(0, groundY, width, height - groundY);

      ctx.strokeStyle = '#4dabf7';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, groundY);
      ctx.lineTo(width, groundY);
      ctx.stroke();

      if (fx.magicCircleAlpha > 0.01) {
        fx.magicCircleRotation += 0.04;
        fx.magicCircleAlpha *= 0.96;
        ctx.save();
        ctx.translate(p1.x + p1.w / 2, p1.y + p1.h / 2);
        ctx.rotate(fx.magicCircleRotation);
        ctx.globalAlpha = fx.magicCircleAlpha;
        ctx.strokeStyle = fx.magicCircleColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 74, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeRect(-52, -52, 104, 104);
        ctx.restore();
      }

      const p1Elem = ELEMENTS_DATA[state.elementIndex];
      const p2Elem = ELEMENTS_DATA[p2.elementIndex];
      drawFighter(p1, p1Elem, state.rankIndex, state.isSwordMode, state.currentWeaponId, fx.timeErase);
      drawFighter(p2, p2Elem, p2.isBoss ? 10 : 4, false, 'sword', false);

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];

        if (!pr.frozen) {
          if (pr.homing) {
            const target = pr.owner === 'p1' ? p2 : p1;
            const tx = target.x + target.w / 2;
            const ty = target.y + target.h / 2;
            const desired = Math.atan2(ty - pr.y, tx - pr.x);
            const spd = Math.hypot(pr.vx, pr.vy) || 11;
            pr.vx = pr.vx * 0.86 + Math.cos(desired) * spd * 0.14;
            pr.vy = pr.vy * 0.86 + Math.sin(desired) * spd * 0.14;
            pr.angle = Math.atan2(pr.vy, pr.vx);
          }

          pr.x += pr.vx * timeScale;
          pr.y += pr.vy * timeScale;
          pr.life -= timeScale;
        }

        if (pr.life <= 0 || pr.x < -120 || pr.x > width + 120 || pr.y < -120 || pr.y > height + 120) {
          projectiles.splice(i, 1);
          continue;
        }

        ctx.save();
        ctx.translate(pr.x, pr.y);
        ctx.rotate(pr.angle || Math.atan2(pr.vy, pr.vx));
        ctx.shadowColor = pr.color;
        ctx.shadowBlur = 12;

        if (pr.kind === 'beam') {
          ctx.fillStyle = pr.color;
          ctx.fillRect(0, -pr.radius, width, pr.radius * 2);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, -pr.radius * 0.45, width, pr.radius * 0.9);
        } else if (pr.kind === 'sword' || pr.kind === 'knife') {
          ctx.fillStyle = pr.subColor;
          ctx.beginPath();
          ctx.moveTo(14, 0);
          ctx.lineTo(-10, -4);
          ctx.lineTo(-6, 0);
          ctx.lineTo(-10, 4);
          ctx.closePath();
          ctx.fill();
        } else {
          ctx.fillStyle = pr.color;
          ctx.beginPath();
          ctx.arc(0, 0, pr.radius, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = pr.subColor;
          ctx.beginPath();
          ctx.arc(0, 0, pr.radius * 0.48, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();

        if (!pr.frozen) {
          const target = pr.owner === 'p1' ? p2 : p1;
          const hit = pr.kind === 'beam'
            ? (target.x + target.w > pr.x && Math.abs((target.y + target.h / 2) - pr.y) < pr.radius + target.h * 0.5)
            : (pr.x + pr.radius > target.x && pr.x - pr.radius < target.x + target.w &&
               pr.y + pr.radius > target.y && pr.y - pr.radius < target.y + target.h);

          if (hit && !pr.hitSet.has(target)) {
            if (pr.pierce) pr.hitSet.add(target);
            onHitCallback(pr, target);
            if (!pr.pierce) {
              projectiles.splice(i, 1);
            }
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * timeScale;
        pt.y += pt.vy * timeScale;
        pt.life -= pt.decay * timeScale;
        if (pt.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy;
        ft.life -= 0.018;
        if (ft.life <= 0) {
          floatingTexts.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.font = `900 ${Math.round(16 * ft.scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      if (fx.timeStop) {
        ctx.fillStyle = 'rgba(180, 210, 255, 0.12)';
        ctx.fillRect(0, 0, width, height);
      }

      ctx.restore();
    } catch (err) {
      projectiles.length = 0;
      particles.length = 0;
    }
  }

  function releaseFrozenKnives(targetX, targetY) {
    let count = 0;
    for (const pr of projectiles) {
      if (pr.frozen && pr.kind === 'knife') {
        pr.frozen = false;
        const ang = Math.atan2(targetY - pr.y, targetX - pr.x);
        pr.vx = Math.cos(ang) * 22;
        pr.vy = Math.sin(ang) * 22;
        pr.angle = ang;
        count++;
      }
    }
    return count;
  }

  function clearAll() {
    projectiles.length = 0;
    particles.length = 0;
    floatingTexts.length = 0;
    fx.timeStop = false;
    fx.timeErase = false;
    fx.slowMotionTimer = 0;
  }

  return {
    get width() { return width; },
    get height() { return height; },
    getGroundY,
    fx,
    spawnText,
    spawnParticles,
    spawnProjectile,
    triggerMagicCircle,
    triggerShake,
    triggerSlowMotion,
    releaseFrozenKnives,
    clearAll,
    updateAndRender
  };
})();
