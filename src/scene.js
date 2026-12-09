// Three.js dollhouse view of one hotel wing: rooms in cross-section, listening points as
// small glowing markers, key tags as labels. Props are GLB models in public/models/
// (generated with Hyper3D Rodin); simple shapes stand in when a model is missing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { CSS2DRenderer, CSS2DObject } from 'three/examples/jsm/renderers/CSS2DRenderer.js';

const W = 4; // room width
const H = 3; // room height
const D = 3; // room depth
const GAP = 0.18;
const DESK_W = 1.5; // night porter's desk, left of the building

const loader = new GLTFLoader();
const modelCache = {};
async function loadModel(name) {
  if (window.__thinWallsNoModels) return null; // used by the software-rendered end-to-end tests
  if (!(name in modelCache)) {
    modelCache[name] = loader
      .loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`)
      .then((g) => g.scene)
      .catch(() => null);
  }
  const m = await modelCache[name];
  return m ? m.clone(true) : null;
}

/** Load a model and report its triangle count (used by tests). */
export async function probeModel(name) {
  const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${name}.glb`);
  let tris = 0;
  g.scene.traverse((o) => {
    if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3;
  });
  return { tris };
}

export class Hotel {
  constructor(container, { onPoint, onRoom }) {
    this.container = container;
    this.onPoint = onPoint;
    this.onRoom = onRoom;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    this.renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    this.renderer.shadowMap.enabled = true;
    // The hotel is static, so shadow maps are redrawn only when something is added
    // (one point-light shadow per room would otherwise cost six extra passes per room per frame).
    this.renderer.shadowMap.autoUpdate = false;
    this.shadowsDirty = 2;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    container.appendChild(this.renderer.domElement);
    this.labels = new CSS2DRenderer();
    this.labels.domElement.className = 'labels';
    container.appendChild(this.labels.domElement);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b1020);
    this.scene.fog = new THREE.Fog(0x0b1020, 40, 90);
    this.camera = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
    this.scene.add(new THREE.HemisphereLight(0x8fa3d6, 0x2a2030, 1.4));
    const moon = new THREE.DirectionalLight(0x9fb4ff, 1.1);
    moon.position.set(-6, 10, 8);
    moon.castShadow = true;
    this.scene.add(moon);

    this.group = new THREE.Group();
    this.scene.add(this.group);
    this.pickables = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.hovered = null;
    this.clock = new THREE.Clock();

    this.renderer.domElement.addEventListener('pointermove', (e) => this.#hover(e));
    this.renderer.domElement.addEventListener('click', (e) => this.#click(e));
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => this.#frame());
  }

  resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.labels.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.#frameCamera();
  }

