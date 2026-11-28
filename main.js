import * as THREE from 'three';
import * as GaussianSplats3D from 'gaussian-splats-3d';

const container = document.getElementById('container');
const loadingEl = document.getElementById('loading');
const loadingBar = document.getElementById('loading-bar');
const loadingLabel = document.getElementById('loading-label');
const infoPanel = document.getElementById('info-panel');
const resetBtn = document.getElementById('reset-btn');
const infoClose = document.getElementById('info-close');

function showError(msg) {
  loadingLabel.textContent = '加载失败：' + msg;
  loadingLabel.style.color = '#ff6b6b';
  const wrap = loadingBar.parentElement;
  if (wrap) wrap.style.display = 'none';
}

window.addEventListener('error', (e) => {
  console.error(e.error || e.message);
  showError(e.message);
});
window.addEventListener('unhandledrejection', (e) => {
  console.error(e.reason);
  const msg = (e.reason && e.reason.message) ? e.reason.message : String(e.reason);
  showError(msg);
});

const viewer = new GaussianSplats3D.Viewer({
  'cameraUp': [0, -1, 0],
  'initialCameraPosition': [0, 2, 8],
  'initialCameraLookAt': [0, 1, 0],
  'useBuiltInControls': true,
  'rootElement': container,
  'controls': {
    'enableDamping': true,
    'dampingFactor': 0.08,
    'minDistance': 0.5,
    'maxDistance': 200,
  },
});

viewer.addSplatScene('point_cloud.splat', {
  'splatAlphaRemovalThreshold': 5,
  'showLoadingUI': false,
  'onProgress': (progress, message) => {
    loadingBar.style.width = Math.max(0, Math.min(100, progress)) + '%';
    if (typeof message === 'string' && message) {
      loadingLabel.textContent = '正在加载… ' + message;
    }
  },
}).then(() => {
  viewer.start();
  loadingEl.classList.add('hidden');
}).catch((err) => {
  showError(err && err.message ? err.message : String(err));
});

function pick(clientX, clientY) {
  if (!viewer.splatMesh || !viewer.camera) return null;
  const renderDimensions = new THREE.Vector2();
  const canvas = (viewer.renderer && viewer.renderer.domElement) || container;
  const rect = canvas.getBoundingClientRect();
  try {
    viewer.getRenderDimensions(renderDimensions);
    viewer.mousePosition.set(clientX - rect.left, clientY - rect.top);
    viewer.raycaster.setFromCameraAndScreenPosition(viewer.camera, viewer.mousePosition, renderDimensions);
    const outHits = [];
    viewer.raycaster.intersectSplatMesh(viewer.splatMesh, outHits);
    return outHits.length > 0 ? outHits[0] : null;
  } catch (e) {
    console.warn('拾取失败:', e);
    return null;
  }
}

function showInfo(hit) {
  const p = hit.origin || { x: 0, y: 0, z: 0 };
  document.getElementById('info-x').textContent = p.x.toFixed(2);
  document.getElementById('info-y').textContent = p.y.toFixed(2);
  document.getElementById('info-z').textContent = p.z.toFixed(2);
  document.getElementById('info-dist').textContent =
    (typeof hit.distance === 'number' ? hit.distance.toFixed(2) : '—');
  infoPanel.classList.add('show');
}

function hideInfo() {
  infoPanel.classList.remove('show');
}

// 区分“点击”与“拖拽旋转”
let downPos = null;
document.addEventListener('pointerdown', (e) => {
  downPos = { x: e.clientX, y: e.clientY };
});
document.addEventListener('pointerup', (e) => {
  if (!downPos) return;
  const dx = e.clientX - downPos.x;
  const dy = e.clientY - downPos.y;
  downPos = null;
  if (Math.sqrt(dx * dx + dy * dy) > 5) return; // 拖拽，忽略
  const hit = pick(e.clientX, e.clientY);
  if (hit) showInfo(hit);
});

infoClose.addEventListener('click', hideInfo);

resetBtn.addEventListener('click', () => {
  if (!viewer.camera) return;
  viewer.camera.position.set(0, 2, 8);
  if (viewer.controls) viewer.controls.target.set(0, 1, 0);
  viewer.camera.lookAt(0, 1, 0);
});

// ==== 卡车上方标注按钮 + 描述菜单 ====
const annotationBtn = document.getElementById('annotation-btn');
const descMenu = document.getElementById('desc-menu');
const descClose = document.getElementById('desc-close');
// 卡车上方的世界坐标（可手动调整：x 左右、y 上下、z 前后）
const annotationWorldPos = new THREE.Vector3(0.32, -1.2, 0.65);
let descOpen = false;

function toggleDesc(force) {
  descOpen = (typeof force === 'boolean') ? force : !descOpen;
  descMenu.classList.toggle('show', descOpen);
}

function updateAnnotation() {
  requestAnimationFrame(updateAnnotation);
  if (!viewer.camera || !viewer.splatMesh) return;
  const rect = container.getBoundingClientRect();
  const v = annotationWorldPos.clone().project(viewer.camera);
  const x = (v.x * 0.5 + 0.5) * rect.width;
  const y = (-v.y * 0.5 + 0.5) * rect.height;
  const behind = v.z > 1 || v.z < -1;
  annotationBtn.style.display = behind ? 'none' : 'flex';
  annotationBtn.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px)`;
  if (descOpen) {
    descMenu.style.transform = `translate(-50%, 0) translate(${x}px, ${y + 26}px)`;
  }
}

// 阻止按钮事件冒泡到 document 的拖拽/拾取逻辑
['pointerdown', 'pointerup'].forEach((evt) => {
  annotationBtn.addEventListener(evt, (e) => e.stopPropagation());
});
annotationBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  toggleDesc();
});
descClose.addEventListener('click', () => toggleDesc(false));

updateAnnotation();
