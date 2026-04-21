const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");

const W = canvas.width;
const H = canvas.height;
const START_ID = "center";

const stops = [
  { id: START_ID, name: "Parcel Center", x: 92, y: 508, kind: "hub", color: "#6f4b2a" },
  { id: "bakery", name: "Bakery", x: 206, y: 184, kind: "shop", color: "#e75858" },
  { id: "school", name: "School", x: 420, y: 118, kind: "school", color: "#3d78cf" },
  { id: "library", name: "Library", x: 768, y: 158, kind: "library", color: "#7b68b6" },
  { id: "house", name: "Maple House", x: 812, y: 398, kind: "home", color: "#f0a93a" },
  { id: "store", name: "Market", x: 540, y: 434, kind: "shop", color: "#18a17d" },
  { id: "clinic", name: "Clinic", x: 292, y: 392, kind: "clinic", color: "#d84886" },
];

const roads = [
  { id: "center-clinic", name: "Depot Road", a: [92, 508], b: [292, 392], status: "open" },
  { id: "clinic-store", name: "Market Connector", a: [292, 392], b: [540, 434], status: "open" },
  { id: "store-house", name: "Maple Road", a: [540, 434], b: [812, 398], status: "open" },
  { id: "bakery-school", name: "Bakery Hill", a: [206, 184], b: [420, 118], status: "open" },
  { id: "school-library", name: "Library Lane", a: [420, 118], b: [768, 158], status: "open" },
  { id: "bakery-clinic", name: "Pink Street", a: [206, 184], b: [292, 392], status: "open" },
  { id: "school-store", name: "School Cutover", a: [420, 118], b: [540, 434], status: "open" },
  { id: "library-house", name: "Maple Library Road", a: [768, 158], b: [812, 398], status: "open" },
  { id: "center-bakery", name: "Bakery Depot Road", a: [92, 508], b: [206, 184], status: "open" },
  { id: "clinic-school", name: "School Clinic Road", a: [292, 392], b: [420, 118], status: "open" },
  { id: "store-library", name: "Library Market Road", a: [540, 434], b: [768, 158], status: "open" },
];

const roadGraph = buildRoadGraph();
const trafficRoads = ["school-store", "store-house", "clinic-store", "school-library"];
const closureRoads = ["library-house", "center-clinic", "bakery-school", "store-library"];

const state = {
  mode: "planning",
  selected: [],
  message: "Click stops to plan your route. Try to avoid zigzags!",
  routeType: "player",
  truck: { x: stops[0].x, y: stops[0].y, segment: 0, t: 0 },
  drivingRoute: [],
  miles: 0,
  orionRoute: [],
  orionMiles: 0,
  eventMessage: "Roads clear. Add traffic or a closure for a new challenge.",
  eventsOpen: false,
  trafficStep: 0,
  closureStep: 0,
  stars: 0,
  level: "Route Hero in Training",
};

const buttons = [
  { id: "events", label: "Road Events", x: 690, y: 482, w: 264, h: 38 },
  { id: "orion", label: "Ask Helper", x: 690, y: 536, w: 112, h: 44 },
  { id: "drive", label: "Drive", x: 814, y: 536, w: 74, h: 44 },
  { id: "reset", label: "Reset", x: 900, y: 536, w: 54, h: 44 },
];

function getStop(id) {
  return stops.find((stop) => stop.id === id);
}

function dist(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y) / 70;
}

function pointKey(point) {
  return point.x + "," + point.y;
}

function buildRoadGraph() {
  const nodes = new Map();
  const edges = new Map();

  function nodeFor(x, y) {
    const key = x + "," + y;
    if (!nodes.has(key)) nodes.set(key, { x, y, key });
    if (!edges.has(key)) edges.set(key, []);
    return nodes.get(key);
  }

  for (const road of roads) {
    const a = nodeFor(road.a[0], road.a[1]);
    const b = nodeFor(road.b[0], road.b[1]);
    const distance = Math.hypot(a.x - b.x, a.y - b.y);
    edges.get(a.key).push({ key: b.key, distance, road });
    edges.get(b.key).push({ key: a.key, distance, road });
  }

  return { nodes, edges };
}

