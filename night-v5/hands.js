'use strict';

// Measure finger curl relative to the palm. World landmarks help when a fist is turned side-on.
function describePalm(points, sx, sy, sz) {
  const vector = (a, b) => [(a.x - b.x) * sx, (a.y - b.y) * sy, ((a.z || 0) - (b.z || 0)) * sz];
  const distance = (a, b) => Math.hypot(...vector(a, b));
  const middle = { x: 0, y: 0, z: 0 };
  for (const i of [0, 5, 9, 13, 17]) {
    middle.x += points[i].x / 5;
    middle.y += points[i].y / 5;
    middle.z += (points[i].z || 0) / 5;
  }
  const scale = Math.max(0.0001, distance(points[5], points[17]), distance(points[0], points[9]) * 0.8);
  let extendedMask=0, foldedMask=0;
  let folded = 0,
    extended = 0,
    spread = 0,
    indexFolded = false;
  for (const tip of [8, 12, 16, 20]) {
    const end = points[tip],
      joint = points[tip - 2],
      base = points[tip - 3];
    const u = vector(joint, base),
      v = vector(end, joint);
    const cosine = (u[0] * v[0] + u[1] * v[1] + u[2] * v[2]) / (Math.hypot(...u) * Math.hypot(...v) || 1);
    const reach = (distance(end, points[0]) - distance(joint, points[0])) / scale;
    const arm = distance(end, middle) / scale;
    const curls = (cosine < 0.23 || reach < 0.025) && arm < 1.18;
    const bit = 1 << ((tip-8)/4);
    if (curls) { folded++; foldedMask |= bit; }
    if (tip === 8) indexFolded = curls;
    if ((cosine > 0.3 && reach > 0.09) || (reach > 0.21 && arm > 1.05)) { extended++; extendedMask |= bit; }
    spread += arm * 0.25;
  }
  const victory = extendedMask === 3 && (foldedMask & 12) === 12 &&
    distance(points[8],points[12]) / scale > .35;
  return { victory, pinch: distance(points[4], points[8]) / scale, folded, extended, indexFolded, spread, middle };
}

