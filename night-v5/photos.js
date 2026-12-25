'use strict';

/* 我们的圣诞树增补层
   - 把 7 张照片缩小挂在树上，跟着树一起转
   - 「展开星河」炸开后再「收拢光树」归拢时，照片由树心缩回各自的位置
   - 点照片打开放大查看
   - 完成态显示一行祝福
*/
(() => {
  const layer = document.getElementById('photo-layer');
  const viewer = document.getElementById('photo-viewer');
  const pvImg = document.getElementById('pv-img');
  const pvCount = document.getElementById('pv-count');
  if (!layer || !viewer || !pvImg) return;

  // y：0 在树顶，1 在树脚；th：绕树的角度（正弦分量朝屏幕内侧为正）
  const PHOTOS = [
    { src: 'photos/p1.jpg', y: 0.268, th: -0.62, rot: -7 },
    { src: 'photos/p2.jpg', y: 0.372, th: 0.52, rot: 6 },
    { src: 'photos/p3.jpg', y: 0.482, th: -0.22, rot: -4 },
    { src: 'photos/p4.jpg', y: 0.592, th: 0.98, rot: 5 },
    { src: 'photos/p5.jpg', y: 0.704, th: -0.86, rot: -5 },
    { src: 'photos/p6.jpg', y: 0.436, th: 2.55, rot: 4 },
    { src: 'photos/p7.jpg', y: 0.792, th: 0.12, rot: 3 },
  ];

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const smooth = (a, b, x) => {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };

  /* ---------- 建照片节点 ---------- */
  const items = PHOTOS.map((p, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'photo';
    b.style.setProperty('--r', p.rot + 'deg');
    b.setAttribute('aria-label', '放大查看照片 ' + (i + 1));
    const img = document.createElement('img');
    img.src = p.src;
    img.alt = '';
    img.draggable = false;
    img.decoding = 'async';
    b.appendChild(img);
    // 别让按住照片时把树的拖拽也触发
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    b.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openViewer(i);
    });
    layer.appendChild(b);
    return { b, p, popped: false };
  });

  /* ---------- 放大查看 ---------- */
  let current = -1;

  function showPhoto(i) {
    current = (i + PHOTOS.length) % PHOTOS.length;
    const p = PHOTOS[current];
    pvImg.src = p.src;
    pvImg.alt = '照片 ' + (current + 1);
    pvCount.textContent = current + 1 + ' / ' + PHOTOS.length;
    viewer.classList.add('open');
    viewer.setAttribute('aria-hidden', 'false');
  }

  function openViewer(i) {
    showPhoto(i);
  }

  function closeViewer() {
    viewer.classList.remove('open');
    viewer.setAttribute('aria-hidden', 'true');
    current = -1;
  }

  function stepViewer(d) {
    if (current < 0) return;
    showPhoto(current + d);
  }

  viewer.querySelector('.pv-backdrop').addEventListener('click', closeViewer);
  viewer.querySelector('.pv-close').addEventListener('click', closeViewer);
  viewer.querySelector('.pv-prev').addEventListener('click', (e) => {
    e.stopPropagation();
    stepViewer(-1);
  });
  viewer.querySelector('.pv-next').addEventListener('click', (e) => {
    e.stopPropagation();
    stepViewer(1);
  });

  // 捕获阶段先吃掉，免得 Esc 又把星河收起来
  document.addEventListener(
    'keydown',
    (e) => {
      if (current < 0) return;
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.preventDefault();
        closeViewer();
      } else if (e.key === 'ArrowLeft') {
        e.stopImmediatePropagation();
        stepViewer(-1);
      } else if (e.key === 'ArrowRight') {
        e.stopImmediatePropagation();
        stepViewer(1);
      }
    },
    true
  );

  /* ---------- 每帧更新 ---------- */
  let shown = 0; // 0 隐藏 → 1 完整挂在树上
  let last = performance.now();
  let lastTall = 0;

  function measure() {
    const tall = winterEve.scene.box.tall;
    const w = Math.max(30, Math.min(64, tall * 0.088));
    layer.style.setProperty('--photo-w', w.toFixed(1) + 'px');
    lastTall = tall;
  }

  function tick(now) {
    requestAnimationFrame(tick);
    const dt = Math.min(0.06, Math.max(0.001, (now - last) / 1000));
    last = now;

    const ev = winterEve;
    if (!ev || !ev.scene || !ev.scene.box) return;
    const box = ev.scene.box;
    if (Math.abs(box.tall - lastTall) > 0.5) measure();

    // 完成 + 没有散成星河时显示；scatter 回落（归拢）过程中慢慢缩回树上
    const on = ev.phase === 'complete' && (ev.scatter || 0) < 0.42;
    const target = on ? 1 : 0;
    const rate = on ? 1 / 1.15 : 1 / 0.35;
    const delta = target - shown;
    if (delta !== 0) {
      const step = Math.sign(delta) * Math.min(Math.abs(delta), dt * rate);
      shown = clamp(shown + step, 0, 1);
    }

    document.body.classList.toggle('blessing-on', ev.phase === 'complete');

    if (shown <= 0.0005) {
      for (const it of items) {
        it.b.style.setProperty('--o', '0');
        it.b.style.pointerEvents = 'none';
        it.b.style.visibility = 'hidden';
        it.popped = false;
      }
      return;
    }

    const cx0 = box.cx;
    const cy0 = box.top + box.tall * 0.44;
    const angle = ev.angle;

    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const p = it.p;

      // 每张错开一点，像星屑依次落在树上
      const local = clamp((shown - i * 0.045) / (1 - 6 * 0.045), 0, 1);
      if (local <= 0.001) {
        it.b.style.setProperty('--o', '0');
        it.b.style.visibility = 'hidden';
        it.b.style.pointerEvents = 'none';
        it.popped = false;
        continue;
      }

      const e = easeOutCubic(local);

      // 树身某高度上的半径（取自作者源码里光子树的形状公式）
      const r = (0.006 + 0.316 * Math.pow(p.y, 0.944)) * 0.92;
      const x3 = Math.cos(p.th) * r;
      const z3 = Math.sin(p.th) * r;
      const pt = projectCeremony(box, x3, p.y, z3, angle);

      // 朝向：正值朝向屏幕外；背面的照片藏起来
      const facing = Math.sin(p.th - angle);
      const vis = smooth(-0.18, 0.22, facing);
      if (vis <= 0.001) {
        it.b.style.setProperty('--o', '0');
        it.b.style.visibility = 'hidden';
        it.b.style.pointerEvents = 'none';
        continue;
      }

      // 从树心缩回各自的位置
      const px = cx0 + (pt.x - cx0) * e;
      const py = cy0 + (pt.y - cy0) * e;

      const s = (2.4 - 1.4 * e) * (0.9 + 0.1 * vis);
      const o = Math.min(1, local * 1.8) * vis;

      it.b.style.visibility = 'visible';
      it.b.style.left = px.toFixed(1) + 'px';
      it.b.style.top = py.toFixed(1) + 'px';
      it.b.style.setProperty('--s', s.toFixed(3));
      it.b.style.setProperty('--o', o.toFixed(3));
      it.b.style.pointerEvents = local > 0.45 ? 'auto' : 'none';
      it.b.style.zIndex = String(100 + Math.round((facing + 1) * 50));

      if (!it.popped && local > 0.05) {
        it.popped = true;
        it.b.classList.remove('pop');
        void it.b.offsetWidth;
        it.b.classList.add('pop');
        setTimeout(() => it.b.classList.remove('pop'), 1400);
      }
      if (shown <= 0.04) it.popped = false;
    }
  }

  measure();
  window.addEventListener('resize', () => {
    // 等场景完成 resize 后的下一帧再量
    setTimeout(measure, 80);
  });
  requestAnimationFrame(tick);
})();