function shortestRoadPath(from, to) {
  const startKey = pointKey(from);
  const endKey = pointKey(to);
  const distances = new Map();
  const previous = new Map();
  const unvisited = new Set(roadGraph.nodes.keys());

  for (const key of unvisited) distances.set(key, Infinity);
  distances.set(startKey, 0);

  while (unvisited.size) {
    let currentKey = null;
    let currentDistance = Infinity;
    for (const key of unvisited) {
      const distance = distances.get(key);
      if (distance < currentDistance) {
        currentDistance = distance;
        currentKey = key;
      }
    }

    if (!currentKey || currentKey === endKey) break;
    unvisited.delete(currentKey);

    for (const edge of roadGraph.edges.get(currentKey) || []) {
      if (edge.road.status === "closed") continue;
      if (!unvisited.has(edge.key)) continue;
      const multiplier = edge.road.status === "traffic" ? 2.6 : 1;
      const nextDistance = currentDistance + edge.distance * multiplier;
      if (nextDistance < distances.get(edge.key)) {
        distances.set(edge.key, nextDistance);
        previous.set(edge.key, currentKey);
      }
    }
  }

  const points = [];
  let key = endKey;
  while (key) {
    const node = roadGraph.nodes.get(key);
    if (!node) break;
    points.unshift({ x: node.x, y: node.y });
    if (key === startKey) break;
    key = previous.get(key);
  }

  if (!points.length || pointKey(points[0]) !== startKey) {
    return { points: [from, to], miles: dist(from, to) };
  }

  return { points, miles: (distances.get(endKey) || 0) / 70 };
}

function roadRoutePoints(route) {
  const stopsInOrder = [getStop(START_ID), ...route.map(getStop)];
  const points = [];

  for (let i = 0; i < stopsInOrder.length - 1; i++) {
    const leg = shortestRoadPath(stopsInOrder[i], stopsInOrder[i + 1]).points;
    points.push(...(i === 0 ? leg : leg.slice(1)));
  }

  return points;
}

function routeMiles(route) {
  if (!route.length) return 0;
  let total = 0;
  let prev = getStop(START_ID);
  for (const id of route) {
    const next = getStop(id);
    total += shortestRoadPath(prev, next).miles;
    prev = next;
  }
  return total;
}

function deliveryCount(route) {
  return route.filter((id) => id !== START_ID).length;
}

function hasReturnToHub(route) {
  return route[route.length - 1] === START_ID;
}

function clearOrionAfterEvent() {
  if (state.mode !== "planning") return;
  state.orionRoute = [];
  state.orionMiles = 0;
}

function setRoadStatus(id, status) {
  const road = roads.find((item) => item.id === id);
  if (road) road.status = status;
  return road;
}

function clearTraffic() {
  for (const road of roads) {
    if (road.status === "traffic") road.status = "open";
  }
}

function clearClosure() {
  for (const road of roads) {
    if (road.status === "closed") road.status = "open";
  }
}

function activeEvents() {
  return roads
    .filter((road) => road.status !== "open")
    .map((road) => ({ name: road.name, status: road.status }));
}

function eventSummary() {
  const events = activeEvents();
  if (!events.length) return "Roads clear";
  if (events.length === 1) {
    const event = events[0];
    return (event.status === "traffic" ? "Traffic: " : "Closed: ") + event.name;
  }
  return "Traffic and closure active";
}

function eventsMenuRect() {
  return { x: 690, y: 360, w: 264, h: 112 };
}

function eventsMenuButtons() {
  const panel = eventsMenuRect();
  const pad = 10;
  const btnH = 32;
  const btnW = Math.floor((panel.w - pad * 2 - 12) / 3);
  const x0 = panel.x + pad;
  const y0 = panel.y + 58;
  return [
    { id: "traffic", label: "Traffic", x: x0, y: y0, w: btnW, h: btnH },
    { id: "closure", label: "Closure", x: x0 + btnW + 6, y: y0, w: btnW, h: btnH },
    { id: "clear", label: "Clear", x: x0 + (btnW + 6) * 2, y: y0, w: btnW, h: btnH },
  ];
}

