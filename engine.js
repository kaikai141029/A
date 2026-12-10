const Engine = (() => {
  const canvas = document.getElementById('battle-canvas');
  const ctx = canvas.getContext('2d');

  let width = 360;
  let height = 640;

  const MAX_PROJECTILES = 340;
  const MAX_PARTICLES = 280;
  const MAX_TEXTS = 40;
  const MAX_RINGS = 35;

  const projectiles = [];
  const particles = [];
  const floatingTexts = [];
  const shockRings = [];
  const bgStars = Array.from({ length: 45 }, () => ({
    x: Math.random(),
    y: Math.random() * 0.7,
    s: 0.6 + Math.random() * 1.8,
    sp: 0.0004 + Math.random() * 0.001
  }));

  const fx = {
    shake: 0,
    timeStop: false,
    timeErase: false,
    slowMotionTimer: 0,
    magicCircleAlpha: 0,
    magicCircleColor: '#ff4d00',
    magicCircleRotation: 0,
    flashAlpha: 0,
    flashColor: '#ffffff',
    activeSpecialWeapon: null,
    time: 0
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
    floatingTexts.push({ x, y, vy: -1.7, text: label, color, scale, life: 1.0 });
  }

  function spawnRing(x, y, color, maxRadius = 90) {
    if (shockRings.length >= MAX_RINGS) shockRings.shift();
    shockRings.push({ x, y, r: 8, maxR: maxRadius, color, life: 1.0 });
  }

  function spawnParticles(x, y, color, count = 20, speed = 7) {
    for (let i = 0; i < count; i++) {
      if (particles.length >= MAX_PARTICLES) particles.shift();
      const angle = Math.random() * Math.PI * 2;
      const spd = (0.3 + Math.random() * 0.85) * speed;
      particles.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        size: 2.5 + Math.random() * 5,
        color,
        life: 1.0,
        decay: 0.022 + Math.random() * 0.025
      });
    }
  }

  function spawnProjectile(proj) {
    if (projectiles.length >= MAX_PROJECTILES) projectiles.shift();
    projectiles.push({
      owner: proj.owner || 'p1',
      kind: proj.kind || 'orb',
      attrId: proj.attrId || 'fire',
      x: proj.x,
      y: proj.y,
      vx: proj.vx || 0,
      vy: proj.vy || 0,
      radius: proj.radius || 14,
      damage: proj.damage || 10,
      color: proj.color || '#00a8ff',
      subColor: proj.subColor || '#ffffff',
      life: proj.life || 110,
      frozen: proj.frozen || false,
      homing: proj.homing || false,
      pierce: proj.pierce || false,
      angle: proj.angle || 0,
      spin: 0,
      trail: [],
      hitSet: new Set()
    });
  }

  function triggerMagicCircle(color) {
    fx.magicCircleColor = color;
    fx.magicCircleAlpha = 1.0;
    fx.flashColor = color;
    fx.flashAlpha = 0.25;
  }

  function triggerShake(amount = 14) {
    fx.shake = Math.max(fx.shake, amount);
  }

  function triggerSlowMotion(seconds = 0.42) {
    fx.slowMotionTimer = seconds;
  }

  function drawEmperorGuns(cx, cy, facing) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(facing, 1);

    const drawGun = (ox, oy, tilt) => {
      ctx.save();
      ctx.translate(ox, oy);
      ctx.rotate(tilt);
      ctx.shadowColor = '#ffd43b';
      ctx.shadowBlur = 20;

      ctx.fillStyle = '#4a2c0a';
      ctx.fillRect(-4, 2, 7, 14);
      ctx.fillStyle = '#ffd43b';
      ctx.fillRect(-2, -5, 28, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(3, -3, 21, 3.5);
      ctx.fillStyle = '#fff9db';
      ctx.beginPath();
      ctx.arc(29, -1, 6 + Math.random() * 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    drawGun(15, -7, -0.08);
    drawGun(9, 8, 0.08);
    ctx.restore();
  }

  function drawMoonlightScythe(cx, cy, facing) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(facing, 1);
    ctx.rotate(0.35);
    ctx.shadowColor = '#00ffff';
    ctx.shadowBlur = 26;

    ctx.strokeStyle = '#e0ffff';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.moveTo(-18, 28);
    ctx.lineTo(28, -50);
    ctx.stroke();

    ctx.fillStyle = '#74c0fc';
    ctx.beginPath();
    ctx.arc(28, -50, 42, -0.6, 2.25);
    ctx.arc(20, -42, 32, 2.15, -0.5, true);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  function drawWeapon(x, y, facing, rankIdx, element, isSwordMode, weaponId, swingTimer) {
    if (fx.activeSpecialWeapon === 'emperor_guns') {
      drawEmperorGuns(x, y, facing);
      return;
    }
    if (fx.activeSpecialWeapon === 'moon_scythe') {
      drawMoonlightScythe(x, y, facing);
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    ctx.scale(facing, 1);

    const swingAngle = swingTimer > 0 ? Math.sin((1 - swingTimer) * Math.PI) * 1.75 - 0.35 : -0.35;
    ctx.rotate(swingAngle);

    const rankScale = 1.08 + rankIdx * 0.07;
    ctx.scale(rankScale, rankScale);
    ctx.shadowColor = element.color;
    ctx.shadowBlur = 14 + rankIdx * 3;

    if (!isSwordMode) {
      ctx.strokeStyle = rankIdx >= 5 ? '#ffd43b' : '#f1f3f5';
      ctx.lineWidth = 3.8;
      ctx.beginPath(); ctx.moveTo(0, 15); ctx.lineTo(0, -38); ctx.stroke();

      ctx.strokeStyle = element.subColor;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-14, -31); ctx.quadraticCurveTo(0, -47, 14, -31); ctx.stroke();

      ctx.fillStyle = element.color;
      ctx.beginPath(); ctx.arc(0, -42, 7 + rankIdx * 0.45, 0, Math.PI * 2); ctx.fill();

      if (rankIdx >= 3) {
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 1.8;
        ctx.beginPath(); ctx.arc(0, -42, 14 + rankIdx * 0.5, 0, Math.PI * 2); ctx.stroke();
      }
      if (rankIdx >= 7) {
        ctx.strokeStyle = element.subColor;
        ctx.strokeRect(-13, -55, 26, 26);
      }
    } else {
      const bladeLen = weaponId === 'spear' ? 60 : weaponId === 'dagger' ? 34 : 50;
      ctx.fillStyle = '#1a1b26';
      ctx.fillRect(-3, 0, 6, 15);

      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(-14, 0); ctx.lineTo(0, -6); ctx.lineTo(14, 0); ctx.lineTo(0, 4);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = element.subColor;
      ctx.strokeStyle = element.color;
      ctx.lineWidth = 2.4;

      if (weaponId === 'axe') {
        ctx.fillRect(-3, -bladeLen, 6, bladeLen);
        ctx.fillStyle = element.color;
        ctx.beginPath();
        ctx.moveTo(2, -bladeLen + 4);
        ctx.quadraticCurveTo(28, -bladeLen + 16, 2, -bladeLen + 32);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      } else {
        const w = weaponId === 'spear' ? 6 : weaponId === 'dagger' ? 5 : 8;
        ctx.beginPath();
        ctx.moveTo(-w, 0);
        ctx.lineTo(-w * 0.7, -bladeLen + 12);
        ctx.lineTo(0, -bladeLen);
        ctx.lineTo(w * 0.7, -bladeLen + 12);
        ctx.lineTo(w, 0);
        ctx.closePath(); ctx.fill(); ctx.stroke();
      }

      if (rankIdx >= 6) {
        ctx.strokeStyle = '#ffd43b';
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(0, -bladeLen * 0.45, 12 + rankIdx * 0.5, 0, Math.PI * 2); ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCharacter(fighter, element, rankIdx, isSwordMode, weaponId, isRival, isKingCrimson) {
    ctx.save();
    if (isKingCrimson) ctx.globalAlpha = 0.42;

    const cx = fighter.x + fighter.w / 2;
    const cy = fighter.y + fighter.h / 2;
    const f = fighter.facing;

    if (fighter.isBoss) {
      const hoverY = Math.sin(fx.time * 3.2) * 8;
      const wingFlap = Math.sin(fx.time * 4.5) * 12;

      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(cx, getGroundY(), 46, 9, 0, 0, Math.PI * 2); ctx.fill();

      ctx.translate(0, hoverY);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(fx.time * 0.9);
      ctx.strokeStyle = element.color;
      ctx.lineWidth = 2.8;
      ctx.shadowColor = element.color;
      ctx.shadowBlur = 22;
      ctx.beginPath(); ctx.arc(0, 0, 64, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeRect(-45, -45, 90, 90);
      ctx.rotate(-fx.time * 1.8);
      ctx.strokeStyle = element.subColor;
      ctx.strokeRect(-36, -36, 72, 72);
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy - 6);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = element.color;
      ctx.globalAlpha = 0.48;
      for (let side of [-1, 1]) {
        for (let wIdx = 0; wIdx < 3; wIdx++) {
          ctx.beginPath();
          ctx.moveTo(0, wIdx * 9);
          ctx.quadraticCurveTo(
            side * (62 + wIdx * 14), -28 + wIdx * 15 + wingFlap,
            side * (86 + wIdx * 12), 12 + wIdx * 18 + wingFlap
          );
          ctx.lineTo(0, 14 + wIdx * 9);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();

      ctx.shadowColor = element.subColor;
      ctx.shadowBlur = 24;
      ctx.fillStyle = '#120822';
      ctx.strokeStyle = element.subColor;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, fighter.y + 12);
      ctx.lineTo(cx + 24, fighter.y + 34);
      ctx.lineTo(cx + 13, fighter.y + fighter.h - 4);
      ctx.lineTo(cx, fighter.y + fighter.h + 8);
      ctx.lineTo(cx - 13, fighter.y + fighter.h - 4);
      ctx.lineTo(cx - 24, fighter.y + 34);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      ctx.fillStyle = element.color;
      ctx.beginPath(); ctx.arc(cx, cy + 2, 9, 0, Math.PI * 2); ctx.fill();

      ctx.fillStyle = '#090414';
      ctx.beginPath(); ctx.arc(cx, fighter.y + 12, 13.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ffd43b';
      ctx.beginPath();
      ctx.moveTo(cx - 10, fighter.y + 4); ctx.lineTo(cx - 24, fighter.y - 18); ctx.lineTo(cx - 3, fighter.y + 2);
      ctx.moveTo(cx + 10, fighter.y + 4); ctx.lineTo(cx + 24, fighter.y - 18); ctx.lineTo(cx + 3, fighter.y + 2);
      ctx.fill();

      ctx.fillStyle = '#ff0055';
      ctx.fillRect(cx - 8, fighter.y + 10, 5, 3.5);
      ctx.fillRect(cx + 3, fighter.y + 10, 5, 3.5);
    } else {
      const mainStroke = isRival ? '#ff3b5c' : element.color;
      const bodyFill = isRival ? '#2b0914' : '#0f172a';
      const capeFill = isRival ? '#590d22' : '#1e293b';
      const eyeColor = isRival ? '#ffd43b' : element.subColor;

      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath(); ctx.ellipse(cx, getGroundY(), fighter.w * 0.65, 7, 0, 0, Math.PI * 2); ctx.fill();

      ctx.strokeStyle = mainStroke;
      ctx.lineWidth = 2.2;
      ctx.beginPath(); ctx.ellipse(cx, getGroundY() - 2, fighter.w * 0.78, 9, 0, 0, Math.PI * 2); ctx.stroke();

      const capeWave = Math.sin(fx.time * 7) * 4;
      ctx.fillStyle = capeFill;
      ctx.beginPath();
      ctx.moveTo(cx, fighter.y + 16);
      ctx.lineTo(cx - f * (fighter.w * 0.9), fighter.y + fighter.h - 4 + capeWave);
      ctx.lineTo(cx - f * 6, fighter.y + fighter.h - 8);
      ctx.closePath(); ctx.fill();

      ctx.shadowColor = mainStroke;
      ctx.shadowBlur = 16;
      ctx.fillStyle = bodyFill;
      ctx.strokeStyle = mainStroke;
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx - 12, fighter.y + 16);
      ctx.lineTo(cx + 12, fighter.y + 16);
      ctx.lineTo(cx + 9, fighter.y + fighter.h - 8);
      ctx.lineTo(cx - 9, fighter.y + fighter.h - 8);
      ctx.closePath(); ctx.fill(); ctx.stroke();

      ctx.fillStyle = bodyFill;
      ctx.beginPath(); ctx.arc(cx, fighter.y + 11, 11.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

      ctx.fillStyle = eyeColor;
      ctx.fillRect(cx + f * 3, fighter.y + 9, 6.5, 3);

      drawWeapon(
        cx + f * 12, cy + 2, f,
        isRival ? 4 : rankIdx,
        element,
        isRival ? false : isSwordMode,
        weaponId,
        fighter.swingTimer
      );
    }
    ctx.restore();
  }
    } else if (pr.kind === 'slash') {
      ctx.rotate(moveAngle);
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 9;
      ctx.beginPath(); ctx.arc(0, 0, pr.radius * 1.5, -1.2, 1.2); ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.5;
      ctx.stroke();
    } else if (pr.kind === 'sword' || pr.kind === 'knife') {
      ctx.rotate(moveAngle);
      ctx.fillStyle = pr.subColor;
      ctx.beginPath();
      ctx.moveTo(20, 0); ctx.lineTo(-14, -5.5); ctx.lineTo(-8, 0); ctx.lineTo(-14, 5.5);
      ctx.closePath(); ctx.fill();
    } else if (pr.attrId === 'thunder' || pr.attrId === 'machine') {
      ctx.rotate(moveAngle);
      ctx.strokeStyle = pr.color;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-24, -7); ctx.lineTo(-6, 8); ctx.lineTo(8, -8); ctx.lineTo(26, 0);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.2; ctx.stroke();
    } else if (pr.attrId === 'ice' || pr.attrId === 'crystal') {
      ctx.rotate(pr.spin);
      ctx.fillStyle = pr.color;
      ctx.beginPath();
      ctx.moveTo(0, -pr.radius * 1.5); ctx.lineTo(pr.radius * 0.9, 0);
      ctx.lineTo(0, pr.radius * 1.5); ctx.lineTo(-pr.radius * 0.9, 0);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    } else if (pr.attrId === 'dark' || pr.attrId === 'gravity' || pr.attrId === 'spacetime') {
      ctx.rotate(pr.spin);
      ctx.fillStyle = '#090514';
      ctx.beginPath(); ctx.arc(0, 0, pr.radius * 0.95, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = pr.color; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.ellipse(0, 0, pr.radius * 1.65, pr.radius * 0.6, 0, 0, Math.PI * 2); ctx.stroke();
    } else if (pr.attrId === 'star' || pr.attrId === 'light' || pr.attrId === 'rainbow') {
      ctx.rotate(pr.spin);
      ctx.fillStyle = pr.subColor;
      ctx.beginPath();
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2;
        ctx.lineTo(Math.cos(a) * pr.radius * 1.7, Math.sin(a) * pr.radius * 1.7);
        ctx.lineTo(Math.cos(a + 0.4) * pr.radius * 0.5, Math.sin(a + 0.4) * pr.radius * 0.5);
      }
      ctx.closePath(); ctx.fill();
    } else {
      ctx.rotate(moveAngle);
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, pr.radius * 1.5);
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.45, pr.subColor);
      grad.addColorStop(1, 'transparent');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(-pr.radius * 0.4, 0, pr.radius * 1.85, pr.radius * 1.05, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  function updateAndRender(state, p1, p2, onHitCallback) {
    try {
      fx.time += 0.016;
      let timeScale = 1.0;
      if (fx.slowMotionTimer > 0) {
        fx.slowMotionTimer = Math.max(0, fx.slowMotionTimer - 0.016);
        timeScale = 0.16;
      }

      ctx.save();

      if (fx.shake > 0.2) {
        ctx.translate((Math.random() - 0.5) * fx.shake, (Math.random() - 0.5) * fx.shake);
        fx.shake *= 0.86;
      } else {
        fx.shake = 0;
      }

      const bgGrad = ctx.createLinearGradient(0, 0, 0, height);
      if (fx.timeErase) {
        bgGrad.addColorStop(0, '#2b030e');
        bgGrad.addColorStop(1, '#0d0104');
      } else if (fx.timeStop) {
        bgGrad.addColorStop(0, '#1b202b');
        bgGrad.addColorStop(1, '#090b10');
      } else {
        bgGrad.addColorStop(0, '#0b132b');
        bgGrad.addColorStop(0.65, '#1c2541');
        bgGrad.addColorStop(1, '#070913');
      }
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, width, height);

      const groundY = getGroundY();
      ctx.fillStyle = '#ffffff';
      for (const st of bgStars) {
        st.x = (st.x + st.sp * timeScale) % 1;
        ctx.globalAlpha = 0.35 + Math.sin(fx.time * 3 + st.x * 10) * 0.25;
        ctx.fillRect(st.x * width, st.y * groundY, st.s, st.s);
      }
      ctx.globalAlpha = 1.0;

      ctx.fillStyle = 'rgba(10, 15, 32, 0.7)';
      ctx.fillRect(width * 0.15, groundY - 140, 34, 140);
      ctx.fillRect(width * 0.78, groundY - 175, 42, 175);

      const gGrad = ctx.createLinearGradient(0, groundY, 0, height);
      gGrad.addColorStop(0, '#1e3a6e');
      gGrad.addColorStop(1, '#050811');
      ctx.fillStyle = gGrad;
      ctx.fillRect(0, groundY, width, height - groundY);

      ctx.strokeStyle = '#4dabf7';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.moveTo(0, groundY); ctx.lineTo(width, groundY); ctx.stroke();

      if (fx.magicCircleAlpha > 0.01) {
        fx.magicCircleRotation += 0.06;
        fx.magicCircleAlpha *= 0.94;
        ctx.save();
        ctx.translate(p1.x + p1.w / 2, p1.y + p1.h / 2);
        ctx.rotate(fx.magicCircleRotation);
        ctx.globalAlpha = fx.magicCircleAlpha;
        ctx.strokeStyle = fx.magicCircleColor;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(0, 0, 82, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeRect(-58, -58, 116, 116);
        ctx.restore();
      }

      const p1Elem = ELEMENTS_DATA[state.elementIndex];
      const p2Elem = ELEMENTS_DATA[p2.elementIndex];
      drawCharacter(p1, p1Elem, state.rankIndex, state.isSwordMode, state.currentWeaponId, false, fx.timeErase);
      drawCharacter(p2, p2Elem, 10, false, 'sword', !p2.isBoss, false);

      for (let i = shockRings.length - 1; i >= 0; i--) {
        const rg = shockRings[i];
        rg.r += (rg.maxR - rg.r) * 0.16 * timeScale;
        rg.life -= 0.045 * timeScale;
        if (rg.life <= 0) { shockRings.splice(i, 1); continue; }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = rg.life;
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      for (let i = projectiles.length - 1; i >= 0; i--) {
        const pr = projectiles[i];

        if (!pr.frozen) {
          if (pr.homing) {
            const target = pr.owner === 'p1' ? p2 : p1;
            const tx = target.x + target.w / 2;
            const ty = target.y + target.h / 2;
            const desired = Math.atan2(ty - pr.y, tx - pr.x);
            const spd = Math.hypot(pr.vx, pr.vy) || 13;
            pr.vx = pr.vx * 0.84 + Math.cos(desired) * spd * 0.16;
            pr.vy = pr.vy * 0.84 + Math.sin(desired) * spd * 0.16;
            pr.angle = Math.atan2(pr.vy, pr.vx);
          }

          pr.x += pr.vx * timeScale;
          pr.y += pr.vy * timeScale;
          pr.life -= timeScale;

          if (pr.trail) {
            pr.trail.push({ x: pr.x, y: pr.y });
            if (pr.trail.length > 7) pr.trail.shift();
          }
        }

        if (pr.life <= 0 || pr.x < -150 || pr.x > width + 150 || pr.y < -220 || pr.y > height + 150) {
          projectiles.splice(i, 1);
          continue;
        }

        drawAttrProjectile(pr);

        if (!pr.frozen) {
          const target = pr.owner === 'p1' ? p2 : p1;
          const hit = pr.kind === 'beam'
            ? (target.x + target.w > pr.x && Math.abs((target.y + target.h / 2) - pr.y) < pr.radius + target.h * 0.55)
            : pr.kind === 'pillar'
            ? (Math.abs((target.x + target.w / 2) - pr.x) < pr.radius + target.w * 0.5)
            : (pr.x + pr.radius > target.x && pr.x - pr.radius < target.x + target.w &&
               pr.y + pr.radius > target.y && pr.y - pr.radius < target.y + target.h);

          if (hit && !pr.hitSet.has(target)) {
            if (pr.pierce) pr.hitSet.add(target);
            onHitCallback(pr, target);
            if (!pr.pierce) projectiles.splice(i, 1);
          }
        }
      }

      for (let i = particles.length - 1; i >= 0; i--) {
        const pt = particles[i];
        pt.x += pt.vx * timeScale;
        pt.y += pt.vy * timeScale;
        pt.life -= pt.decay * timeScale;
        if (pt.life <= 0) { particles.splice(i, 1); continue; }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.max(0, pt.life);
        ctx.fillStyle = pt.color;
        ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      for (let i = floatingTexts.length - 1; i >= 0; i--) {
        const ft = floatingTexts[i];
        ft.y += ft.vy;
        ft.life -= 0.018;
        if (ft.life <= 0) { floatingTexts.splice(i, 1); continue; }
        ctx.save();
        ctx.globalAlpha = Math.min(1, ft.life * 1.4);
        ctx.font = `900 ${Math.round(17 * ft.scale)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 4.5;
        ctx.strokeText(ft.text, ft.x, ft.y);
        ctx.fillStyle = ft.color;
        ctx.fillText(ft.text, ft.x, ft.y);
        ctx.restore();
      }

      if (fx.flashAlpha > 0.01) {
        ctx.fillStyle = fx.flashColor;
        ctx.globalAlpha = fx.flashAlpha;
        ctx.fillRect(0, 0, width, height);
        ctx.globalAlpha = 1.0;
        fx.flashAlpha *= 0.85;
      }

      if (fx.timeStop) {
        ctx.fillStyle = 'rgba(180, 210, 255, 0.15)';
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
        pr.vx = Math.cos(ang) * 24;
        pr.vy = Math.sin(ang) * 24;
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
    shockRings.length = 0;
    fx.timeStop = false;
    fx.timeErase = false;
    fx.slowMotionTimer = 0;
    fx.activeSpecialWeapon = null;
  }

  return {
    get width() { return width; },
    get height() { return height; },
    getGroundY,
    fx,
    spawnText,
    spawnRing,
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