  /** Build the wing for a level. */
  build(level) {
    this.level = level;
    // CSS2D labels live in the DOM, so remove them explicitly before dropping the old wing
    this.group.traverse((o) => {
      if (o.isCSS2DObject) o.element.remove();
    });
    this.group.clear();
    this.pickables = [];
    this.rooms = {};
    this.markers = {};
    const floors = [...new Set(level.rooms.map((r) => r.floor))].sort();
    this.minFloor = Math.min(...floors);
    this.cols = Math.max(...level.rooms.map((r) => r.col)) + 1;
    this.floors = floors.length;

    const wallMat = new THREE.MeshStandardMaterial({ color: 0x6e5d84, roughness: 0.9 });
    const floorMat = new THREE.MeshStandardMaterial({ color: 0x3b2a22, roughness: 0.8 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x2a2030, roughness: 1 });

    for (const r of level.rooms) {
      const c = this.roomCenter(r);
      const g = new THREE.Group();
      g.position.copy(c);
      const back = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.1), wallMat.clone());
      back.material.color.offsetHSL(((r.col * 37 + r.floor * 11) % 7) / 70 - 0.04, 0, 0);
      const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.1), new THREE.MeshBasicMaterial({ color: 0x31407a }));
      win.position.set(-W / 2 + 1.0, H * 0.58, -D / 2 + 0.06);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.06, 0.12), trimMat);
      sill.position.set(-W / 2 + 1.0, H * 0.58 - 0.58, -D / 2 + 0.1);
      back.position.set(0, H / 2, -D / 2);
      back.receiveShadow = true;
      const floor = new THREE.Mesh(new THREE.BoxGeometry(W, 0.1, D), floorMat);
      floor.receiveShadow = true;
      const ceil = new THREE.Mesh(new THREE.BoxGeometry(W + GAP, 0.12, D), trimMat);
      ceil.position.y = H;
      const left = new THREE.Mesh(new THREE.BoxGeometry(0.1, H, D), trimMat);
      left.position.set(-W / 2, H / 2, 0);
      const right = left.clone();
      right.position.set(W / 2, H / 2, 0);
      // door on the back wall (to the corridor behind)
      const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.9, 2, 0.05), new THREE.MeshStandardMaterial({ color: 0x6b3f22, roughness: 0.6 }));
      doorMesh.position.set(W / 2 - 0.8, 1, -D / 2 + 0.08);
      const lamp = new THREE.PointLight(0xffc27a, 0.8, 8, 1.4);
      lamp.position.set(0, H - 0.4, 0);
      lamp.castShadow = true;
      g.add(back, win, sill, floor, ceil, left, right, doorMesh, lamp);
      for (const m of [back, floor]) {
        m.userData = { room: r.id };
        this.pickables.push(m);
      }
      const label = this.#label(`<div class="room-no">${r.id}</div><div class="tag" data-room="${r.id}"></div>`);
      label.position.set(-W / 2 + 0.55, H - 0.35, -D / 2 + 0.1);
      g.add(label);
      this.group.add(g);
      this.rooms[r.id] = { group: g, lamp, back, label, props: new THREE.Group(), door: doorMesh };
      g.add(this.rooms[r.id].props);
      this.#furnish(r.id);
    }

    const totalW = this.cols * (W + GAP);
    const topY = this.floors * (H + GAP);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.6, 0.35, D + 0.4), new THREE.MeshStandardMaterial({ color: 0x3a2433, roughness: 0.9 }));
    roof.position.set(0, topY + 0.1, 0);
    const ground = new THREE.Mesh(new THREE.BoxGeometry(totalW + 4, 0.3, D + 3), new THREE.MeshStandardMaterial({ color: 0x151827, roughness: 1 }));
    ground.position.set(0, -0.2, 0.5);
    ground.receiveShadow = true;
    const sign = this.#label('<div class="hotel-sign">HOTEL HALCYON</div>');
    sign.position.set(0, topY + 0.55, D / 2);
    this.group.add(roof, ground, sign);
    this.#porterDesk(totalW);
    for (const p of level.points) this.#addMarker(p);
    this.#dirty();
    this.#frameCamera();
  }

  roomCenter(r) {
    const x = (r.col - (this.cols - 1) / 2) * (W + GAP);
    const y = (r.floor - this.minFloor) * (H + GAP);
    return new THREE.Vector3(x, y, 0);
  }

  #frameCamera() {
    if (!this.level) return;
    const extra = DESK_W + 0.6; // the porter's desk stands left of the building
    const width = this.cols * (W + GAP) + extra + 0.4;
    const cx = -extra / 2;
    const height = this.floors * (H + GAP) + 1;
    const fov = (this.camera.fov * Math.PI) / 180;
    const distH = height / 2 / Math.tan(fov / 2);
    const distW = width / 2 / Math.tan(fov / 2) / this.camera.aspect;
    // distances are to the open front of the rooms (z = D / 2)
    const dist = Math.max(distH, distW) * 1.1 + D / 2;
    this.camera.position.set(cx, height / 2, dist);
    this.camera.lookAt(cx, height / 2 - 0.2, 0);
  }

  #addMarker(p) {
    const rooms = p.rooms.map((id) => this.level.rooms.find((r) => r.id === id));
    let pos;
    if (p.kind === 'door') {
      pos = this.roomCenter(rooms[0]).add(new THREE.Vector3(W / 2 - 0.8, 1.4, -D / 2 + 0.25));
    } else if (p.kind === 'wall') {
      pos = this.roomCenter(rooms[0]).add(this.roomCenter(rooms[1])).multiplyScalar(0.5).add(new THREE.Vector3(0, H / 2, D / 2 - 0.2));
    } else {
      pos = this.roomCenter(rooms[0]).add(this.roomCenter(rooms[1])).multiplyScalar(0.5).add(new THREE.Vector3(0, H / 2 + GAP / 2, D / 2 - 0.2));
    }
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.22, 0.045, 12, 32),
      new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.9 }),
    );
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe9b8 }));
    const hit = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), new THREE.MeshBasicMaterial({ visible: false }));
    const m = new THREE.Group();
    m.add(ring, core, hit);
    m.position.copy(pos);
    if (p.kind === 'vent') ring.rotation.x = Math.PI / 2;
    hit.userData = { point: p.id };
    this.pickables.push(hit);
    const label = this.#label(`<div class="point-label">${p.kind === 'door' ? 'door' : p.kind === 'wall' ? 'wall' : 'vent'}</div>`);
    label.position.set(0, -0.42, 0);
    m.add(label);
    this.group.add(m);
    this.markers[p.id] = { group: m, ring, core, heard: false, playing: false };
  }

  /** Screen position (client px) of a listening point or a room's middle; used by the capture script. */
  screenPos(kind, id) {
    const obj = kind === 'point' ? this.markers[id]?.group : this.rooms[id]?.group;
    if (!obj) return null;
    const v = new THREE.Vector3();
    obj.getWorldPosition(v);
    if (kind === 'room') v.y += 0.6;
    v.project(this.camera);
    const rect = this.renderer.domElement.getBoundingClientRect();
    return { x: rect.left + ((v.x + 1) / 2) * rect.width, y: rect.top + ((1 - v.y) / 2) * rect.height };
  }

  setPlaying(pointId, playing) {
    const mk = this.markers[pointId];
    if (mk) mk.playing = playing;
    if (playing && mk) mk.heard = true;
  }

  /** Show which guest's key hangs on a room (or clear it). */
  setTag(roomId, text) {
    const el = this.rooms[roomId].label.element.querySelector('.tag');
    el.textContent = text ?? '';
    el.classList.toggle('on', !!text);
  }

  /** Light up rooms and show occupants' props once solved. */
  async reveal(level) {
    const byRoom = {};
    for (const [g, r] of Object.entries(level.solution)) byRoom[r] = level.guests.find((x) => x.id === g);
    let i = 0;
    for (const r of level.rooms) {
      const room = this.rooms[r.id];
      const guest = byRoom[r.id];
      const delay = i++ * 350;
      setTimeout(() => {
        room.lampTarget = guest ? 6 : 0.6;
      }, delay);
      if (guest) {
        let k = 0;
        for (const s of guest.sounds) {
          const obj = (await loadModel(s)) ?? placeholderProp(s);
          fitInto(obj, PROP_SIZE[s] ?? 1);
          const [x, z] = PROP_SLOTS[k % PROP_SLOTS.length];
          obj.position.x = x;
          obj.position.y += 0.05; // fitInto already rested it on y = 0
          obj.position.z = z;
          obj.traverse((o) => {
            if (o.isMesh) o.castShadow = true;
          });
          room.props.add(obj);
          this.#dirty();
          k++;
        }
      }
    }
  }

  async #furnish(roomId) {
    const bed = (await loadModel('bed')) ?? placeholderBed();
    fitInto(bed, 1.9);
    bed.position.x = 0.7;
    bed.position.y += 0.05;
    bed.position.z = -0.55;
    bed.traverse((o) => {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
      }
    });
    this.rooms[roomId]?.group.add(bed);
    this.#dirty();
  }

  /** The night porter's desk in front of the building: key rack and the dawn bell. */
  async #porterDesk(totalW) {
    const desk = new THREE.Group();
    desk.position.set(-totalW / 2 - DESK_W / 2 - 0.4, -0.05, D / 2 - 0.6);
    const top = new THREE.Mesh(new THREE.BoxGeometry(DESK_W, 0.75, 0.6), new THREE.MeshStandardMaterial({ color: 0x4a2c1c, roughness: 0.7 }));
    top.position.y = 0.375;
    top.castShadow = top.receiveShadow = true;
    desk.add(top);
    const lamp = new THREE.PointLight(0xffc27a, 3, 3.5);
    lamp.position.set(0, 1.6, 0.6);
    desk.add(lamp);
    this.group.add(desk);
    this.desk = desk;
    this.deskLamp = lamp;
    const [rack, bell] = await Promise.all([loadModel('keyrack'), loadModel('bell')]);
    if (rack) {
      fitInto(rack, 0.8);
      rack.position.x = -0.3;
      rack.position.y += 0.75;
      rack.position.z = -0.12;
      desk.add(rack);
      this.#dirty();
    }
    if (bell) {
      fitInto(bell, 0.28);
      bell.position.x = 0.58;
      bell.position.z = 0.1;
      bell.position.y += 0.75;
      desk.add(bell);
      this.#dirty();
    }
  }

  /** Ending: Mr. Abbott leaves his music box on the porter's desk. */
  async leaveOnDesk(name) {
    const desk = this.desk;
    const obj = await loadModel(name);
    if (!obj || !desk || this.desk !== desk) return;
    fitInto(obj, 0.3);
    obj.position.x = 0.22;
    obj.position.y += 0.75;
    obj.position.z = 0.12;
    obj.rotation.y = 0.5;
    desk.add(obj);
    this.#dirty();
    this.deskLamp.intensity = 6;
  }

  #label(html) {
    const div = document.createElement('div');
    div.innerHTML = html;
    return new CSS2DObject(div);
  }

  #setPointer(e) {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObjects(this.pickables, false)[0]?.object.userData;
  }

  #hover(e) {
    const hit = this.#setPointer(e);
    this.hovered = hit ?? null;
    this.renderer.domElement.style.cursor = hit ? 'pointer' : 'default';
  }

  #click(e) {
    const hit = this.#setPointer(e);
    if (hit?.point) this.onPoint?.(hit.point);
    else if (hit?.room) this.onRoom?.(hit.room);
  }

  #dirty() {
    this.shadowsDirty = 2;
  }

  #frame() {
    if (this.shadowsDirty > 0) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowsDirty--;
    }
    const t = this.clock.getElapsedTime();
    for (const [id, mk] of Object.entries(this.markers ?? {})) {
      const hot = this.hovered?.point === id;
      const s = mk.playing ? 1.25 + 0.2 * Math.sin(t * 8) : hot ? 1.2 : 1 + 0.06 * Math.sin(t * 2 + id.length);
      mk.group.scale.setScalar(s);
      mk.ring.material.color.set(mk.playing ? 0x9fe3ff : mk.heard ? 0xc9a8ff : 0xffd27a);
    }
    for (const [id, room] of Object.entries(this.rooms ?? {})) {
      const target = room.lampTarget ?? 0.8;
      room.lamp.intensity += (target - room.lamp.intensity) * 0.06;
      const hot = this.hovered?.room === id;
      room.back.material.emissive?.set(hot ? 0x221a33 : 0x000000);
    }
    this.renderer.render(this.scene, this.camera);
    this.labels.render(this.scene, this.camera);
  }

  snapshot() {
    return this.renderer.domElement.toDataURL('image/png');
  }
}