function canReachAllStopsWithClosure(closedRoadId) {
  const startKey = pointKey(getStop(START_ID));
  const seen = new Set([startKey]);
  const queue = [startKey];

  while (queue.length) {
    const key = queue.shift();
    for (const edge of roadGraph.edges.get(key) || []) {
      if (edge.road.status === "closed" || edge.road.id === closedRoadId) continue;
      if (seen.has(edge.key)) continue;
      seen.add(edge.key);
      queue.push(edge.key);
    }
  }

  return stops.every((stop) => seen.has(pointKey(stop)));
}

function addTrafficEvent() {
  clearTraffic();
  const roadId = trafficRoads[state.trafficStep % trafficRoads.length];
  state.trafficStep += 1;
  const road = setRoadStatus(roadId, "traffic");
  clearOrionAfterEvent();
  state.eventMessage = "Traffic: " + road.name + ". Dispatch AI may reroute.";
  state.message = "Traffic added. Ask the Dispatch AI Helper to compare routes.";
}

function addClosureEvent() {
  clearClosure();
  for (let i = 0; i < closureRoads.length; i++) {
    const roadId = closureRoads[(state.closureStep + i) % closureRoads.length];
    if (!canReachAllStopsWithClosure(roadId)) continue;
    state.closureStep = state.closureStep + i + 1;
    const road = setRoadStatus(roadId, "closed");
    clearOrionAfterEvent();
    state.eventMessage = "Closed: " + road.name + ". All stops reachable.";
    state.message = "Road closed. The Dispatch AI Helper will avoid it and keep the route solvable.";
    return;
  }
  state.eventMessage = "No safe closure found. The town stays open.";
  state.message = "That closure would trap a stop, so the game skipped it.";
}

function clearEvents() {
  clearTraffic();
  clearClosure();
  clearOrionAfterEvent();
  state.eventMessage = "Roads clear. Add traffic or a closure for a new challenge.";
  state.message = "Road events cleared. Keep planning your route.";
}

function computeOrionRoute() {
  const unvisited = stops.filter((stop) => stop.id !== START_ID).map((stop) => stop.id);
  const route = [];
  let current = getStop(START_ID);

  while (unvisited.length) {
    unvisited.sort((aId, bId) =>
      shortestRoadPath(current, getStop(aId)).miles - shortestRoadPath(current, getStop(bId)).miles
    );
    const nextId = unvisited.shift();
    route.push(nextId);
    current = getStop(nextId);
  }

  return [...twoOpt(route), START_ID];
}

function twoOpt(route) {
  let best = route.slice();
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 0; i < best.length - 1; i++) {
      for (let j = i + 1; j < best.length; j++) {
        const candidate = best.slice(0, i).concat(best.slice(i, j + 1).reverse(), best.slice(j + 1));
        if (routeMiles([...candidate, START_ID]) + 0.001 < routeMiles([...best, START_ID])) {
          best = candidate;
          improved = true;
        }
      }
    }
  }
  return best;
}

