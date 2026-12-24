import * as THREE from '../vendor/three.module.min.js';
import { createBluffTextures } from './textures.js';
import { BluffAudio } from './audio.js';
import { BluffPostFX } from './postfx.js';
import { BluffParlor, GADGET_DEFS } from './parlor.js';

const IS_MOBILE = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth <= 520;
const MAX_DPR = IS_MOBILE ? 1.35 : 1.75;
const MAX_HP = 3;

const GADGET_SVGS = {
  xray: `<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.5" y1="15.5" x2="21" y2="21"/><circle cx="10.5" cy="10.5" r="2.2" fill="currentColor" stroke="none"/></svg>`,
  bow: `<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"><path d="M12 12C8 6 3 7 4 11s8 1 8 1 7 3 8-1-4-5-8 1z"/><path d="M10 13l-3 7M14 13l3 7" stroke-linecap="round"/></svg>`,
  freeze: `<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="12" y1="2" x2="12" y2="22"/><line x1="3.5" y1="7" x2="20.5" y2="17"/><line x1="20.5" y1="7" x2="3.5" y2="17"/><circle cx="12" cy="12" r="2.4" fill="currentColor"/></svg>`,
  eject: `<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M9 6a4 4 0 0 1 8 0c0 2.5-2 4-4 5.5V21"/><path d="M7 10l2-2 2 2"/></svg>`,
  invert: `<svg class="g-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M6 16c0-5 2-9 6-9s6 4 6 9H6z"/><path d="M10 19a2 2 0 0 0 4 0"/><path d="M12 4v3"/></svg>`,
};

// DOM Refs
const stageEl = document.getElementById('portrait-stage');
const canvas = document.getElementById('game-canvas');
const fxCanvas = document.getElementById('fx-canvas');
const fxCtx = fxCanvas.getContext('2d');

const dealerPips = document.getElementById('dealer-pips');
const playerPips = document.getElementById('player-pips');
const roundTag = document.getElementById('round-tag');
const countNiceEl = document.getElementById('count-nice');
const countBombEl = document.getElementById('count-bomb');
const btnSound = document.getElementById('btn-sound');
const iconSoundOn = document.getElementById('icon-sound-on');
const iconSoundOff = document.getElementById('icon-sound-off');

const bannerLayer = document.getElementById('banner-layer');
const dealerQuipEl = document.getElementById('dealer-quip');
const spyBadge = document.getElementById('spy-badge');
const turnText = document.getElementById('turn-text');
const statusTension = document.getElementById('status-tension');
const statusBow = document.getElementById('status-bow');
const statusFreeze = document.getElementById('status-freeze');
const firstTip = document.getElementById('first-tip');
const gadgetRow = document.getElementById('gadget-row');
const btnOpenSelf = document.getElementById('btn-open-self');
const btnGiveDealer = document.getElementById('btn-give-dealer');

const revealPanel = document.getElementById('reveal-panel');
const revealKicker = document.getElementById('reveal-kicker');
const revealHeadline = document.getElementById('reveal-headline');
const revealBadge = document.getElementById('reveal-badge');
const revealQuip = document.getElementById('reveal-quip');
const statRounds = document.getElementById('stat-rounds');
const statGadgets = document.getElementById('stat-gadgets');
const statHearts = document.getElementById('stat-hearts');
const btnReplay = document.getElementById('btn-replay');

// ---- THREE.JS RENDERER & SCENE ----
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !IS_MOBILE,
  powerPreference: 'high-performance',
  alpha: false,
});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#10080a');
scene.fog = new THREE.FogExp2('#12090b', 0.036);

const camera = new THREE.PerspectiveCamera(50, 9 / 16, 0.2, 42);
camera.position.set(0, 4.75, 7.65);
camera.lookAt(0, 0.42, -0.25);

const textures = createBluffTextures(renderer);
scene.environment = textures.envMap;

const audio = new BluffAudio();
const parlor = new BluffParlor(scene, textures);

// ---- 2D PROJECTED IMPACT POPUPS & COMIC SOOT LENS SMUDGES ----
const popups = [];
const sootSmudges = [];
const projVec = new THREE.Vector3();

function spawnSootSmudges(count = 6) {
  for (let i = 0; i < count; i++) {
    const edgeBias = i % 2 === 0 ? (0.12 + Math.random() * 0.25) : (0.63 + Math.random() * 0.25);
    sootSmudges.push({
      x: stageW * (0.12 + Math.random() * 0.76),
      y: stageH * (0.16 + Math.random() * 0.44),
      r: 24 + Math.random() * 34,
      life: 1.0 + Math.random() * 0.35,
      maxLife: 1.35,
      emberX: stageW * edgeBias,
      emberY: stageH * (0.42 + Math.random() * 0.22),
      emberVy: 42 + Math.random() * 55,
      emberVx: (Math.random() - 0.5) * 38,
    });
  }
  if (sootSmudges.length > 14) sootSmudges.splice(0, sootSmudges.length - 14);
}

