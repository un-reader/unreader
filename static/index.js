const SCALE = 30;
const WIDTH = 800;
const HEIGHT = 600;
const MAX_THROW_SPEED = 16;
const THROW_STRENGTH = 1.8;
const SIMULATION_SPEED = 0.5;
const PHYSICS_STEP = 1 / 60;
const MAX_DYNAMIC_BODIES = 120;
const MAX_DRAG_SAMPLES = 8;
const RAGDOLL_SHADES = {
  torso: "#aaa",
  "upper-arm": "#ccc",
  forearm: "#999",
  thigh: "#bbb",
  shin: "#888"
};

const canvas = document.getElementById("physics-canvas");
const context = canvas.getContext("2d", { alpha: false }) || canvas.getContext("2d");
const world = planck.World(planck.Vec2(0, 18));
const controls = document.getElementById("physics-controls");
const status = document.getElementById("physics-status");
const typeNames = ["ball", "box", "triangle", "ragdoll"];
let selectedType = "ball";
let deleteMode = false;
let objects = [];
let dragJoint = null;
let draggedBody = null;
let dragSamples = [];
let joints = [];
let nextRagdollId = 1;
let animationFrame = null;
let previousFrameTime = null;
let physicsAccumulator = 0;

function setStatus(message) {
  status.textContent = message || (objects.length + " / " + MAX_DYNAMIC_BODIES + " bodies · Simulation at 50% speed");
}

function makeControl(label, pressed, action) {
  const button = document.createElement("button");
  button.type = "button";
  button.textContent = label;
  button.setAttribute("aria-pressed", pressed ? "true" : "false");
  button.className = pressed ? "active" : "";
  button.addEventListener("click", action);
  controls.appendChild(button);
  return button;
}

const typeButtons = {};
for (let i = 0; i < typeNames.length; i++) {
  const type = typeNames[i];
  typeButtons[type] = makeControl(type.toUpperCase(), type === selectedType, function () {
    selectedType = type;
    for (let j = 0; j < typeNames.length; j++) {
      const button = typeButtons[typeNames[j]];
      const active = typeNames[j] === selectedType;
      button.className = active ? "active" : "";
      button.setAttribute("aria-pressed", active ? "true" : "false");
    }
    deleteMode = false;
    deleteButton.className = "";
    deleteButton.setAttribute("aria-pressed", "false");
  });
}

const deleteButton = makeControl("DELETE", false, function () {
  deleteMode = !deleteMode;
  deleteButton.className = deleteMode ? "active" : "";
  deleteButton.setAttribute("aria-pressed", deleteMode ? "true" : "false");
  setStatus(deleteMode ? "Delete mode: tap an object to remove it." : "");
});

makeControl("RESET", false, resetObjects);

function createGround() {
  const body = world.createBody({
    type: "static",
    position: planck.Vec2(WIDTH / 2 / SCALE, 580 / SCALE)
  });
  body.createFixture(planck.Box(WIDTH / 2 / SCALE, 20 / SCALE), {
    friction: 0.8,
    restitution: 0
  });

  const createWall = (x, y, halfWidth, halfHeight) => {
    const wall = world.createBody({
      type: "static",
      position: planck.Vec2(x / SCALE, y / SCALE)
    });
    wall.createFixture(planck.Box(halfWidth / SCALE, halfHeight / SCALE), {
      friction: 0.5,
      restitution: 0.15
    });
  };
  createWall(8, HEIGHT / 2, 8, HEIGHT / 2);
  createWall(WIDTH - 8, HEIGHT / 2, 8, HEIGHT / 2);
  createWall(WIDTH / 2, 8, WIDTH / 2, 8);
  return body;
}

const ground = createGround();

function canCreateBodies(count) {
  if (objects.length + count <= MAX_DYNAMIC_BODIES) return true;
  setStatus("Object limit reached. Remove objects or reset the test.");
  return false;
}