class HandGestures {
  constructor(callbacks) {
    this.cb = callbacks;
    this.reset();
  }
  reset() {
    this.lastSeen = -Infinity;
    this.seen = false;
    this.pinched = false;
    this.caught = false;
    this.downSince = null;
    this.upSince = null;
    this.gripPoint = null;
    this.previousPalm = null;
    this.vSince = null;
    this.vLast = -Infinity;
    this.vSpent = false;
    this.lastBurst = -Infinity;
  }
  // Only the two-finger pose can start a firework. Briefly passing through it
  // while opening a fist is ignored. Relaxing the fingers rearms it.
  updateVictory(recognized, palm, now) {
    if (!this.cb.fireEnabled() || !recognized) {
      if (this.vSince !== null) this.cb.charge(null);
      this.vSince = null;
      if (now - this.vLast > 150 || !this.cb.fireEnabled()) this.vSpent = false;
      return false;
    }
    const gap = now - this.vLast;
    this.vLast = now;
    if (gap > 165) this.vSince = null;
    if (this.vSpent) return true;
    this.vSince ??= now;
    const u = Night.clamp((now - this.vSince) / 270);
    if (!this.cb.charge({...palm, progress:u})) {
      this.vSince = null;
      this.cb.charge(null);
      return true;
    }
    if (u >= 1 && now - this.lastBurst > 340) {
      this.vSpent = true;
      this.lastBurst = now;
      this.cb.charge(null);
      this.cb.burst(palm);
    }
    return true;
  }
  accept(hand, now, width, height, world) {
    // Do not count lost frames towards a sustained gesture.
    if (!hand) {
      if (now-this.lastSeen > 140) {
        if (this.vSince !== null) this.cb.charge(null);
        this.vSince=null;
      }
      if (this.seen && now - this.lastSeen > 530) {
        this.cb.lost(true);
        this.reset();
      }
      return;
    }
    if (this.seen && now - this.lastSeen > 570) {
      this.cb.lost(true);
      this.reset();
    }
    if (!this.seen) {
      this.cb.found();
      this.seen = true;
    }
    const dt = now - this.lastSeen;
    this.lastSeen = now;
    const pose = describePalm(hand, width, height, 0);
    const spatial = world?.length === 21 ? describePalm(world, 1, 1, 1) : null;
    const ratio = spatial
      ? Night.mix(pose.pinch, Night.clamp(spatial.pinch, pose.pinch - 0.2, pose.pinch + 0.2), 0.36)
      : pose.pinch;
    const map = (p) => ({
      x: Night.clamp((0.9 - p.x) / 0.8, 0.012, 0.988),
      y: Night.clamp((p.y - 0.075) / 0.81, 0.018, 0.975),
    });
    const thumb = hand[4],
      index = hand[8],
      weight = (1 - Night.smooth(0.34, 0.77, ratio)) * 0.5;
    const point = map({ x: Night.mix(index.x, thumb.x, weight), y: Night.mix(index.y, thumb.y, weight) });
    const palm = map(pose.middle);
    // Follow a relaxed pinch as it travels. Only hold the last stable position
    // during the brief opening of the fingers, so the drop stays on target.
    const crown = !!this.cb.placingCrown?.();
    const followingRatio = crown ? 0.65 : 0.55;
    if (ratio <= followingRatio) this.gripPoint = point;
    const focus = this.pinched && ratio > followingRatio && this.gripPoint ? this.gripPoint : point;
    this.cb.point(focus, now);
    const victory = ratio > .52 && (pose.victory || (spatial?.victory && pose.extended===2))
      && !(spatial && spatial.extended>=3);
    const opened = !victory && ratio > .58 && Math.max(pose.extended, spatial?.extended || 0) >= 3;
    // A relaxed pinch often curls the other three fingers. Keep the galaxy
    // open until the index finger also folds into the palm.
    const pinching = ratio < .52 && (!pose.indexFolded || spatial?.indexFolded === false);
    const closed = !pinching && ((pose.folded >= 3 && pose.extended <= 1) ||
      (spatial?.folded >= 3 && pose.extended < 2));
    const galaxyIntent = !!this.cb.galaxyPose?.(opened && now-this.lastBurst>900, closed, palm, now, pinching);
    const fireIntent = this.updateVictory(!galaxyIntent && victory, palm, now);
    const poseIntent = galaxyIntent || fireIntent;
    if (ratio <= (crown ? 0.54 : 0.46) && !poseIntent) {
      this.upSince = null;
      this.downSince ??= now;
      if (!this.pinched && (ratio <= 0.31 || now - this.downSince >= 28)) {
        this.pinched = true;
        this.caught = false;
      }
    } else if (ratio >= (crown ? 0.71 : 0.59)) {
      this.downSince = null;
      this.upSince ??= now;
      if (this.pinched && (now - this.upSince >= 40 || ratio > 0.85)) {
        this.pinched = false;
        if (this.caught) this.cb.release();
        this.caught = false;
        this.gripPoint = null;
      }
    } else {
      this.downSince = null;
      this.upSince = null;
    }
    // Acquisition is level-triggered until something is held. A pinch a little
    // ahead of a moving light can catch it on any subsequent tracking frame.
    if (this.pinched && !this.caught && !poseIntent && ratio < (crown ? 0.61 : 0.52)) this.caught = !!this.cb.grab(focus);
    const open = opened;
    if (this.previousPalm && open && !this.pinched && !poseIntent && dt < 180 && now - this.lastBurst > 280) {
      const dx = palm.x - this.previousPalm.x,
        dy = palm.y - this.previousPalm.y;
      if (Math.abs(dx) > 0.0023 && Math.abs(dx) > Math.abs(dy) * 0.85 && Math.abs(dx) < 0.13)
        this.cb.swipe(dx);
    }
    this.previousPalm = open ? palm : null;
  }
}