function spawnPopup(worldPos, text, color = '#ffe896', big = false) {
  projVec.copy(worldPos).project(camera);
  const ptX = (projVec.x * 0.5 + 0.5) * stageW;
  const ptY = (-projVec.y * 0.5 + 0.5) * stageH;
  const padX = Math.min(106, stageW * 0.28);
  const px = Math.max(padX, Math.min(stageW - padX, ptX));
  const py = Math.max(96, Math.min(stageH - 210, ptY));
  if (popups.length >= 3) popups.shift();
  popups.push({ x: px, y: py, text, color, life: 1, big });
}

function showBanner(text, variant = '') {
  bannerLayer.innerHTML = '';
  const el = document.createElement('div');
  el.className = variant ? `duel-banner ${variant}` : 'duel-banner';
  el.textContent = text;
  bannerLayer.appendChild(el);
  setTimeout(() => { if (el.parentNode) el.remove(); }, 1800);
}

let quipTimer = null;
function showDealerQuip(line) {
  if (quipTimer) clearTimeout(quipTimer);
  dealerQuipEl.classList.add('hidden');
  void dealerQuipEl.offsetWidth;
  dealerQuipEl.textContent = `"${line}"`;
  dealerQuipEl.classList.remove('hidden');
  quipTimer = setTimeout(() => dealerQuipEl.classList.add('hidden'), 1650);
}

// ---- DUEL STATE & CINEMATIC CAMERA DIRECTOR ----
const state = {
  runToken: 0,
  phase: 'loading',
  camMode: 'table', // 'table' | 'xray' | 'dealer_focus' | 'self_open' | 'reveal'
  round: 1,
  playerHp: MAX_HP,
  dealerHp: MAX_HP,
  chambers: [],
  cursor: 0,
  playerGadgets: [],
  dealerGadgets: [],
  doubleBowActive: false,
  dealerFrozen: false,
  playerPeekedCursor: -1,
  dealerKnownType: null,
  gadgetsUsedCount: 0,
  firstActionDone: false,
  goldFlash: 0,
  sootFlash: 0,
  frostFlash: 0,
  camShake: 0,
  hitStop: 0,
  revealAngle: 0,
};

function waitMs(ms, token) {
  return new Promise((resolve) => {
    setTimeout(() => resolve(token === state.runToken), ms);
  });
}