function createObject(type, x, y) {
  if (!canCreateBodies(1)) return null;
  const body = world.createDynamicBody(planck.Vec2(x / SCALE, y / SCALE));
  body.setLinearDamping(0.25);
  body.setAngularDamping(1);

  if (type === "ball") {
    body.createFixture(planck.Circle(25 / SCALE), {
      density: 1,
      friction: 0.45,
      restitution: 0.4
    });
  } else if (type === "box") {
    body.createFixture(planck.Box(25 / SCALE, 25 / SCALE), {
      density: 1,
      friction: 0.6,
      restitution: 0.12
    });
  } else {
    body.createFixture(planck.Polygon([
      planck.Vec2(0, -28 / SCALE),
      planck.Vec2(28 / SCALE, 24 / SCALE),
      planck.Vec2(-28 / SCALE, 24 / SCALE)
    ]), {
      density: 1,
      friction: 0.6,
      restitution: 0.18
    });
  }

  body.userData = { type: type };
  objects.push(body);
  setStatus();
  return body;
}

function createRagdoll(x, y) {
  if (!canCreateBodies(11)) return null;
  const pieces = [];
  const ragdollId = nextRagdollId++;
  const part = (type, px, py, size) => {
    const body = world.createDynamicBody(planck.Vec2(px / SCALE, py / SCALE));
    body.setLinearDamping(0.3);
    body.setAngularDamping(0.8);
    if (type === "head") {
      body.createFixture(planck.Circle(18 / SCALE), {
        density: 0.8,
        friction: 0.5,
        restitution: 0.25
      });
    } else {
      body.createFixture(planck.Box(size[0] / SCALE / 2, size[1] / SCALE / 2), {
        density: 0.8,
        friction: 0.5,
        restitution: 0.15
      });
    }
    body.userData = {
      type: "ragdoll",
      part: type,
      ragdollId: ragdollId,
      width: size[0],
      height: size[1]
    };
    objects.push(body);
    pieces.push(body);
    return body;
  };

  const head = part("head", x, y - 53, [36, 36]);
  const torso = part("torso", x, y, [44, 70]);
  const leftUpperArm = part("upper-arm", x - 30, y - 3, [16, 42]);
  const rightUpperArm = part("upper-arm", x + 30, y - 3, [16, 42]);
  const leftForearm = part("forearm", x - 36, y + 39, [14, 42]);
  const rightForearm = part("forearm", x + 36, y + 39, [14, 42]);
  const leftThigh = part("thigh", x - 16, y + 58, [20, 48]);
  const rightThigh = part("thigh", x + 16, y + 58, [20, 48]);
  const leftShin = part("shin", x - 17, y + 106, [18, 48]);
  const rightShin = part("shin", x + 17, y + 106, [18, 48]);

  const join = (a, b, worldAnchor, lowerAngle, upperAngle) => {
    joints.push(world.createJoint(planck.RevoluteJoint({
      lowerAngle: lowerAngle,
      upperAngle: upperAngle,
      enableLimit: true
    }, a, b, worldAnchor)));
  };

  const anchor = (px, py) => planck.Vec2(px / SCALE, py / SCALE);
  join(torso, head, anchor(x, y - 35), -0.5, 0.5);
  join(torso, leftUpperArm, anchor(x - 22, y - 24), -1.1, 1.1);
  join(torso, rightUpperArm, anchor(x + 22, y - 24), -1.1, 1.1);
  join(leftUpperArm, leftForearm, anchor(x - 34, y + 18), -0.2, 2.0);
  join(rightUpperArm, rightForearm, anchor(x + 34, y + 18), -2.0, 0.2);
  join(torso, leftThigh, anchor(x - 12, y + 34), -0.8, 0.8);
  join(torso, rightThigh, anchor(x + 12, y + 34), -0.8, 0.8);
  join(leftThigh, leftShin, anchor(x - 16, y + 82), -0.2, 2.0);
  join(rightThigh, rightShin, anchor(x + 16, y + 82), -0.2, 2.0);
  setStatus();
  return pieces;
}

function stopDragging() {
  if (dragJoint) world.destroyJoint(dragJoint);
  dragJoint = null;
  draggedBody = null;
  dragSamples.length = 0;
}

function removeBody(body) {
  if (!body) return;
  const ragdollId = body.userData && body.userData.ragdollId;
  if (draggedBody && (draggedBody === body || (ragdollId && draggedBody.userData.ragdollId === ragdollId))) stopDragging();

  for (let i = joints.length - 1; i >= 0; i--) {
    const joint = joints[i];
    const bodyA = joint.getBodyA();
    const bodyB = joint.getBodyB();
    const matchA = bodyA === body || (ragdollId && bodyA.userData && bodyA.userData.ragdollId === ragdollId);
    const matchB = bodyB === body || (ragdollId && bodyB.userData && bodyB.userData.ragdollId === ragdollId);
    if (matchA || matchB) {
      world.destroyJoint(joint);
      joints.splice(i, 1);
    }
  }

  for (let i = objects.length - 1; i >= 0; i--) {
    const item = objects[i];
    if (item === body || (ragdollId && item.userData && item.userData.ragdollId === ragdollId)) {
      world.destroyBody(item);
      objects.splice(i, 1);
    }
  }
  setStatus();
}