class HandCamera {
  constructor(video, callbacks) {
    this.video = video;
    this.cb = callbacks;
    this.gestures = new HandGestures(callbacks);
    this.state = 'off';
    this.run = 0;
    this.frameRequest = 0;
    this.worker = null;
    this.model = null;
    this.stream = null;
    this.assets = new URL('./assets/mediapipe/', document.baseURI).href;
  }
  report(state, text) {
    this.state = state;
    this.cb.status(state, text);
  }
  finding() {
    if (this.state !== 'off') this.report('search', '伸出一只手，让指尖的光出现');
  }
  found() {
    if (this.state !== 'off') this.report('tracked', '已识别到手');
  }
  async start() {
    if (this.state !== 'off') return;
    if (!window.isSecureContext || location.protocol === 'file:') {
      this.report('off', '请从本机网页入口或 HTTPS 地址打开。');
      return;
    }
    const policy = document.permissionsPolicy || document.featurePolicy;
    if (!navigator.mediaDevices?.getUserMedia || policy?.allowsFeature?.('camera') === false) {
      this.report('off', '此窗口没有摄像头权限，请用 Safari 或 Chrome 打开本页。');
      return;
    }
    const run = ++this.run;
    this.report('permission', '等待浏览器允许使用摄像头');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30, max: 30 },
        },
      });
      if (run !== this.run) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack) {
        stream.getTracks().forEach((track) => track.stop());
        throw new DOMException('No video track', 'NotFoundError');
      }
      this.stream = stream;
      this.video.srcObject = stream;
      this.video.muted = true;
      videoTrack.addEventListener(
        'ended',
        () => {
          if (run === this.run) this.stop('摄像头已断开，可重新开启');
        },
        { once: true }
      );
      this.report('connecting', '摄像头已接通，正在等待第一帧画面。');
      await this.video.play();
      if (run !== this.run) return;
      await this.startRecognition(run);
    } catch (error) {
      if (run !== this.run) return;
      const messages = {
        NotAllowedError: navigator.platform.startsWith('Mac') && navigator.maxTouchPoints < 2
          ? '请在网站设置及 Mac「隐私与安全性 → 摄像头」允许镜头。'
          : '请在浏览器的网站设置中允许摄像头，再重试。',
        NotFoundError: '未发现摄像头。连接设备后可在这里重试。',
        NotReadableError: '摄像头暂时无法读取。请检查其他应用是否在使用。',
        AbortError: '连接已中断，请检查摄像头后重试。',
        SecurityError: '此窗口限制了摄像头，请用 Safari 或 Chrome 打开本页。',
      };
      const message = this.stream ? '摄像头画面未能播放，请重试或用系统浏览器打开。' : messages[error.name];
      this.stop(message || '摄像头未能连接，请重新开启。');
    }
  }
  retryRecognition() {
    if (this.state === 'preview' && this.stream) return this.startRecognition(this.run);
  }
  async startRecognition(run) {
    this.report('loading', '正在载入本机手势识别');
    try {
      let workerReady = false;
      if (window.Worker && window.createImageBitmap && window.OffscreenCanvas)
        workerReady = await this.workerSetup(run);
      if (run !== this.run) return;
      if (!workerReady) await this.mainSetup(run);
      if (run !== this.run) return;
      this.lastFrame = -1;
      this.lastTime = -Infinity;
      this.pending = false;
      this.finding();
      this.tick(run);
    } catch {
      if (run === this.run) this.previewOnly();
    }
  }
  previewOnly() {
    cancelAnimationFrame(this.frameRequest);
    this.worker?.terminate();
    this.worker = null;
    this.model?.close();
    this.model = null;
    this.pending = false;
    this.gestures.reset();
    this.cb.lost();
    this.report('preview', '镜头已接通，手势识别暂未就绪。');
  }
  async mainSetup(run) {
    const model = await openHandModel(this.assets);
    if (run !== this.run) {
      model.close();
      return;
    }
    this.model = model;
  }
  workerSetup(run) {
    return new Promise((resolve) => {
      let settled = false,
        worker;
      const finish = (ok) => {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        this.cancelInit = null;
        if (!ok) {
          worker?.terminate();
          if (this.worker === worker) this.worker = null;
        }
        resolve(ok);
      };
      const timeout = setTimeout(() => finish(false), 9000);
      this.cancelInit = () => finish(false);
      try {
        worker = new Worker(new URL('./night-v5/hand-worker.js', document.baseURI));
        this.worker = worker;
        worker.onmessage = (e) => {
          if (run !== this.run) return;
          const msg = e.data;
          if (msg.kind === 'ready') {
            finish(true);
            return;
          }
          if (msg.kind === 'unavailable') {
            if (!settled) finish(false);
            else this.useMainAfterWorker(run);
          } else if (msg.kind === 'hand') {
            this.pending = false;
            this.gestures.accept(
              msg.landmarks,
              msg.time,
              this.video.videoWidth,
              this.video.videoHeight,
              msg.world
            );
          }
        };
        worker.onerror = () => {
          if (!settled) finish(false);
          else this.useMainAfterWorker(run);
        };
        worker.postMessage({ kind: 'init', assets: this.assets });
      } catch {
        finish(false);
      }
    });
  }
  async useMainAfterWorker(run) {
    if (!this.worker || run !== this.run) return;
    this.worker.terminate();
    this.worker = null;
    this.pending = true;
    try {
      await this.mainSetup(run);
      if (run === this.run) this.pending = false;
    } catch {
      if (run === this.run) this.previewOnly();
    }
  }
  tick(run) {
    if (run !== this.run) return;
    this.frameRequest = requestAnimationFrame(() => this.tick(run));
    const now = performance.now(),
      v = this.video;
    if (
      this.pending ||
      document.hidden ||
      v.readyState < 2 ||
      v.currentTime === this.lastFrame ||
      now - this.lastTime < (this.worker ? 33 : 52)
    )
      return;
    this.lastFrame = v.currentTime;
    this.lastTime = now;
    if (this.worker) {
      this.pending = true;
      createImageBitmap(v)
        .then((image) => {
          if (run !== this.run || !this.worker) {
            image.close();
            return;
          }
          this.worker.postMessage({ kind: 'frame', image, time: now }, [image]);
        })
        .catch(() => {
          if (run === this.run) this.useMainAfterWorker(run);
        });
    } else if (this.model) {
      try {
        const result = this.model.detectForVideo(v, now);
        this.gestures.accept(
          result.landmarks[0],
          now,
          v.videoWidth,
          v.videoHeight,
          result.worldLandmarks?.[0]
        );
      } catch {
        this.previewOnly();
      }
    }
  }
  stop(message = '') {
    ++this.run;
    cancelAnimationFrame(this.frameRequest);
    this.cancelInit?.();
    this.cancelInit = null;
    this.worker?.terminate();
    this.worker = null;
    this.model?.close();
    this.model = null;
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.video.pause();
    this.video.srcObject = null;
    this.pending = false;
    this.gestures.reset();
    this.cb.lost();
    this.report('off', message);
  }
}