function shuffleArr(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function remainingCounts() {
  let nice = 0;
  let bomb = 0;
  for (let i = state.cursor; i < state.chambers.length; i++) {
    if (state.chambers[i] === 'nice') nice++;
    else bomb++;
  }
  return { nice, bomb, total: nice + bomb };
}

function dealGadgets(targetArr, count, isDealer = false) {
  const pool = isDealer
    ? ['xray', 'bow', 'eject', 'xray', 'bow']
    : ['xray', 'bow', 'freeze', 'eject', 'invert'];
  for (let i = 0; i < count && targetArr.length < 4; i++) {
    targetArr.push(pool[Math.floor(Math.random() * pool.length)]);
  }
}

function updatePips(container, hp, cls) {
  container.querySelectorAll('.pip').forEach((sp, i) => {
    sp.className = i < hp ? `pip ${cls} on` : `pip ${cls}`;
  });
}

function renderGadgetRow() {
  const canAct = state.phase === 'player_turn';
  gadgetRow.innerHTML = '';
  if (state.playerGadgets.length === 0) {
    const msg = document.createElement('div');
    msg.className = 'no-gadgets-msg';
    msg.textContent = 'No gadgets left this round — play the odds!';
    gadgetRow.appendChild(msg);
    return;
  }
  state.playerGadgets.forEach((gid, i) => {
    const def = GADGET_DEFS[gid];
    const btn = document.createElement('button');
    btn.type = 'button';
    const blockedByState =
      (gid === 'bow' && state.doubleBowActive) ||
      (gid === 'freeze' && state.dealerFrozen) ||
      (gid === 'xray' && state.playerPeekedCursor === state.cursor);
    btn.className = gid === 'invert' ? 'gadget-btn invert' : 'gadget-btn';
    btn.dataset.gadget = gid;
    btn.dataset.idx = String(i);
    btn.disabled = !canAct || blockedByState;
    btn.innerHTML = `${GADGET_SVGS[gid]}<span class="g-name">${def.name}</span><span class="g-sub">${def.short}</span>`;
    btn.addEventListener('click', () => usePlayerGadget(i));
    gadgetRow.appendChild(btn);
  });
}

function updateHud() {
  updatePips(dealerPips, state.dealerHp, 'ruby');
  updatePips(playerPips, state.playerHp, 'emerald');

  const { nice, bomb } = remainingCounts();
  roundTag.textContent = `R${state.round}`;
  countNiceEl.textContent = String(nice);
  countBombEl.textContent = String(bomb);

  if (state.playerPeekedCursor === state.cursor && state.cursor < state.chambers.length && state.phase === 'player_turn') {
    const t = state.chambers[state.cursor];
    spyBadge.classList.remove('hidden', 'safe', 'bomb');
    spyBadge.classList.add(t === 'nice' ? 'safe' : 'bomb');
    spyBadge.textContent = t === 'nice' ? 'X-RAY: SAFE GOLDEN GIFT!' : 'X-RAY: COAL BOMB!!';
  } else {
    spyBadge.classList.add('hidden');
  }

  statusBow.classList.toggle('hidden', !state.doubleBowActive);
  statusFreeze.classList.toggle('hidden', !state.dealerFrozen);

  const isFinalHeart = (state.playerHp === 1 || state.dealerHp === 1) && state.playerHp > 0 && state.dealerHp > 0 && state.phase !== 'reveal';
  statusTension.classList.toggle('hidden', !isFinalHeart);
  stageEl.classList.toggle('final-heart', isFinalHeart);
  parlor.setFinalHeartTension(isFinalHeart);
  audio.setTensionMode(isFinalHeart);

  const canAct = state.phase === 'player_turn';
  btnOpenSelf.disabled = !canAct;
  btnGiveDealer.disabled = !canAct;
  firstTip.classList.toggle('hidden', state.firstActionDone || state.phase !== 'player_turn');

  if (state.phase === 'loading') turnText.textContent = `ROUND ${state.round} · MEMORIZE CHAMBERS`;
  else if (state.phase === 'player_turn') turnText.textContent = `ROUND ${state.round} · YOUR TURN`;
  else if (state.phase === 'dealer_turn') turnText.textContent = `NUTCRACKER'S TURN...`;
  else if (state.phase === 'animating') turnText.textContent = `RESOLVING...`;

  renderGadgetRow();
}

// ---- ROUND SETUP ----
async function startRound(roundNum) {
  const token = state.runToken;
  state.round = roundNum;
  state.phase = 'loading';
  state.camMode = 'table';
  state.cursor = 0;
  state.doubleBowActive = false;
  state.dealerFrozen = false;
  state.playerPeekedCursor = -1;
  state.dealerKnownType = null;
  parlor.setDealerFrozen(false);

  let niceCount = 2;
  let bombCount = 1;
  if (roundNum === 1) {
    niceCount = 2; bombCount = 1;
    // Signature Galaxy-Brain Round 1 Trio: X-RAY + 2x BOW + INVERT!
    state.playerGadgets = ['xray', 'bow', 'invert'];
    state.dealerGadgets = ['xray'];
  } else if (roundNum === 2) {
    niceCount = 2; bombCount = 2;
    dealGadgets(state.playerGadgets, 2, false);
    dealGadgets(state.dealerGadgets, 2, true);
  } else if (roundNum === 3) {
    niceCount = 3; bombCount = 2;
    dealGadgets(state.playerGadgets, 2, false);
    dealGadgets(state.dealerGadgets, 2, true);
  } else {
    niceCount = 3; bombCount = 3;
    dealGadgets(state.playerGadgets, 3, false);
    dealGadgets(state.dealerGadgets, 2, true);
  }

  state.chambers = shuffleArr([
    ...Array(niceCount).fill('nice'),
    ...Array(bombCount).fill('bomb'),
  ]);
  parlor.loadCarousel(state.chambers);
  parlor.clearSpentTokens();
  parlor.syncDealerGadgetProps(state.dealerGadgets);
  parlor.syncPlayerGadgetProps(state.playerGadgets);
  parlor.showAllBoxesOpen(true);
  audio.playMemorizeCues(niceCount, bombCount);
  updateHud();

  const bombWord = bombCount === 1 ? 'COAL BOMB' : 'COAL BOMBS';
  showBanner(`ROUND ${roundNum}: ${niceCount} SAFE GIFTS · ${bombCount} ${bombWord}`);
  if (!(await waitMs(1100, token))) return;

  audio.playLidSnap();
  parlor.showAllBoxesOpen(false);
  if (!(await waitMs(220, token))) return;

  parlor.spinCarouselToSlot(0, 2);
  if (!(await waitMs(780, token))) return;

  state.phase = 'player_turn';
  parlor.setDealerMood('idle', 0);
  updateHud();
}

function startNewMatch() {
  state.runToken++;
  state.playerHp = MAX_HP;
  state.dealerHp = MAX_HP;
  state.gadgetsUsedCount = 0;
  state.firstActionDone = false;
  state.goldFlash = 0;
  state.sootFlash = 0;
  state.frostFlash = 0;
  state.camShake = 0;
  state.hitStop = 0;
  state.camMode = 'table';
  popups.length = 0;
  sootSmudges.length = 0;
  bannerLayer.innerHTML = '';
  dealerQuipEl.classList.add('hidden');

  parlor.syncHearts(MAX_HP, MAX_HP, null);
  parlor.showVictoryChest(false);
  parlor.setFinalHeartTension(false);
  audio.setTensionMode(false);
  stageEl.classList.remove('final-heart');
  parlor.setDealerFrozen(false);
  parlor.setDealerMood('idle', 0);
  parlor.dealerHat.position.set(0, 0.44, 0);
  parlor.dealerHat.rotation.set(0, 0, 0);
  parlor.dealerGroup.rotation.z = 0;

  document.body.classList.remove('state-reveal');
  document.body.classList.add('state-playing');
  revealPanel.classList.add('hidden');
  spyBadge.classList.add('hidden');

  startRound(1);
}

// ---- PLAYER GADGET ACTIONS (With Cinematic Camera Choreography!) ----
async function usePlayerGadget(idx) {
  if (state.phase !== 'player_turn') return;
  const gid = state.playerGadgets[idx];
  if (!gid) return;
  const token = state.runToken;

  audio.ensureContext();
  audio.startParlorAmbience();
  state.firstActionDone = true;
  state.gadgetsUsedCount++;
  state.playerGadgets.splice(idx, 1);
  parlor.syncPlayerGadgetProps(state.playerGadgets);

  if (gid === 'xray') {
    state.phase = 'animating';
    state.camMode = 'xray'; // Dramatic close-up push-in on X-Ray box!
    updateHud();
    audio.playXRay();
    parlor.setXRayReveal(state.cursor, true, false);
    const actual = state.chambers[state.cursor];
    state.playerPeekedCursor = state.cursor;
    showBanner(actual === 'nice' ? 'X-RAY: SAFE GOLDEN GIFT INSIDE!' : 'X-RAY: COAL PRANK-BOMB INSIDE!!', actual === 'bomb' ? 'danger' : '');
    if (!(await waitMs(1020, token))) return;
    state.camMode = 'table';
    state.phase = 'player_turn';
    updateHud();
  } else if (gid === 'invert') {
    state.phase = 'animating';
    state.camMode = 'xray';
    updateHud();
    audio.playInvertBell();
    const oldType = state.chambers[state.cursor];
    const newType = oldType === 'nice' ? 'bomb' : 'nice';
    state.chambers[state.cursor] = newType;
    parlor.invertSlotPayload(state.cursor, newType);
    state.dealerKnownType = null;
    state.goldFlash = 0.55;
    showBanner('POLARITY BELL! ACTIVE BOX FLIPPED!', 'magic');
    showDealerQuip('Wait... what?!');
    if (!(await waitMs(740, token))) return;
    state.camMode = 'table';
    state.phase = 'player_turn';
    updateHud();
  } else if (gid === 'bow') {
    audio.playDoubleBow();
    state.doubleBowActive = true;
    parlor.setActiveBoxDoubleBow(state.cursor, true);
    state.goldFlash = 0.42;
    showBanner('2x BOW! DOUBLE BLAST OR +1 HEART!');
    showDealerQuip('Uh-oh...');
    updateHud();
  } else if (gid === 'freeze') {
    audio.playFreeze();
    state.dealerFrozen = true;
    state.frostFlash = 0.85;
    parlor.setDealerFrozen(true);
    showBanner('DEALER FROZEN! SKIPS NEXT TURN!', 'frost');
    showDealerQuip('B-b-brrr!!');
    updateHud();
  } else if (gid === 'eject') {
    state.phase = 'animating';
    state.doubleBowActive = false;
    state.playerPeekedCursor = -1;
    state.dealerKnownType = null;
    updateHud();
    audio.playEject();

    const ejectedType = state.chambers[state.cursor];
    parlor.addSpentToken(ejectedType);
    parlor.triggerEjectBox(state.cursor, () => {
      if (token !== state.runToken) return;
      spawnPopup(new THREE.Vector3(1.1, 1.35, 1.2), ejectedType === 'nice' ? 'EJECTED SAFE!' : 'EJECTED BOMB!', '#fff4d6', true);
    });
    showBanner(ejectedType === 'nice' ? 'EJECTED A SAFE GOLDEN GIFT!' : 'EJECTED A COAL BOMB!', ejectedType === 'bomb' ? 'danger' : '');
    if (!(await waitMs(820, token))) return;

    state.cursor++;
    if (state.cursor >= state.chambers.length) {
      await startRound(state.round + 1);
      return;
    }
    parlor.spinCarouselToSlot(state.cursor, 0);
    if (!(await waitMs(380, token))) return;
    state.phase = 'player_turn';
    updateHud();
  }
}

// ---- RESOLVE OPENING ACTIVE BOX ----
async function resolveOpenBox(actor, recipient) {
  const token = state.runToken;
  state.phase = 'animating';
  state.camMode = recipient === 'dealer' ? 'dealer_focus' : 'self_open';
  const slotIdx = state.cursor;
  const type = state.chambers[slotIdx];
  const isDouble = state.doubleBowActive;
  state.doubleBowActive = false;
  state.playerPeekedCursor = -1;
  state.dealerKnownType = null;
  updateHud();

  audio.playSuspenseHeart();

  await new Promise((resolve) => {
    parlor.triggerOpenBox(slotIdx, recipient, isDouble, () => {
      if (token !== state.runToken) { resolve(); return; }
      parlor.addSpentToken(type);
      if (type === 'nice') {
        const healed = isDouble && (recipient === 'player' ? state.playerHp < MAX_HP : state.dealerHp < MAX_HP);
        if (healed) {
          if (recipient === 'player') state.playerHp = Math.min(MAX_HP, state.playerHp + 1);
          else state.dealerHp = Math.min(MAX_HP, state.dealerHp + 1);
          parlor.syncHearts(state.playerHp, state.dealerHp, null);
        }
        audio.playNiceGift(healed);
        state.goldFlash = 0.65;
        if (recipient === 'player') {
          showBanner(healed ? 'SAFE GIFT +1 HEART! BONUS TURN!' : 'SAFE GOLDEN GIFT! BONUS TURN!');
          spawnPopup(new THREE.Vector3(0, 1.0, 1.8), healed ? '+1 HEART! BONUS TURN!' : 'SAFE! BONUS TURN!', '#8effc8', true);
        } else {
          parlor.setDealerMood('smug', 1.2);
          audio.playDealerClack(true);
          showDealerQuip('Too easy!');
          showBanner(healed ? 'DEALER SAFE +1 HEART!' : 'DEALER CLAIMS SAFE GIFT!');
          spawnPopup(new THREE.Vector3(0, 1.6, -1.6), 'SAFE GIFT!', '#ffe896', true);
        }
      } else {
        const dmg = isDouble ? 2 : 1;
        audio.playCoalBlast(isDouble);
        audio.playGlassShatter();
        state.camShake = isDouble ? 0.58 : 0.36;

        if (recipient === 'player') {
          state.playerHp = Math.max(0, state.playerHp - dmg);
          state.sootFlash = 1.0;
          state.hitStop = isDouble ? 0.14 : 0.10;
          spawnSootSmudges(isDouble ? 9 : 6);
          parlor.spawnPlayerExplosion();
          parlor.syncHearts(state.playerHp, state.dealerHp, 'player');
          parlor.setDealerMood('smug', 1.5);
          audio.playDealerClack(true);
          showDealerQuip('HA-HA-HA!');
          showBanner(isDouble ? 'DOUBLE COAL BLAST! -2 HEARTS!' : 'COAL BOMB! -1 HEART!', 'danger');
          spawnPopup(new THREE.Vector3(0, 1.1, 1.9), isDouble ? '-2 HEARTS!!' : '-1 HEART!', '#ff8474', true);
        } else {
          state.dealerHp = Math.max(0, state.dealerHp - dmg);
          state.goldFlash = 0.78;
          state.hitStop = isDouble ? 0.11 : 0.075;
          parlor.syncHearts(state.playerHp, state.dealerHp, 'dealer');
          parlor.setDealerMood(state.dealerHp <= 0 ? 'defeated' : 'blasted', 1.8);
          showDealerQuip(state.dealerHp <= 0 ? 'NOOO! MY GEARS!' : 'MY HAT!!');
          showBanner(isDouble ? 'DOUBLE BLAST! DEALER -2 HEARTS!' : 'DIRECT HIT! DEALER -1 HEART!');
          spawnPopup(new THREE.Vector3(0, 2.2, -1.8), isDouble ? 'KABOOM! -2!!' : 'BLASTED! -1!', '#ffe884', true);
        }
      }
      updateHud();
      resolve();
    });
  });

  if (!(await waitMs(840, token))) return;
  state.camMode = 'table';

  if (state.dealerHp <= 0) { finishMatch(true); return; }
  if (state.playerHp <= 0) { finishMatch(false); return; }

  state.cursor++;
  const needNextRound = state.cursor >= state.chambers.length;
  const bonusTurn = (type === 'nice' && actor === recipient);
  let nextActor = bonusTurn ? actor : (actor === 'player' ? 'dealer' : 'player');

  if (nextActor === 'dealer' && state.dealerFrozen) {
    state.dealerFrozen = false;
    parlor.setDealerFrozen(false);
    audio.playGlassShatter();
    showBanner('DEALER THAWS — TURN SKIPPED! YOUR TURN!', 'frost');
    nextActor = 'player';
  }

  if (needNextRound) {
    await startRound(state.round + 1);
    return;
  }

  parlor.spinCarouselToSlot(state.cursor, 0);
  if (!(await waitMs(380, token))) return;

  if (nextActor === 'player') {
    state.phase = 'player_turn';
    updateHud();
  } else {
    runDealerTurn();
  }
}

// ---- HIGH-IQ NUTCRACKER DEALER AI (With Readable 3D Eye Tells!) ----
async function runDealerTurn() {
  const token = state.runToken;
  state.phase = 'dealer_turn';
  state.camMode = 'dealer_focus';
  parlor.setDealerMood('thinking', 2.2, 0, -0.2);
  updateHud();
  if (!(await waitMs(520, token))) return;

  let { nice, bomb, total } = remainingCounts();
  let known = nice === 0 ? 'bomb' : (bomb === 0 ? 'nice' : state.dealerKnownType);

  if (!known && total > 1) {
    const xIdx = state.dealerGadgets.indexOf('xray');
    if (xIdx !== -1) {
      state.dealerGadgets.splice(xIdx, 1);
      parlor.syncDealerGadgetProps(state.dealerGadgets);
      audio.playXRay();
      parlor.setXRayReveal(state.cursor, false, true);
      known = state.chambers[state.cursor];
      state.dealerKnownType = known;
      // Subtle readable tell: evil smug lock-on if BOMB, calm nod if SAFE!
      parlor.setDealerMood(known === 'bomb' ? 'smug' : 'thinking', 1.4, 0, known === 'bomb' ? 0.08 : -0.15);
      showDealerQuip(known === 'bomb' ? 'Heh... interesting...' : 'Hmm... lovely...');
      showBanner('DEALER PEEKS WITH X-RAY...');
      if (!(await waitMs(1350, token))) return;
    }
  }

  if (!known && total > 1 && bomb >= nice) {
    const eIdx = state.dealerGadgets.indexOf('eject');
    if (eIdx !== -1) {
      state.dealerGadgets.splice(eIdx, 1);
      parlor.syncDealerGadgetProps(state.dealerGadgets);
      state.camMode = 'table';
      audio.playEject();
      const ejectedType = state.chambers[state.cursor];
      parlor.addSpentToken(ejectedType);
      parlor.triggerEjectBox(state.cursor, () => {
        if (token !== state.runToken) return;
        spawnPopup(new THREE.Vector3(1.1, 1.35, 1.2), ejectedType === 'nice' ? 'DEALER EJECTED SAFE!' : 'DEALER EJECTED BOMB!', '#fff4d6', false);
      });
      showBanner(ejectedType === 'nice' ? 'DEALER EJECTED A SAFE GIFT!' : 'DEALER EJECTED A COAL BOMB!');
      if (!(await waitMs(1080, token))) return;

      state.cursor++;
      if (state.cursor >= state.chambers.length) {
        await startRound(state.round + 1);
        return;
      }
      parlor.spinCarouselToSlot(state.cursor, 0);
      if (!(await waitMs(520, token))) return;
      ({ nice, bomb, total } = remainingCounts());
      known = nice === 0 ? 'bomb' : (bomb === 0 ? 'nice' : null);
      updateHud();
    }
  }

  const bowIdx = state.dealerGadgets.indexOf('bow');
  if (bowIdx !== -1 && !state.doubleBowActive) {
    if (known === 'bomb' || (known === 'nice' && state.dealerHp < MAX_HP)) {
      state.dealerGadgets.splice(bowIdx, 1);
      parlor.syncDealerGadgetProps(state.dealerGadgets);
      state.doubleBowActive = true;
      parlor.setActiveBoxDoubleBow(state.cursor, true);
      audio.playDoubleBow();
      audio.playDealerClack(true);
      parlor.setDealerMood('smug', 1.2);
      showDealerQuip('DOUBLE TROUBLE!');
      showBanner('DEALER SLAPS 2x BOW ON BOX!!', 'danger');
      updateHud();
      if (!(await waitMs(860, token))) return;
    }
  }

  let recipient = 'player';
  if (known === 'nice') recipient = 'dealer';
  else if (known === 'bomb') recipient = 'player';
  else {
    const pSafe = nice / Math.max(1, total);
    recipient = (pSafe > 0.52 || (pSafe === 0.5 && Math.random() < 0.45)) ? 'dealer' : 'player';
  }

  showBanner(recipient === 'dealer' ? 'DEALER OPENS FOR HIMSELF...' : 'DEALER SHOVES BOX AT YOU!!', recipient === 'player' ? 'danger' : '');
  if (!(await waitMs(440, token))) return;

  await resolveOpenBox('dealer', recipient);
}

function finishMatch(playerWon) {
  state.phase = 'reveal';
  state.camMode = 'reveal';
  parlor.setFinalHeartTension(false);
  audio.setTensionMode(false);
  stageEl.classList.remove('final-heart');
  if (playerWon) parlor.showVictoryChest(true);
  document.body.classList.remove('state-playing');
  document.body.classList.add('state-reveal');
  spyBadge.classList.add('hidden');
  revealPanel.classList.remove('hidden');

  audio.playVictory(playerWon);
  revealKicker.textContent = playerWon ? 'CHRISTMAS VAULT CLAIMED' : 'NUTCRACKER TAKES THE POT';
  revealHeadline.textContent = playerWon ? 'MASTER BLUFF!' : 'OUTBLUFFED!';
  revealBadge.textContent = playerWon ? 'WIN' : 'LOSE';
  revealBadge.classList.toggle('lose', !playerWon);
  revealQuip.textContent = playerWon
    ? 'Pure ice-cold deduction! You blasted the Clockwork Nutcracker’s hat clean off!'
    : 'The Nutcracker read your odds — grab your X-Ray & Invert Bell for a rematch!';

  statRounds.textContent = String(state.round);
  statGadgets.textContent = String(state.gadgetsUsedCount);
  statHearts.textContent = `${state.playerHp}/${MAX_HP}`;
  btnReplay.textContent = playerWon ? 'PLAY AGAIN' : 'REMATCH!';
  state.revealAngle = 0;
}

// ---- BUTTON LISTENERS ----
btnOpenSelf.addEventListener('click', () => {
  if (state.phase !== 'player_turn') return;
  audio.ensureContext();
  audio.startParlorAmbience();
  state.firstActionDone = true;
  resolveOpenBox('player', 'player');
});

btnGiveDealer.addEventListener('click', () => {
  if (state.phase !== 'player_turn') return;
  audio.ensureContext();
  audio.startParlorAmbience();
  state.firstActionDone = true;
  resolveOpenBox('player', 'dealer');
});

btnReplay.addEventListener('click', () => {
  audio.ensureContext();
  startNewMatch();
});

btnSound.addEventListener('click', () => {
  audio.ensureContext();
  const muted = audio.toggleMute();
  btnSound.setAttribute('aria-pressed', String(muted));
  iconSoundOn.classList.toggle('hidden', muted);
  iconSoundOff.classList.toggle('hidden', !muted);
});

// ---- DIRECT 3D NUTCRACKER POKE EASTER EGG ----
const raycaster = new THREE.Raycaster();
const ptrNdc = new THREE.Vector2();
const POKE_QUIPS = [
  "Don't poke the Dealer!",
  'Mind the brass!',
  'Feeling lucky?',
  'Count your boxes...',
  'Hands off the shako!',
];
let pokeIdx = 0;
let lastPokeAt = 0;

canvas.addEventListener('pointerdown', (ev) => {
  if (state.phase === 'reveal') return;
  const nowMs = performance.now();
  if (nowMs - lastPokeAt < 420) return;
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  ptrNdc.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
  ptrNdc.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ptrNdc, camera);
  const hits = raycaster.intersectObject(parlor.dealerGroup, true);
  if (hits.length > 0) {
    lastPokeAt = nowMs;
    audio.ensureContext();
    audio.startParlorAmbience();
    audio.playDealerClack(true);
    parlor.pokeDealer();
    showDealerQuip(POKE_QUIPS[pokeIdx % POKE_QUIPS.length]);
    pokeIdx++;
    spawnPopup(new THREE.Vector3(0, 2.35, -1.75), 'CLACK!', '#ffe896', false);
  }
});

