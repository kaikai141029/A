(() => {
  const state = {
    inBattle: false,
    mode: '1v1_cpu',
    round: 1,
    bossIndex: 0,
    towerFloor: 1,
    towerUnlocked: false,
    level: 1,
    elementIndex: 0,
    rankIndex: 0,
    isSwordMode: false,
    currentWeaponId: 'sword',
    adminUnlocked: false,
    godMode: false,
    noCooldown: false,
    cooldown: 0,
    timeStopTimer: 0,
    timeEraseTimer: 0,
    emperorTimer: 0,
    emperorBulletsLeft: 0
  };

  const p1 = {
    x: 70, y: 200, vx: 0, vy: 0, w: 36, h: 56,
    hp: 100, maxHp: 100, facing: 1, guarding: false,
    swingTimer: 0, color: '#339af0', isBoss: false
  };

  const p2 = {
    x: 250, y: 200, vx: 0, vy: 0, w: 38, h: 58,
    hp: 100, maxHp: 100, facing: -1, guarding: false,
    swingTimer: 0, color: '#f03e3e', isBoss: false,
    elementIndex: 0, aiTimer: 0
  };

  const keys = { left: false, right: false };

  const homeScreen = document.getElementById('home-screen');
  const elSelect = document.getElementById('select-element');
  const rankSelect = document.getElementById('select-rank');
  const bossSelect = document.getElementById('adm-boss-select');
  const btnWeaponMode = document.getElementById('btn-weapon-mode');
  const btnThrowKnife = document.getElementById('btn-throw-knife');

  function initSelectors() {
    ELEMENTS_DATA.forEach((el, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = `${idx + 1}. ${el.name}属性`;
      elSelect.appendChild(opt);
    });

    RANKS.forEach((rk, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = `ランク ${rk}`;
      rankSelect.appendChild(opt);
    });

    BOSS_ROSTER.forEach((b, idx) => {
      const opt = document.createElement('option');
      opt.value = idx;
      opt.textContent = `No.${b.id} ${b.name} (HP:${b.maxHp.toLocaleString()})`;
      bossSelect.appendChild(opt);
    });
  }

  function rollMagicSword() {
    const r = Math.random() * 100;
    let acc = 0;
    for (const w of MAGIC_SWORDS) {
      acc += w.weight;
      if (r < acc) return w;
    }
    return MAGIC_SWORDS[0];
  }

  function getCurrentSkillInfo() {
    const elem = ELEMENTS_DATA[state.elementIndex];
    const baseName = elem.skills[state.rankIndex];
    if (!state.isSwordMode) {
      return { name: baseName, powerMult: 1.0, weaponLabel: '魔法' };
    }
    const wObj = MAGIC_SWORDS.find(w => w.id === state.currentWeaponId) || MAGIC_SWORDS[0];
    return {
      name: `${baseName}・${wObj.name}`,
      powerMult: wObj.powerMult,
      weaponLabel: wObj.label
    };
  }
  function updateUI() {
    const elem = ELEMENTS_DATA[state.elementIndex];
    const rk = RANKS[state.rankIndex];
    const info = getCurrentSkillInfo();

    document.getElementById('p1-name').textContent = `PLAYER (Lv.${state.level})`;
    const modeBadge = document.getElementById('p1-mode-badge');
    modeBadge.textContent = state.isSwordMode ? `魔剣モード(${info.weaponLabel})` : '魔法モード';
    modeBadge.className = `badge ${state.isSwordMode ? 'sword' : 'magic'}`;

    document.getElementById('p1-hp-bar').style.width = `${Math.max(0, (p1.hp / p1.maxHp) * 100)}%`;
    document.getElementById('p1-hp-text').textContent = state.godMode
      ? `∞ / ${p1.maxHp.toLocaleString()} (無敵)`
      : `${Math.ceil(p1.hp).toLocaleString()} / ${p1.maxHp.toLocaleString()}`;

    const p2Elem = ELEMENTS_DATA[p2.elementIndex];
    document.getElementById('p2-element-badge').textContent = `${p2Elem.name}属性`;
    document.getElementById('p2-hp-bar').style.width = `${Math.max(0, (p2.hp / p2.maxHp) * 100)}%`;
    document.getElementById('p2-hp-text').textContent = `${Math.ceil(p2.hp).toLocaleString()} / ${p2.maxHp.toLocaleString()}`;

    document.getElementById('current-skill-name').textContent = info.name;
    document.getElementById('current-skill-meta').textContent = `[${elem.name} / ${rk}ランク / ${info.weaponLabel}]`;

    btnWeaponMode.classList.add('unlocked');
    btnWeaponMode.textContent = state.isSwordMode ? '⚔️ 魔剣モード中 (切替)' : '🔮 魔法モード中 (切替)';

    document.getElementById('home-style-magic').classList.toggle('active', !state.isSwordMode);
    document.getElementById('home-style-sword').classList.toggle('active', state.isSwordMode);

    const homeTowerBtn = document.getElementById('home-btn-tower');
    if (state.towerUnlocked || state.adminUnlocked) {
      homeTowerBtn.disabled = false;
      homeTowerBtn.innerHTML = `🗼 無限タワー (現在: ${state.towerFloor}階)<small>エンドレス階層踏破モード</small>`;
    }
  }

  function showCutin(title, tag = 'SPECIAL OVERRIDE') {
    const overlay = document.getElementById('cutin-overlay');
    document.getElementById('cutin-title').textContent = title;
    document.getElementById('cutin-tag').textContent = tag;
    overlay.classList.remove('hidden');
    clearTimeout(overlay._tid);
    overlay._tid = setTimeout(() => overlay.classList.add('hidden'), 1200);
  }

  function setupStage() {
    Engine.clearAll();
    keys.left = false;
    keys.right = false;
    state.cooldown = 0.25;

    const groundY = Engine.getGroundY();
    p1.x = 55;
    p1.y = groundY - p1.h;
    p1.vx = 0; p1.vy = 0;
    p1.hp = p1.maxHp;

    state.timeStopTimer = 0;
    state.timeEraseTimer = 0;
    state.emperorBulletsLeft = 0;
    btnThrowKnife.classList.add('hidden');

    if (state.mode === '1v1_cpu' || state.mode === '1v1_pvp') {
      p2.isBoss = false;
      p2.w = 38; p2.h = 58;
      p2.maxHp = 100;
      p2.hp = 100;
      p2.elementIndex = Math.floor(Math.random() * ELEMENTS_DATA.length);
      p2.y = groundY - p2.h;
      document.getElementById('p2-name').textContent = state.mode === '1v1_pvp' ? '2P RIVAL' : 'CPU RIVAL';
      document.getElementById('mode-display').textContent = state.mode === '1v1_pvp' ? '1v1 (2P対戦)' : '1v1 (VS CPU)';
      document.getElementById('stage-display').textContent = `ROUND ${state.round}`;
    } else if (state.mode === 'boss_rush') {
      const boss = BOSS_ROSTER[state.bossIndex];
      p2.isBoss = true;
      p2.w = 72; p2.h = 94;
      p2.maxHp = boss.maxHp;
      p2.hp = boss.maxHp;
      p2.elementIndex = boss.elementIndex;
      p2.y = groundY - p2.h - 65;
      document.getElementById('p2-name').textContent = boss.name;
      document.getElementById('mode-display').textContent = 'ボスラッシュ';
      document.getElementById('stage-display').textContent = `BOSS ${boss.id} / 13`;
    } else if (state.mode === 'infinite_tower') {
      const floorHp = 35000000 + (state.towerFloor - 1) * 3000000;
      p2.isBoss = true;
      p2.w = 76; p2.h = 98;
      p2.maxHp = floorHp;
      p2.hp = floorHp;
      p2.elementIndex = (state.towerFloor * 3) % ELEMENTS_DATA.length;
      p2.y = groundY - p2.h - 70;
      document.getElementById('p2-name').textContent = `タワー守護神・第${state.towerFloor}層`;
      document.getElementById('mode-display').textContent = '無限タワー';
      document.getElementById('stage-display').textContent = `FLOOR ${state.towerFloor}`;
    }

    p2.x = Engine.width - p2.w - 50;
    p2.vx = 0; p2.vy = 0;
    p2.aiTimer = 0;
    updateUI();
  }

  function handleCommandInput() {
    const input = document.getElementById('skill-command-input');
    const raw = input.value.trim();
    if (!raw) return;

    const normalized = raw.toLowerCase().replace(/\s+/g, '');

    if (normalized === 'admin' || normalized === 'アドミン') {
      state.adminUnlocked = true;
      document.getElementById('btn-toggle-admin').classList.remove('hidden');
      document.getElementById('admin-panel').classList.remove('hidden');
      showCutin('ADMIN権限が解放されました', 'SYSTEM OVERRIDE');
      input.value = '';
      updateUI();
      return;
    }

    for (const key of Object.keys(SPECIAL_SKILLS)) {
      const sp = SPECIAL_SKILLS[key];
      const matched = sp.aliases.some(alias =>
        normalized.includes(alias.toLowerCase().replace(/\s+/g, ''))
      );
      if (matched) {
        triggerSpecialSkill(key);
        input.value = '';
        return;
      }
    }

    const foundEl = ELEMENTS_DATA.findIndex(e => normalized.includes(e.name));
    if (foundEl !== -1) {
      state.elementIndex = foundEl;
      elSelect.value = foundEl;
      updateUI();
      Engine.spawnText(p1.x + 20, p1.y - 20, `${ELEMENTS_DATA[foundEl].name}属性に切替！`, ELEMENTS_DATA[foundEl].color);
    } else {
      Engine.spawnText(p1.x + 20, p1.y - 20, '該当コマンドなし', '#ff6b6b');
    }
    input.value = '';
  }

  function calcSkillDamage(baseMult = 1.0) {
    const modeScale = (state.mode === '1v1_cpu' || state.mode === '1v1_pvp') ? 1 : 95000;
    const rankFactor = 12 + Math.pow(state.rankIndex + 1, 2.35) * 9;
    const lvFactor = 1 + state.level * 0.14;
    return Math.floor(rankFactor * lvFactor * baseMult * modeScale);
  }

  // ランク(G〜EX)と魔剣(剣・槍・斧・ダガー)で出し方・軌道・規模が劇的に変わる！
  function triggerAttack(ignoreCd = false) {
    if (!state.inBattle && !ignoreCd) return;
    if (!ignoreCd && !state.noCooldown && state.cooldown > 0) return;
    state.cooldown = state.noCooldown ? 0 : 0.35;
    p1.swingTimer = 1.0;

    if ((state.mode === '1v1_cpu' || state.mode === '1v1_pvp') && !ignoreCd && Math.random() < 0.01) {
      const keysList = Object.keys(SPECIAL_SKILLS);
      triggerSpecialSkill(keysList[Math.floor(Math.random() * keysList.length)]);
      return;
    }

    if (state.isSwordMode) {
      state.currentWeaponId = rollMagicSword().id;
    }

    const elem = ELEMENTS_DATA[state.elementIndex];
    const info = getCurrentSkillInfo();
    const r = state.rankIndex; // 0(G) 〜 10(EX)
    updateUI();

    Engine.spawnText(p1.x + p1.w / 2, p1.y - 26, info.name, elem.subColor, 1.05 + r * 0.04);
    Engine.triggerMagicCircle(elem.color);
    Engine.spawnRing(p1.x + p1.w / 2, p1.y + p1.h / 2, elem.color, 65 + r * 14);
    if (r >= 6) Engine.triggerShake(6 + r * 1.4);

    const totalDmg = calcSkillDamage(info.powerMult);
    const sx = p1.x + p1.w / 2;
    const sy = p1.y + p1.h / 2;
    const tx = p2.x + p2.w / 2;
    const ty = p2.y + p2.h / 2;

    if (state.isSwordMode) {
      // 【魔剣モード】武器種によって技の性質が完全変化！
      if (state.currentWeaponId === 'sword') {
        // 剣：巨大三日月斬撃波連射
        const waves = 1 + Math.floor(r / 3);
        for (let i = 0; i < waves; i++) {
          Engine.spawnProjectile({
            owner: 'p1', kind: 'slash', attrId: elem.id,
            x: sx + i * 18 * p1.facing, y: sy - i * 8,
            vx: (13 + r * 0.7) * p1.facing, vy: 0,
            radius: 18 + r * 3.2, damage: Math.floor(totalDmg / waves),
            color: elem.color, subColor: elem.subColor, pierce: r >= 5, life: 95
          });
        }
      } else if (state.currentWeaponId === 'spear') {
        // 槍：超高速・貫通光速ランス＋極太閃光
        Engine.spawnProjectile({
          owner: 'p1', kind: 'beam', attrId: elem.id,
          x: sx, y: sy, vx: 22 * p1.facing, vy: 0,
          radius: 14 + r * 2.5, damage: totalDmg,
          color: elem.color, subColor: '#ffffff', pierce: true, life: 32
        });
      } else if (state.currentWeaponId === 'axe') {
        // 斧：敵の足元から巨大なエネルギー衝撃柱が連続噴出！
        const pillars = 2 + Math.floor(r / 2);
        for (let i = 0; i < pillars; i++) {
          Engine.spawnProjectile({
            owner: 'p1', kind: 'pillar', attrId: elem.id,
            x: tx + (i - (pillars - 1) / 2) * 38, y: Engine.getGroundY(),
            vx: 0, vy: 0, radius: 16 + r * 1.8, damage: Math.floor(totalDmg / pillars),
            color: elem.color, subColor: elem.subColor, pierce: true, life: 38
          });
        }
      } else {
        // ダガー：敵を執拗に追尾する光の短剣乱舞
        const daggers = 4 + r;
        for (let i = 0; i < daggers; i++) {
          const ang = (Math.random() - 0.5) * 2.2;
          Engine.spawnProjectile({
            owner: 'p1', kind: 'sword', attrId: elem.id,
            x: sx, y: sy, vx: Math.cos(ang) * 13 * p1.facing, vy: Math.sin(ang) * 13,
            radius: 10 + r, damage: Math.floor(totalDmg / daggers),
            color: elem.color, subColor: '#ffffff', homing: true, life: 120
          });
        }
      }
    } else {
      // 【魔法モード】ランク(G→EX)で攻撃形態が4段階に進化！
      const shotCount = 2 + Math.floor(r * 0.7);
      for (let i = 0; i < shotCount; i++) {
        const spread = (i - (shotCount - 1) / 2) * 0.14;
        const spd = 11 + r * 0.6;
        Engine.spawnProjectile({
          owner: 'p1', kind: 'orb', attrId: elem.id,
          x: sx, y: sy, vx: Math.cos(spread) * spd * p1.facing, vy: Math.sin(spread) * spd,
          radius: 11 + r * 2.2, damage: Math.floor(totalDmg * 0.5 / shotCount),
          color: elem.color, subColor: elem.subColor, life: 100
        });
      }
      // Dランク以上：上空からのメテオ・落雷・氷柱の雨（空爆）が追加！
      if (r >= 3) {
        const meteors = 2 + Math.floor(r * 0.6);
        for (let m = 0; m < meteors; m++) {
          Engine.spawnProjectile({
            owner: 'p1', kind: 'orb', attrId: elem.id,
            x: tx + (Math.random() - 0.5) * 140, y: -30 - m * 35,
            vx: (Math.random() - 0.5) * 2, vy: 14 + r * 0.5,
            radius: 14 + r * 2, damage: Math.floor(totalDmg * 0.3 / meteors),
            color: elem.color, subColor: '#ffffff', life: 90
          });
        }
      }
      // Aランク以上：画面を貫く極太属性レーザービームが同時発射！
      if (r >= 6) {
        Engine.spawnProjectile({
          owner: 'p1', kind: 'beam', attrId: elem.id,
          x: sx, y: sy, vx: 20 * p1.facing, vy: 0,
          radius: 22 + (r - 6) * 10, damage: Math.floor(totalDmg * 0.4),
          color: elem.color, subColor: elem.subColor, pierce: true, life: 36
        });
      }
    }
    Engine.spawnParticles(sx, sy, elem.color, 18 + r * 3, 7);
  }
  function triggerSpecialSkill(key) {
    const sp = SPECIAL_SKILLS[key];
    if (!sp) return;

    const modeScale = (state.mode === '1v1_cpu' || state.mode === '1v1_pvp') ? 1 : 400000;

    if (key === 'sword_magic') {
      showCutin(sp.name, sp.tag);
      Engine.triggerMagicCircle('#ff007f');
      Engine.triggerShake(20);
      Engine.spawnRing(p1.x + p1.w / 2, p1.y + p1.h / 2, '#00f2fe', 160);

      for (let i = 0; i < 48; i++) {
        const angle = (Math.PI * 2 * i) / 48;
        const sx = p1.x + p1.w / 2 + Math.cos(angle) * 76;
        const sy = p1.y + p1.h / 2 + Math.sin(angle) * 76;
        const toTarget = Math.atan2((p2.y + p2.h / 2) - sy, (p2.x + p2.w / 2) - sx);
        Engine.spawnProjectile({
          owner: 'p1', kind: 'sword', attrId: 'light',
          x: sx, y: sy, vx: Math.cos(toTarget) * 15, vy: Math.sin(toTarget) * 15,
          radius: 12, damage: 3 * modeScale, color: '#00f2fe', subColor: '#ffffff', life: 120
        });
      }

      setTimeout(() => {
        Engine.triggerShake(28);
        Engine.spawnProjectile({
          owner: 'p1', kind: 'beam', attrId: 'rainbow',
          x: p1.x + p1.w / 2, y: p1.y + p1.h / 2,
          vx: 22 * p1.facing, vy: 0, radius: 74,
          damage: 95 * modeScale, color: '#ff00cc', subColor: '#ffff00', pierce: true, life: 55
        });
      }, 420);

    } else if (key === 'the_world') {
      showCutin(sp.name, sp.tag);
      Engine.spawnRing(p1.x + p1.w / 2, p1.y + p1.h / 2, '#ffd43b', 220);
      state.timeStopTimer = 4.5;
      Engine.fx.timeStop = true;
      btnThrowKnife.classList.remove('hidden');

    } else if (key === 'king_crimson') {
      showCutin(sp.name, sp.tag);
      state.timeEraseTimer = 2.0;
      Engine.fx.timeErase = true;

      setTimeout(() => {
        state.timeEraseTimer = 0;
        Engine.fx.timeErase = false;
        p1.x = Math.max(20, Math.min(Engine.width - p1.w - 20, p2.x + (p2.x > Engine.width / 2 ? 46 : -46)));
        p1.facing = p2.x > p1.x ? 1 : -1;
        Engine.triggerShake(24);
        Engine.spawnRing(p2.x + p2.w / 2, p2.y + p2.h / 2, '#ff0033', 140);
        damageTarget(p2, 130 * modeScale, '#ff0033', true);
        Engine.spawnParticles(p2.x + p2.w / 2, p2.y + p2.h / 2, '#ff0033', 50, 9);
      }, 1100);

    } else if (key === 'dual_emperor') {
      if (state.rankIndex < 8 && !state.adminUnlocked) {
        Engine.spawnText(p1.x + 20, p1.y - 25, '二刀流エンペラーはSS/SSSランク限定！', '#ffd43b');
        return;
      }
      showCutin(sp.name, sp.tag);
      Engine.fx.activeSpecialWeapon = 'emperor_guns';
      state.emperorBulletsLeft = 120;
      state.emperorTimer = 0;

    } else if (key === 'moonlight_dagger') {
      showCutin(sp.name, sp.tag);
      p2.vy = -13.5;
      let hits = 0;
      const combo = setInterval(() => {
        hits++;
        p1.x = Math.max(20, p2.x - 32);
        p1.y = p2.y;
        p2.vy = -1.6;
        damageTarget(p2, 14 * modeScale, '#74c0fc', false);
        Engine.spawnParticles(p2.x + p2.w / 2, p2.y + p2.h / 2, '#e0ffff', 12, 6);

        if (hits >= 8) {
          clearInterval(combo);
          Engine.fx.activeSpecialWeapon = 'moon_scythe';
          p1.swingTimer = 1.0;
          Engine.triggerShake(26);
          Engine.spawnRing(p2.x + p2.w / 2, p2.y + p2.h / 2, '#00ffff', 150);
          Engine.spawnText(p2.x + p2.w / 2, p2.y - 36, '★ 月光大鎌・合体一閃 ★', '#00ffff', 1.35);
          damageTarget(p2, 105 * modeScale, '#00ffff', true);
          p2.vy = 16;
          setTimeout(() => { Engine.fx.activeSpecialWeapon = null; }, 700);
        }
      }, 85);
    }
  }
  function throwWorldKnife() {
    if (state.timeStopTimer <= 0) return;
    const modeScale = (state.mode === '1v1_cpu' || state.mode === '1v1_pvp') ? 1 : 240000;
    for (let i = 0; i < 6; i++) {
      const ang = (Math.random() - 0.5) * 1.5;
      const dist = 75 + Math.random() * 55;
      const kx = (p2.x + p2.w / 2) - Math.cos(ang) * dist * p1.facing;
      const ky = (p2.y + p2.h / 2) + Math.sin(ang) * dist;
      Engine.spawnProjectile({
        owner: 'p1', kind: 'knife', attrId: 'spacetime',
        x: kx, y: ky, vx: 0, vy: 0, radius: 9,
        damage: 9 * modeScale, color: '#dee2e6', subColor: '#ffd43b',
        frozen: true, angle: Math.atan2((p2.y + p2.h / 2) - ky, (p2.x + p2.w / 2) - kx), life: 360
      });
    }
    Engine.spawnParticles(p1.x + p1.w / 2, p1.y + p1.h / 2, '#ffd43b', 10, 4);
  }

  function damageTarget(target, rawDmg, color = '#fff', isCrit = false) {
    if (target === p1 && (state.godMode || state.timeEraseTimer > 0)) return;
    const finalDmg = Math.max(1, Math.floor(rawDmg));
    target.hp = Math.max(0, target.hp - finalDmg);
    Engine.spawnText(target.x + target.w / 2, target.y - 10, finalDmg, isCrit ? '#ffd43b' : color, isCrit ? 1.35 : 1.0);
    updateUI();

    if (target.hp <= 0) {
      if (target === p2) onEnemyDefeated();
      else {
        Engine.spawnText(Engine.width / 2, Engine.height * 0.4, 'DEFEAT... リトライ！', '#ff4b2b', 1.5);
        setTimeout(setupStage, 1200);
      }
    }
  }

  function onEnemyDefeated() {
    Engine.spawnParticles(p2.x + p2.w / 2, p2.y + p2.h / 2, '#ffd43b', 65, 10);
    Engine.spawnRing(p2.x + p2.w / 2, p2.y + p2.h / 2, '#ffd43b', 180);
    state.level += (state.mode === 'boss_rush' || state.mode === 'infinite_tower') ? 5 : 2;

    if (state.mode === '1v1_cpu' || state.mode === '1v1_pvp') {
      state.round++;
      Engine.spawnText(Engine.width / 2, Engine.height * 0.38, 'K.O.!! VICTORY!', '#00f2fe', 1.6);
      setTimeout(setupStage, 1100);
    } else if (state.mode === 'boss_rush') {
      if (state.bossIndex < BOSS_ROSTER.length - 1) {
        state.bossIndex++;
        Engine.spawnText(Engine.width / 2, Engine.height * 0.35, '撃破！次のボスが出現！', '#ffae00', 1.4);
        setTimeout(setupStage, 900);
      } else {
        state.towerUnlocked = true;
        state.bossIndex = 0;
        showCutin('無限タワーモード解放！', 'ALL 13 BOSSES CLEARED');
        setTimeout(() => { state.mode = 'infinite_tower'; setupStage(); }, 1500);
      }
    } else if (state.mode === 'infinite_tower') {
      state.towerFloor++;
      Engine.spawnText(Engine.width / 2, Engine.height * 0.35, `階層突破！第${state.towerFloor}層へ`, '#00ffaa', 1.4);
      setTimeout(setupStage, 750);
    }
    updateUI();
  }

  function handleProjectileHit(pr, target) {
    if (pr.kind === 'knife') Engine.triggerSlowMotion(0.38);
    damageTarget(target, pr.damage, pr.color, pr.kind === 'beam' || pr.kind === 'knife' || pr.kind === 'pillar');
    Engine.spawnParticles(pr.x, pr.y, pr.subColor, 9, 6);
  }

  function bindEvents() {
    document.getElementById('home-style-magic').addEventListener('click', () => { state.isSwordMode = false; updateUI(); });
    document.getElementById('home-style-sword').addEventListener('click', () => { state.isSwordMode = true; updateUI(); });

    document.querySelectorAll('.home-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        state.mode = btn.dataset.startMode;
        state.inBattle = true;
        homeScreen.classList.add('hidden');
        setupStage();
      });
    });

    document.getElementById('btn-back-home').addEventListener('click', () => {
      state.inBattle = false;
      Engine.clearAll();
      homeScreen.classList.remove('hidden');
      updateUI();
    });

    elSelect.addEventListener('change', e => { state.elementIndex = Number(e.target.value); updateUI(); });
    rankSelect.addEventListener('change', e => { state.rankIndex = Number(e.target.value); updateUI(); });
    btnWeaponMode.addEventListener('click', () => { state.isSwordMode = !state.isSwordMode; updateUI(); });

    document.getElementById('btn-exec-command').addEventListener('click', handleCommandInput);
    document.getElementById('skill-command-input').addEventListener('keydown', e => { if (e.key === 'Enter') handleCommandInput(); });
    document.getElementById('btn-toggle-admin').addEventListener('click', () => document.getElementById('admin-panel').classList.toggle('hidden'));
    document.getElementById('btn-close-admin').addEventListener('click', () => document.getElementById('admin-panel').classList.add('hidden'));

    document.getElementById('adm-god').addEventListener('click', e => {
      state.godMode = !state.godMode;
      e.target.textContent = `無敵モード: ${state.godMode ? 'ON' : 'OFF'}`;
      e.target.classList.toggle('active', state.godMode);
      updateUI();
    });
    document.getElementById('adm-nocd').addEventListener('click', e => {
      state.noCooldown = !state.noCooldown;
      e.target.textContent = `クールタイム無し: ${state.noCooldown ? 'ON' : 'OFF'}`;
      e.target.classList.toggle('active', state.noCooldown);
    });
    document.getElementById('adm-lvup').addEventListener('click', () => {
      state.level += 10;
      state.rankIndex = Math.min(RANKS.length - 1, Math.floor(state.level / 10));
      rankSelect.value = state.rankIndex;
      Engine.spawnText(p1.x + 20, p1.y - 30, `LEVEL UP! Lv.${state.level}`, '#00f2fe', 1.25);
      updateUI();
    });
    document.getElementById('adm-sss').addEventListener('click', () => { state.rankIndex = 9; rankSelect.value = 9; triggerAttack(true); });
    document.getElementById('adm-ex').addEventListener('click', () => { state.rankIndex = 10; rankSelect.value = 10; triggerAttack(true); });
    document.getElementById('adm-skill-random').addEventListener('click', () => {
      const ks = Object.keys(SPECIAL_SKILLS);
      triggerSpecialSkill(ks[Math.floor(Math.random() * ks.length)]);
    });
    document.querySelectorAll('.special-btn-row button').forEach(btn => {
      btn.addEventListener('click', () => triggerSpecialSkill(btn.dataset.special));
    });
    document.getElementById('adm-summon-boss').addEventListener('click', () => {
      state.mode = 'boss_rush';
      state.bossIndex = Number(bossSelect.value);
      state.inBattle = true;
      homeScreen.classList.add('hidden');
      setupStage();
    });

    const bindHold = (id, onDown, onUp) => {
      const el = document.getElementById(id);
      el.addEventListener('touchstart', e => { e.preventDefault(); onDown(); }, { passive: false });
      el.addEventListener('touchend', e => { e.preventDefault(); onUp(); }, { passive: false });
      el.addEventListener('mousedown', onDown);
      el.addEventListener('mouseup', onUp);
      el.addEventListener('mouseleave', onUp);
    };

    bindHold('btn-left', () => { keys.left = true; }, () => { keys.left = false; });
    bindHold('btn-right', () => { keys.right = true; }, () => { keys.right = false; });
    document.getElementById('btn-jump').addEventListener('click', () => { if (p1.y >= Engine.getGroundY() - p1.h - 2) p1.vy = -13.5; });
    document.getElementById('btn-attack').addEventListener('click', () => triggerAttack(false));
    btnThrowKnife.addEventListener('click', throwWorldKnife);
  }

  let lastTs = performance.now();
  function gameLoop(now) {
    const dt = Math.min(0.05, (now - lastTs) / 1000);
    lastTs = now;

    if (state.inBattle) {
      if (state.cooldown > 0) state.cooldown = Math.max(0, state.cooldown - dt);
      if (p1.swingTimer > 0) p1.swingTimer = Math.max(0, p1.swingTimer - dt * 3.5);

      if (state.emperorBulletsLeft > 0) {
        state.emperorTimer += dt;
        while (state.emperorTimer >= 0.04 && state.emperorBulletsLeft > 0) {
          state.emperorTimer -= 0.04;
          state.emperorBulletsLeft--;
          const modeScale = (state.mode === '1v1_cpu' || state.mode === '1v1_pvp') ? 1 : 130000;
          const spread = (Math.random() - 0.5) * 2.5;
          Engine.spawnProjectile({
            owner: 'p1', kind: 'orb', attrId: 'light',
            x: p1.x + p1.w / 2 + 24 * p1.facing,
            y: p1.y + p1.h / 2 + (state.emperorBulletsLeft % 2 === 0 ? -8 : 8),
            vx: Math.cos(spread) * 15 * p1.facing, vy: Math.sin(spread) * 15,
            radius: 7, damage: 2 * modeScale, color: '#ffd43b', subColor: '#ffffff', homing: true, life: 140
          });
          if (state.emperorBulletsLeft === 0) Engine.fx.activeSpecialWeapon = null;
        }
      }

      if (state.timeStopTimer > 0) {
        state.timeStopTimer -= dt;
        if (state.timeStopTimer <= 0) {
          state.timeStopTimer = 0;
          Engine.fx.timeStop = false;
          btnThrowKnife.classList.add('hidden');
          Engine.releaseFrozenKnives(p2.x + p2.w / 2, p2.y + p2.h / 2);
        }
      }

      const groundY = Engine.getGroundY();
      if (keys.left) { p1.x -= 5.2; p1.facing = -1; }
      if (keys.right) { p1.x += 5.2; p1.facing = 1; }
      p1.x = Math.max(16, Math.min(Engine.width - p1.w - 16, p1.x));
      p1.vy += 0.68;
      p1.y += p1.vy;
      if (p1.y > groundY - p1.h) { p1.y = groundY - p1.h; p1.vy = 0; }

      if (state.timeStopTimer <= 0 && state.timeEraseTimer <= 0) {
        if (!p2.isBoss) {
          p2.vy += 0.68;
          p2.y += p2.vy;
          if (p2.y > groundY - p2.h) { p2.y = groundY - p2.h; p2.vy = 0; }
        }
        if (state.mode !== '1v1_pvp') {
          p2.aiTimer += dt;
          if (p2.aiTimer >= 2.1) {
            p2.aiTimer = 0;
            const eElem = ELEMENTS_DATA[p2.elementIndex];
            const dmg = p2.isBoss ? (14 + state.bossIndex * 2) : 9;
            Engine.spawnProjectile({
              owner: 'p2', kind: p2.isBoss ? 'slash' : 'orb', attrId: eElem.id,
              x: p2.x, y: p2.y + p2.h / 2, vx: -9.5, vy: p2.isBoss ? 1.8 : 0,
              radius: p2.isBoss ? 18 : 11,
              damage: dmg,
              color: eElem.color,
              subColor: eElem.subColor,
              life: 130
            });
          }
        }
      }

      Engine.updateAndRender(state, p1, p2, handleProjectileHit);
    }
    requestAnimationFrame(gameLoop);
  }

  initSelectors();
  bindEvents();
  updateUI();
  requestAnimationFrame(gameLoop);
})();