function fitInto(obj, size) {
  const box = new THREE.Box3().setFromObject(obj);
  const s = box.getSize(new THREE.Vector3());
  const k = size / Math.max(s.x, s.y, s.z, 1e-3);
  obj.scale.multiplyScalar(k);
  const box2 = new THREE.Box3().setFromObject(obj);
  obj.position.y -= box2.min.y;
}

// Largest dimension of each revealed prop (room is 4 wide, bed 1.9). Sized for readability
// from the dollhouse camera rather than strict real-world scale.
const PROP_SIZE = { cello: 1.5, baby: 1.3, parrot: 1.3, sewing: 1.15, drip: 1.0, snore: 0.95, cough: 0.95, dog: 0.95, radio: 0.9, laughter: 0.9, clock: 0.8, typewriter: 0.8, footsteps: 0.8, purr: 0.8, kettle: 0.75, harmonica: 0.75, musicbox: 0.75 };
// Free floor left of the bed: back-left corner, then front-left.
const PROP_SLOTS = [[-1.3, -0.75], [-0.85, 0.75]];
const PROP_COLORS = { snore: 0x7f8fb0, parrot: 0x3fae5a, typewriter: 0x333333, cello: 0x8a4b22, drip: 0x6fb7ff, cough: 0xd0d0d0, baby: 0xf7c6d9, dog: 0xa0673a, clock: 0xc9a14a, kettle: 0xb0b0b8, radio: 0x7a4a2a, sewing: 0x222222, footsteps: 0x5a3a2a, laughter: 0x445566, purr: 0xe08a2e, harmonica: 0xc0c0c0, musicbox: 0xd9b26a };
function placeholderProp(sound) {
  const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.4, 0), new THREE.MeshStandardMaterial({ color: PROP_COLORS[sound] ?? 0x999999, roughness: 0.6, flatShading: true }));
  const g = new THREE.Group();
  g.add(m);
  return g;
}
function placeholderBed() {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.35, 1.9), new THREE.MeshStandardMaterial({ color: 0x4a3326 }));
  frame.position.y = 0.18;
  const sheet = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.12, 1.5), new THREE.MeshStandardMaterial({ color: 0xd9d4c7 }));
  sheet.position.set(0, 0.41, 0.15);
  const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.12, 0.3), new THREE.MeshStandardMaterial({ color: 0xf2efe6 }));
  pillow.position.set(0, 0.45, -0.75);
  g.add(frame, sheet, pillow);
  return g;
}