// ---- RESPONSIVE PORTRAIT CAMERA & CINEMATIC DIRECTOR ----
let adaptiveReduced = false;
let postFX = null;
let stageW = 390;
let stageH = 844;
let baseCamZ = 7.75;
let baseCamY = 4.80;
const curLook = new THREE.Vector3(0, 0.42, -0.25);

function handleResize() {
  const rect = stageEl.getBoundingClientRect();
  stageW = Math.max(240, Math.round(rect.width));
  stageH = Math.max(320, Math.round(rect.height));
  const dpr = Math.min(window.devicePixelRatio || 1, adaptiveReduced ? 1.1 : MAX_DPR);

  renderer.setPixelRatio(dpr);
  renderer.setSize(stageW, stageH, false);

  fxCanvas.width = Math.round(stageW * dpr);
  fxCanvas.height = Math.round(stageH * dpr);
  fxCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const aspect = stageW / stageH;
  camera.aspect = aspect;
  camera.fov = aspect < 0.50 ? 52 : 48;
  baseCamZ = aspect < 0.50 ? 7.85 : 7.35;
  baseCamY = aspect < 0.50 ? 4.85 : 4.55;
  camera.position.set(0, baseCamY, baseCamZ);
  camera.lookAt(curLook);
  camera.updateProjectionMatrix();

  const rtW = Math.max(2, Math.floor(stageW * dpr));
  const rtH = Math.max(2, Math.floor(stageH * dpr));
  if (!postFX) postFX = new BluffPostFX(renderer, rtW, rtH);
  else postFX.resize(rtW, rtH);
}