function resetObjects() {
  stopDragging();
  for (let i = joints.length - 1; i >= 0; i--) world.destroyJoint(joints[i]);
  joints.length = 0;
  for (let i = objects.length - 1; i >= 0; i--) world.destroyBody(objects[i]);
  objects.length = 0;
  nextRagdollId = 1;
  createObject("ball", 400, 100);
  createObject("box", 300, 100);
  createObject("triangle", 500, 100);
  createRagdoll(650, 200);
  draw();
  startAnimation();
}

function canvasPoint(event) {
  const bounds = canvas.getBoundingClientRect();
  const x = (event.clientX - bounds.left - canvas.clientLeft) * WIDTH / canvas.clientWidth;
  const y = (event.clientY - bounds.top - canvas.clientTop) * HEIGHT / canvas.clientHeight;
  return planck.Vec2(Math.max(0, Math.min(WIDTH, x)), Math.max(0, Math.min(HEIGHT, y)));
}

function findBodyAt(point) {
  const worldPoint = planck.Vec2(point.x / SCALE, point.y / SCALE);
  for (let i = objects.length - 1; i >= 0; i--) {
    const body = objects[i];
    const fixture = body.getFixtureList();
    if (fixture && fixture.getShape().testPoint(body.getTransform(), worldPoint)) return body;
  }
  return null;
}

canvas.addEventListener("contextmenu", function (event) { event.preventDefault(); });
canvas.addEventListener("pointerdown", function (event) {
  const point = canvasPoint(event);
  const hit = findBodyAt(point);
  if (event.button === 2 || deleteMode) {
    if (hit) removeBody(hit);
    else if (deleteMode) setStatus("Tap an object to delete it.");
    draw();
    return;
  }

  if (hit) {
    draggedBody = hit;
    dragSamples.length = 0;
    dragSamples.push({ point: point, time: event.timeStamp });
    hit.setAwake(true);
    dragJoint = world.createJoint(planck.MouseJoint({
      target: planck.Vec2(point.x / SCALE, point.y / SCALE),
      maxForce: 500 * hit.getMass(),
      frequencyHz: 5,
      dampingRatio: 0.8
    }, ground, hit));
    if (canvas.setPointerCapture) canvas.setPointerCapture(event.pointerId);
    startAnimation();
    return;
  }

  const added = selectedType === "ragdoll"
    ? createRagdoll(point.x, point.y)
    : createObject(selectedType, point.x, point.y);
  if (added) startAnimation();
});

canvas.addEventListener("pointermove", function (event) {
  if (!dragJoint || !draggedBody) return;
  const point = canvasPoint(event);
  dragJoint.setTarget(planck.Vec2(point.x / SCALE, point.y / SCALE));
  const sample = { point: point, time: event.timeStamp };
  if (dragSamples.length >= MAX_DRAG_SAMPLES) dragSamples.shift();
  dragSamples.push(sample);
  startAnimation();
});

function releaseObject(event) {
  if (!dragJoint) return;
  if (event && draggedBody && event.type === "pointerup") {
    const point = canvasPoint(event);
    const last = dragSamples[dragSamples.length - 1];
    if (!last || point.x !== last.point.x || point.y !== last.point.y) {
      if (dragSamples.length >= MAX_DRAG_SAMPLES) dragSamples.shift();
      dragSamples.push({ point: point, time: event.timeStamp });
    }
  }

  const last = dragSamples[dragSamples.length - 1];
  const cutoff = last ? last.time - 150 : 0;
  let first = null;
  for (let i = 0; i < dragSamples.length; i++) {
    if (dragSamples[i].time >= cutoff) { first = dragSamples[i]; break; }
  }
  const recentLast = dragSamples[dragSamples.length - 1];
  const releasedBody = draggedBody;
  stopDragging();
  if (event && event.type === "pointerup" && releasedBody && first && recentLast && recentLast.time > first.time) {
    const seconds = (recentLast.time - first.time) / 1000;
    const velocity = planck.Vec2(
      ((recentLast.point.x - first.point.x) / SCALE) / seconds,
      ((recentLast.point.y - first.point.y) / SCALE) / seconds
    );
    velocity.mul(THROW_STRENGTH);
    const speed = velocity.length();
    if (speed > MAX_THROW_SPEED) velocity.mul(MAX_THROW_SPEED / speed);
    releasedBody.setLinearVelocity(velocity);
    releasedBody.setAwake(true);
  }
  startAnimation();
}