function drawBackground() {
  ctx.fillStyle = "#d7edc7";
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#9ad4df";
  ctx.fillRect(0, 0, W, 72);
  ctx.fillStyle = "#fff7dc";
  ctx.beginPath();
  ctx.arc(842, 52, 30, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#9db581";
  ctx.lineWidth = 2;
  for (let x = 18; x < W; x += 48) {
    ctx.beginPath();
    ctx.moveTo(x, 72);
    ctx.lineTo(x + 18, 620);
    ctx.stroke();
  }

  for (const road of roads) {
    const [ax, ay] = road.a;
    const [bx, by] = road.b;
    ctx.strokeStyle = "#9aa6aa";
    ctx.lineWidth = 30;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = road.status === "closed" ? "#c4c8ca" : "#e2e6e8";
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();

    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 2;
    ctx.setLineDash([12, 12]);
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(bx, by);
    ctx.stroke();
    ctx.setLineDash([]);

    if (road.status === "traffic") drawTrafficRoad(road);
    if (road.status === "closed") drawClosedRoad(road);
  }
}

function roadMidpoint(road) {
  return {
    x: (road.a[0] + road.b[0]) / 2,
    y: (road.a[1] + road.b[1]) / 2,
  };
}

function drawTrafficRoad(road) {
  const [ax, ay] = road.a;
  const [bx, by] = road.b;
  ctx.strokeStyle = "#e85d2a";
  ctx.lineWidth = 8;
  ctx.setLineDash([10, 10]);
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.setLineDash([]);

  const mid = roadMidpoint(road);
  ctx.fillStyle = "#ffcf42";
  ctx.strokeStyle = "#1d252c";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mid.x, mid.y, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1d252c";
  ctx.font = "bold 14px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("!", mid.x, mid.y + 1);
}

function drawClosedRoad(road) {
  const mid = roadMidpoint(road);
  ctx.save();
  ctx.translate(mid.x, mid.y);
  ctx.rotate(Math.atan2(road.b[1] - road.a[1], road.b[0] - road.a[0]));
  ctx.fillStyle = "#f5f0df";
  ctx.strokeStyle = "#1d252c";
  ctx.lineWidth = 2;
  ctx.fillRect(-34, -12, 68, 24);
  ctx.strokeRect(-34, -12, 68, 24);
  ctx.fillStyle = "#c43c32";
  for (let x = -30; x < 34; x += 18) {
    ctx.fillRect(x, -10, 9, 20);
  }
  ctx.restore();
}

function drawBuilding(stop) {
  const selectedIndex = state.selected.indexOf(stop.id);
  const isHub = stop.id === START_ID;
  ctx.save();
  ctx.translate(stop.x, stop.y);

  ctx.fillStyle = stop.color;
  if (isHub) {
    ctx.fillRect(-34, -28, 68, 56);
    ctx.fillStyle = "#f1cc56";
    ctx.fillRect(-18, -8, 36, 36);
  } else if (stop.kind === "home") {
    ctx.beginPath();
    ctx.moveTo(-32, -2);
    ctx.lineTo(0, -34);
    ctx.lineTo(32, -2);
    ctx.closePath();
    ctx.fill();
    ctx.fillRect(-24, -2, 48, 36);
  } else {
    ctx.fillRect(-30, -28, 60, 56);
    ctx.fillStyle = "#fff4b4";
    ctx.fillRect(-18, -16, 14, 16);
    ctx.fillRect(6, -16, 14, 16);
  }

  if (!isHub || selectedIndex >= 0) {
    ctx.fillStyle = selectedIndex >= 0 ? "#f4bf36" : "#ffffff";
    ctx.strokeStyle = "#1d252c";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(28, -28, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#1d252c";
    ctx.font = "bold 14px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(selectedIndex >= 0 ? String(selectedIndex + 1) : "?", 28, -28);
  }

  ctx.restore();

  ctx.fillStyle = "#1d252c";
  ctx.font = "bold 15px Arial";
  ctx.textAlign = "center";
  ctx.textBaseline = "top";
  ctx.fillText(stop.name, stop.x, stop.y + 38);
}

function drawRoute(route, color, width, dash) {
  if (!route.length) return;
  const points = roadRoutePoints(route);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawTruck(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#5f3b20";
  ctx.fillRect(-24, -13, 42, 25);
  ctx.fillStyle = "#7b4d28";
  ctx.fillRect(10, -9, 22, 21);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(15, -5, 9, 8);
  ctx.fillStyle = "#f1cc56";
  ctx.fillRect(-16, -7, 14, 14);
  ctx.fillStyle = "#1d252c";
  ctx.beginPath();
  ctx.arc(-13, 14, 6, 0, Math.PI * 2);
  ctx.arc(20, 14, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawPanel() {
  ctx.fillStyle = "#fffef7";
  ctx.fillRect(16, 12, 496, 60);
  ctx.strokeStyle = "#1d252c";
  ctx.lineWidth = 3;
  ctx.strokeRect(16, 12, 496, 60);

  ctx.fillStyle = "#1d252c";
  ctx.font = "bold 20px Arial";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Dispatch AI Route Quest", 32, 18);
  ctx.font = "12px Arial";
  ctx.fillText("Role: " + state.level, 32, 40);
  ctx.fillText(state.message, 32, 54);

  const playerMiles = routeMiles(state.selected);
  const orionLabel = state.orionRoute.length || state.mode === "complete"
    ? (state.orionMiles || routeMiles(computeOrionRoute())).toFixed(1)
    : "--";
  ctx.fillStyle = "#fffef7";
  ctx.fillRect(534, 12, 410, 60);
  ctx.strokeStyle = "#1d252c";
  ctx.strokeRect(534, 12, 410, 60);

  ctx.fillStyle = "#1d252c";
  ctx.font = "bold 12px Arial";
  ctx.fillText("Your route: " + (state.selected.length ? playerMiles.toFixed(1) : "--") + " miles", 552, 18);
  ctx.fillText("Dispatch AI Helper: " + orionLabel + " miles", 552, 34);
  ctx.fillText("Road event: " + eventSummary(), 552, 50);
}

function drawButtons() {
  for (const button of buttons) {
    const isPrimary = button.id === "orion";
    const isOpen = button.id === "events" && state.eventsOpen;
    ctx.fillStyle = isPrimary ? "#0f7c6f" : "#f4bf36";
    if (isOpen) ctx.fillStyle = "#ffcf42";
    ctx.fillRect(button.x, button.y, button.w, button.h);
    ctx.strokeStyle = "#1d252c";
    ctx.lineWidth = 3;
    ctx.strokeRect(button.x, button.y, button.w, button.h);
    ctx.fillStyle = isPrimary ? "#ffffff" : "#1d252c";
    ctx.font = "bold 15px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2);
  }
}

function render() {
  drawBackground();
  if (state.orionRoute.length) drawRoute(state.orionRoute, "#0f7c6f", 7, [8, 8]);
  drawRoute(state.selected, "#f4bf36", 8);
  for (const stop of stops) drawBuilding(stop);

  if (state.mode === "driving") {
    drawTruck(state.truck.x, state.truck.y);
  } else {
    drawTruck(getStop(START_ID).x, getStop(START_ID).y);
  }

  drawPanel();
  drawLegend();
  if (state.eventsOpen) drawEventsMenu();
  drawButtons();
}

function drawEventsMenu() {
  const panel = eventsMenuRect();
  ctx.fillStyle = "#fffef7";
  ctx.fillRect(panel.x, panel.y, panel.w, panel.h);
  ctx.strokeStyle = "#1d252c";
  ctx.lineWidth = 3;
  ctx.strokeRect(panel.x, panel.y, panel.w, panel.h);

  ctx.fillStyle = "#1d252c";
  ctx.font = "bold 14px Arial";
  ctx.textAlign = "left";
  ctx.textBaseline = "top";
  ctx.fillText("Road Events (optional)", panel.x + 12, panel.y + 10);
  ctx.font = "12px Arial";
  ctx.fillText("Try a challenge, then Ask Helper to compare routes.", panel.x + 12, panel.y + 30);

  for (const button of eventsMenuButtons()) {
    ctx.fillStyle = "#f4bf36";
    ctx.fillRect(button.x, button.y, button.w, button.h);
    ctx.strokeStyle = "#1d252c";
    ctx.lineWidth = 3;
    ctx.strokeRect(button.x, button.y, button.w, button.h);
    ctx.fillStyle = "#1d252c";
    ctx.font = "bold 13px Arial";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2);
  }
}

function drawLegend() {
  ctx.fillStyle = "#fffef7";
  ctx.fillRect(18, 528, 650, 74);
  ctx.strokeStyle = "#1d252c";
  ctx.strokeRect(18, 528, 650, 74);
  ctx.fillStyle = "#1d252c";
  ctx.font = "bold 15px Arial";
  ctx.textAlign = "left";
  ctx.fillText("Mission: choose every delivery stop, then click the parcel center to return.", 34, 544);
  ctx.font = "14px Arial";
  ctx.fillText("Gold road path = your plan. Green dashed path = Dispatch AI Helper route. Press F for fullscreen.", 34, 572);
}

function canvasPoint(evt) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((evt.clientX - rect.left) / rect.width) * W,
    y: ((evt.clientY - rect.top) / rect.height) * H,
  };
}

function clickStop(point) {
  if (state.mode !== "planning") return false;
  for (const stop of stops) {
    if (Math.hypot(point.x - stop.x, point.y - stop.y) < 48) {
      if (stop.id === START_ID) {
        if (hasReturnToHub(state.selected)) {
          state.selected.pop();
          state.orionRoute = [];
          state.orionMiles = 0;
          state.message = "Return leg removed. Click the parcel center when you are ready to head back.";
        } else if (deliveryCount(state.selected) < 6) {
          state.message = "Deliver every package first, then click the parcel center to return.";
        } else {
          state.selected.push(START_ID);
          state.orionRoute = [];
          state.orionMiles = 0;
          state.message = "Return planned. Ask the helper or drive your route!";
        }
        render();
        return true;
      }

      if (hasReturnToHub(state.selected)) {
        state.message = "Route is closed. Click the parcel center to reopen it before changing stops.";
        render();
        return true;
      }

      const index = state.selected.indexOf(stop.id);
      if (index >= 0) {
        state.selected.splice(index, 1);
      } else {
        state.selected.push(stop.id);
      }
      state.orionRoute = [];
      state.orionMiles = 0;
      state.message = deliveryCount(state.selected) === 6
        ? "All deliveries planned. Now click the parcel center to return."
        : "Nice. Keep choosing stops in the order you want to visit.";
      render();
      return true;
    }
  }
  return false;
}

function clickButton(point) {
  const hit = buttons.find((button) =>
    point.x >= button.x && point.x <= button.x + button.w && point.y >= button.y && point.y <= button.y + button.h
  );
  if (!hit) return false;
  if (hit.id === "events") {
    if (state.mode !== "planning") {
      state.message = "Road events can change before driving starts.";
      render();
      return true;
    }
    state.eventsOpen = !state.eventsOpen;
    state.message = state.eventsOpen
      ? "Pick a road event, then Ask Helper to see how routing changes."
      : "Keep planning your route.";
    render();
    return true;
  }
  if (hit.id === "orion") showOrion();
  if (hit.id === "drive") startDrive();
  if (hit.id === "reset") resetGame();
  render();
  return true;
}

function clickEventsMenu(point) {
  if (!state.eventsOpen) return false;
  const panel = eventsMenuRect();
  const inside = point.x >= panel.x && point.x <= panel.x + panel.w && point.y >= panel.y && point.y <= panel.y + panel.h;
  if (!inside) return false;
  if (state.mode !== "planning") return true;

  const hit = eventsMenuButtons().find((button) =>
    point.x >= button.x && point.x <= button.x + button.w && point.y >= button.y && point.y <= button.y + button.h
  );
  if (!hit) return true;
  if (hit.id === "traffic") addTrafficEvent();
  if (hit.id === "closure") addClosureEvent();
  if (hit.id === "clear") clearEvents();
  state.eventsOpen = false;
  render();
  return true;
}

function showOrion() {
  state.orionRoute = computeOrionRoute();
  state.orionMiles = routeMiles(state.orionRoute);
  state.message = activeEvents().length
    ? "Dispatch AI checked the road event and found a reachable route."
    : "Dispatch AI reduces zigzags by sorting stops into a shorter path.";
}

function startDrive() {
  if (state.mode === "driving") return;
  if (deliveryCount(state.selected) < 6) {
    state.message = "Choose all six delivery stops before driving.";
    return;
  }
  if (!hasReturnToHub(state.selected)) {
    state.message = "Click the parcel center as your final stop before driving.";
    return;
  }
  state.mode = "driving";
  state.drivingRoute = roadRoutePoints(state.selected);
  state.truck = { x: state.drivingRoute[0].x, y: state.drivingRoute[0].y, segment: 0, t: 0 };
  state.miles = routeMiles(state.selected);
  state.orionRoute = state.orionRoute.length ? state.orionRoute : computeOrionRoute();
  state.orionMiles = routeMiles(state.orionRoute);
  state.message = "Driving the route. Watch how the path connects each stop.";
}

function resetGame() {
  clearTraffic();
  clearClosure();
  state.mode = "planning";
  state.selected = [];
  state.message = "Click stops to plan your route. Try to avoid zigzags!";
  state.routeType = "player";
  state.drivingRoute = [];
  state.truck = { x: stops[0].x, y: stops[0].y, segment: 0, t: 0 };
  state.miles = 0;
  state.orionRoute = [];
  state.orionMiles = 0;
  state.eventMessage = "Roads clear. Add traffic or a closure for a new challenge.";
  state.stars = 0;
}

function update(dt) {
  if (state.mode !== "driving" || state.drivingRoute.length < 2) return;
  const from = state.drivingRoute[state.truck.segment];
  const to = state.drivingRoute[state.truck.segment + 1];
  const segmentDistance = Math.max(1, Math.hypot(to.x - from.x, to.y - from.y));
  state.truck.t += (dt * 170) / segmentDistance;
  if (state.truck.t >= 1) {
    state.truck.segment += 1;
    state.truck.t = 0;
    if (state.truck.segment >= state.drivingRoute.length - 1) {
      state.mode = "complete";
      const finalPoint = state.drivingRoute[state.drivingRoute.length - 1];
      state.truck.x = finalPoint.x;
      state.truck.y = finalPoint.y;
      finishScore();
      return;
    }
  }
  const nextFrom = state.drivingRoute[state.truck.segment];
  const nextTo = state.drivingRoute[state.truck.segment + 1];
  state.truck.x = nextFrom.x + (nextTo.x - nextFrom.x) * state.truck.t;
  state.truck.y = nextFrom.y + (nextTo.y - nextFrom.y) * state.truck.t;
}

function finishScore() {
  const saved = Math.max(0, state.miles - state.orionMiles);
  if (saved < 0.2) state.stars = 3;
  else if (saved < 1.5) state.stars = 2;
  else state.stars = 1;
  state.message = saved < 0.2
    ? "Route complete! You matched the Dispatch AI Helper and avoided extra miles."
    : "Route complete! The Dispatch AI Helper found " + saved.toFixed(1) + " fewer miles.";
}

function frame() {
  update(1 / 60);
  render();
  requestAnimationFrame(frame);
}

canvas.addEventListener("click", (evt) => {
  const point = canvasPoint(evt);
  if (clickEventsMenu(point)) return;
  if (clickButton(point)) return;
  const closedMenu = state.eventsOpen;
  if (closedMenu) state.eventsOpen = false;
  const hitStop = clickStop(point);
  if (!hitStop && closedMenu) render();
});

window.addEventListener("keydown", (evt) => {
  if (evt.key.toLowerCase() === "f") {
    if (!document.fullscreenElement) canvas.requestFullscreen().catch(() => {});
    else document.exitFullscreen().catch(() => {});
  }
  if (evt.key.toLowerCase() === "e" && state.mode === "planning") {
    state.eventsOpen = !state.eventsOpen;
    render();
  }
});

window.advanceTime = (ms) => {
  const steps = Math.max(1, Math.round(ms / (1000 / 60)));
  for (let i = 0; i < steps; i++) update(1 / 60);
  render();
};

window.render_game_to_text = () => {
  const payload = {
    coordinateSystem: "Canvas pixels; origin top-left; x right; y down.",
    mode: state.mode,
    selectedRoute: state.selected.map((id) => getStop(id).name),
    playerMiles: Number(routeMiles(state.selected).toFixed(2)),
    orionRoute: (state.orionRoute.length ? state.orionRoute : computeOrionRoute()).map((id) => getStop(id).name),
    orionMiles: Number((state.orionMiles || routeMiles(computeOrionRoute())).toFixed(2)),
    roadEvents: activeEvents(),
    eventsOpen: state.eventsOpen,
    truck: { x: Number(state.truck.x.toFixed(1)), y: Number(state.truck.y.toFixed(1)), segment: state.truck.segment },
    stars: state.stars,
    message: state.message,
  };
  return JSON.stringify(payload);
};

render();
requestAnimationFrame(frame);