handleResize();
window.addEventListener('resize', handleResize);

function renderFxCanvas(dt) {
  fxCtx.clearRect(0, 0, stageW, stageH);
  // Comic soot lens smudges & drifting embers after player Coal Bomb blast
  for (let i = sootSmudges.length - 1; i >= 0; i--) {
    const s = sootSmudges[i];
    s.life -= dt * 0.52;
    s.emberX += s.emberVx * dt;
    s.emberY -= s.emberVy * dt;
    if (s.life <= 0) { sootSmudges.splice(i, 1); continue; }
    const alpha = Math.min(1, s.life / s.maxLife);
    fxCtx.save();
    const grad = fxCtx.createRadialGradient(s.x, s.y, s.r * 0.14, s.x, s.y, s.r);
    grad.addColorStop(0, `rgba(14, 10, 12, ${alpha * 0.62})`);
    grad.addColorStop(0.58, `rgba(28, 20, 22, ${alpha * 0.34})`);
    grad.addColorStop(1, 'rgba(18, 12, 14, 0)');
    fxCtx.fillStyle = grad;
    fxCtx.beginPath();
    fxCtx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    fxCtx.fill();

    // Glowing orange ember spark drifting upward
    fxCtx.globalAlpha = Math.min(1, alpha * 1.4);
    fxCtx.fillStyle = '#ff9838';
    fxCtx.beginPath();
    fxCtx.arc(s.emberX, s.emberY, 2.4, 0, Math.PI * 2);
    fxCtx.fill();
    fxCtx.restore();
  }

  for (let i = popups.length - 1; i >= 0; i--) {
    const p = popups[i];
    p.life -= dt * 1.05;
    p.y -= dt * 32;
    if (p.life <= 0) { popups.splice(i, 1); continue; }
    fxCtx.save();
    fxCtx.globalAlpha = Math.min(1, p.life * 1.8);
    fxCtx.font = p.big ? '900 17px Georgia, serif' : '900 13px -apple-system, sans-serif';
    fxCtx.textAlign = 'center';
    fxCtx.lineWidth = 4;
    fxCtx.strokeStyle = 'rgba(14, 6, 6, 0.94)';
    fxCtx.strokeText(p.text, p.x, p.y);
    fxCtx.fillStyle = p.color;
    fxCtx.fillText(p.text, p.x, p.y);
    fxCtx.restore();
  }
}