canvas.addEventListener("pointerup", releaseObject);
canvas.addEventListener("pointercancel", releaseObject);
canvas.addEventListener("lostpointercapture", releaseObject);

function draw() {
  context.fillStyle = "#222";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = "#777";
  context.fillRect(0, 560, WIDTH, 40);

  for (let i = 0; i < objects.length; i++) {
    const body = objects[i];
    const position = body.getPosition();
    context.save();
    context.translate(position.x * SCALE, position.y * SCALE);
    context.rotate(body.getAngle());
    const data = body.userData;
    if (data.type === "ragdoll") {
      if (data.part === "head") {
        context.beginPath();
        context.arc(0, 0, 18, 0, Math.PI * 2);
        context.fillStyle = "#eee";
        context.fill();
        context.strokeStyle = "#111";
        context.lineWidth = 2;
        context.stroke();
        context.fillStyle = "#111";
        context.beginPath();
        context.arc(-6, -2, 2, 0, Math.PI * 2);
        context.arc(6, -2, 2, 0, Math.PI * 2);
        context.fill();
      } else {
        context.fillStyle = RAGDOLL_SHADES[data.part] || "#aaa";
        context.fillRect(-data.width / 2, -data.height / 2, data.width, data.height);
        context.strokeStyle = "#111";
        context.lineWidth = 2;
        context.strokeRect(-data.width / 2, -data.height / 2, data.width, data.height);
      }
    } else if (data.type === "ball") {
      context.beginPath();
      context.arc(0, 0, 25, 0, Math.PI * 2);
      context.fillStyle = "#ddd";
      context.fill();
      context.strokeStyle = "#111";
      context.lineWidth = 2;
      context.stroke();
    } else if (data.type === "box") {
      context.fillStyle = "#999";
      context.fillRect(-25, -25, 50, 50);
      context.strokeStyle = "#111";
      context.lineWidth = 2;
      context.strokeRect(-25, -25, 50, 50);
    } else {
      context.beginPath();
      context.moveTo(0, -28);
      context.lineTo(28, 24);
      context.lineTo(-28, 24);
      context.closePath();
      context.fillStyle = "#eee";
      context.fill();
      context.strokeStyle = "#111";
      context.lineWidth = 2;
      context.stroke();
    }
    context.restore();
  }
}

function hasAwakeBodies() {
  if (dragJoint) return true;
  for (let i = 0; i < objects.length; i++) {
    if (objects[i].isAwake()) return true;
  }
  return false;
}

function startAnimation() {
  if (!document.hidden && animationFrame === null) animationFrame = requestAnimationFrame(animate);
}

function animate(timestamp) {
  animationFrame = null;
  if (document.hidden) return;
  if (previousFrameTime === null) previousFrameTime = timestamp;
  const elapsed = Math.min((timestamp - previousFrameTime) / 1000, 0.1);
  previousFrameTime = timestamp;
  physicsAccumulator += elapsed * SIMULATION_SPEED;
  while (physicsAccumulator >= PHYSICS_STEP) {
    world.step(PHYSICS_STEP);
    physicsAccumulator -= PHYSICS_STEP;
  }
  draw();
  if (hasAwakeBodies()) {
    animationFrame = requestAnimationFrame(animate);
  } else {
    previousFrameTime = null;
    physicsAccumulator = 0;
  }
}

document.addEventListener("visibilitychange", function () {
  if (document.hidden) {
    if (animationFrame !== null) cancelAnimationFrame(animationFrame);
    animationFrame = null;
    previousFrameTime = null;
    physicsAccumulator = 0;
    stopDragging();
  } else {
    draw();
    startAnimation();
  }
});

function initialize() {
  resetObjects();
  setStatus();
}

initialize();