// ---- MAIN RENDER LOOP ----
let lastTs = performance.now();
let frameCount = 0;
let slowFrames = 0;
const targetCamPos = new THREE.Vector3();
const targetCamLook = new THREE.Vector3();

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  frameCount++;

  if (dt > 0.036) {
    slowFrames++;
    if (slowFrames > 45 && !adaptiveReduced) {
      adaptiveReduced = true;
      handleResize();
    }
  } else {
    slowFrames = Math.max(0, slowFrames - 1);
  }

  let simDt = dt;
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    simDt = dt * 0.1;
  }

  state.goldFlash = Math.max(0, state.goldFlash - dt * 2.0);
  state.sootFlash = Math.max(0, state.sootFlash - dt * 1.6);
  state.frostFlash = Math.max(0, state.frostFlash - dt * 1.8);
  state.camShake = Math.max(0, state.camShake - dt * 1.9);

  parlor.update(simDt, audio);
  renderFxCanvas(dt);

  // Dynamic Cinematic Camera Choreography!
  const sx = (Math.random() - 0.5) * state.camShake * 0.48;
  const sy = (Math.random() - 0.5) * state.camShake * 0.36;
  const idleX = Math.sin(now * 0.00055) * 0.14;

  if (state.camMode === 'reveal') {
    state.revealAngle += dt * 0.35;
    targetCamPos.set(Math.sin(state.revealAngle) * 1.9, baseCamY - 0.4, baseCamZ - 0.8);
    targetCamLook.set(0, 1.05, -0.95);
  } else if (state.camMode === 'xray') {
    targetCamPos.set(0.24 + sx, 2.55 + sy, 4.45);
    targetCamLook.set(0, 0.38, 1.25);
  } else if (state.camMode === 'dealer_focus') {
    targetCamPos.set(idleX * 0.6 + sx, 3.25 + sy, 4.85);
    targetCamLook.set(0, 1.48, -2.05);
  } else if (state.camMode === 'self_open') {
    targetCamPos.set(sx, 2.65 + sy, 5.15);
    targetCamLook.set(0, 0.42, 1.95);
  } else {
    targetCamPos.set(idleX + sx, baseCamY + sy, baseCamZ);
    targetCamLook.set(0, 0.42, -0.25);
  }

  const camLerp = Math.min(1, dt * (state.camMode === 'table' ? 4.8 : 5.6));
  camera.position.lerp(targetCamPos, camLerp);
  curLook.lerp(targetCamLook, camLerp);
  camera.lookAt(curLook);

  if (frameCount % 2 === 0) {
    renderer.shadowMap.needsUpdate = true;
  }

  postFX.render(scene, camera, state.goldFlash, state.sootFlash, state.frostFlash, adaptiveReduced);
}

startNewMatch();
requestAnimationFrame(animate);
