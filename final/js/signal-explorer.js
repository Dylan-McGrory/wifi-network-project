/* Drag-the-phone signal explorer on the floor plans. */
(function () {
  "use strict";

  var root = document.getElementById("signal-explorer");
  if (!root) return;

  var NS = "http://www.w3.org/2000/svg";
  var svg = root.querySelector("svg");
  var layer = svg.querySelector(".signal-layer");
  var tbody = root.querySelector(".signal-table tbody");
  var result = root.querySelector(".signal-result");
  var floorButton = root.querySelector("[data-switch-floor]");

  root.classList.add("js-ready");

  /* ------------------------------------------------------------ Model */
  // The plan is 760 units wide, treated as a 15 m wide house.
  var UNITS_PER_M = 760 / 15;
  var FLOOR_HEIGHT_M = 3;
  var TX_POWER = 20;      // dBm, typical AP transmit power on 5 GHz
  var LOSS_AT_1M = 46;    // dB, free-space loss at 1 m on 5 GHz
  var PATH_EXP = 2.2;     // how quickly signal fades with distance indoors
  var WALL_LOSS = 5;      // dB per interior wall
  var FLOOR_LOSS = 15;    // dB for the floor between levels
  var FLOOR_OFFSET = [0, 400];

  var APS = [
    { id: "ap1", name: "AP1", where: "Living room", floor: 0, x: 640, y: 200 },
    { id: "ap2", name: "AP2", where: "Kitchen", floor: 0, x: 180, y: 130 },
    { id: "ap3", name: "AP3", where: "Upstairs hallway", floor: 1, x: 300, y: 225 },
    { id: "ap4", name: "AP4", where: "Primary bedroom", floor: 1, x: 640, y: 200 }
  ];

  // Interior walls on each floor: [x1, y1, x2, y2]
  var WALLS = [
    [[300, 40, 300, 220], [500, 40, 500, 380], [20, 220, 500, 220], [130, 220, 130, 380], [400, 220, 400, 380]],
    [[260, 40, 260, 200], [400, 40, 400, 200], [20, 200, 500, 200], [500, 40, 500, 380], [20, 250, 500, 250], [260, 250, 260, 380], [400, 250, 400, 380]]
  ];

  function crosses(ax, ay, bx, by, w) {
    function side(px, py, qx, qy, rx, ry) { return (qx - px) * (ry - py) - (qy - py) * (rx - px); }
    var d1 = side(w[0], w[1], w[2], w[3], ax, ay);
    var d2 = side(w[0], w[1], w[2], w[3], bx, by);
    var d3 = side(ax, ay, bx, by, w[0], w[1]);
    var d4 = side(ax, ay, bx, by, w[2], w[3]);
    return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
  }

  function wallsBetween(floor, ax, ay, bx, by) {
    return WALLS[floor].filter(function (w) { return crosses(ax, ay, bx, by, w); }).length;
  }

  function signal(phone, ap) {
    var dx = (phone.x - ap.x) / UNITS_PER_M;
    var dy = (phone.y - ap.y) / UNITS_PER_M;
    var floors = phone.floor === ap.floor ? 0 : 1;
    var d = Math.max(1, Math.sqrt(dx * dx + dy * dy + Math.pow(floors * FLOOR_HEIGHT_M, 2)));
    var walls;
    if (floors) {
      // The path passes partly through each floor, so average the walls on both.
      walls = Math.round((wallsBetween(0, phone.x, phone.y, ap.x, ap.y) + wallsBetween(1, phone.x, phone.y, ap.x, ap.y)) / 2);
    } else {
      walls = wallsBetween(phone.floor, phone.x, phone.y, ap.x, ap.y);
    }
    var dbm = TX_POWER - (LOSS_AT_1M + 10 * PATH_EXP * Math.log10(d)) - walls * WALL_LOSS - floors * FLOOR_LOSS;
    return { dbm: Math.round(dbm), walls: walls, floors: floors, meters: d };
  }

  function quality(dbm) {
    if (dbm >= -50) return { label: "Excellent", bars: 4, color: "#1a7f37" };
    if (dbm >= -67) return { label: "Good", bars: 3, color: "#2da44e" };
    if (dbm >= -75) return { label: "Fair", bars: 2, color: "#d4a72c" };
    if (dbm >= -85) return { label: "Weak", bars: 1, color: "#e8590c" };
    return { label: "Unusable", bars: 0, color: "#cf222e" };
  }

  /* ------------------------------------------------------------ Drawing */
  function el(name, attrs, parent) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(n);
    return n;
  }

  var lineLayer = el("g", { "class": "signal-lines" }, layer);
  var ringLayer = el("g", { "class": "signal-rings" }, layer);
  var phoneEl = el("g", {
    "class": "phone-marker",
    tabindex: "0",
    role: "button",
    "aria-label": "Phone. Drag it, or use the arrow keys to move it."
  }, layer);
  el("circle", { r: 24, "class": "phone-halo" }, phoneEl);
  el("rect", { x: -9, y: -15, width: 18, height: 30, rx: 4, "class": "phone-body" }, phoneEl);
  el("rect", { x: -6, y: -11, width: 12, height: 20, rx: 1.5, "class": "phone-screen" }, phoneEl);

  var phone = { floor: 0, x: 100, y: 160 };

  function inaway(s) {
    var bits = [];
    if (s.floors) bits.push("1 floor");
    if (s.walls) bits.push(s.walls + (s.walls === 1 ? " wall" : " walls"));
    return bits.length ? bits.join(", ") : "Nothing";
  }

  function barsSvg(n, color) {
    var out = '<svg class="bars" viewBox="0 0 22 16" aria-hidden="true">';
    for (var i = 0; i < 4; i++) {
      var h = 4 + i * 4;
      out += '<rect x="' + (i * 6) + '" y="' + (16 - h) + '" width="4" height="' + h + '" rx="1" fill="' + (i < n ? color : "#d9e2ec") + '"/>';
    }
    return out + "</svg>";
  }

  function render(announce) {
    var oy = FLOOR_OFFSET[phone.floor];
    phoneEl.setAttribute("transform", "translate(" + phone.x + "," + (phone.y + oy) + ")");

    var results = APS.map(function (ap) { return { ap: ap, s: signal(phone, ap) }; });
    var best = results.reduce(function (a, b) { return b.s.dbm > a.s.dbm ? b : a; });

    lineLayer.innerHTML = "";
    ringLayer.innerHTML = "";
    results.forEach(function (r) {
      var joined = r === best;
      var apY = r.ap.y + FLOOR_OFFSET[r.ap.floor];
      if (r.ap.floor === phone.floor) {
        el("line", {
          x1: phone.x, y1: phone.y + oy, x2: r.ap.x, y2: apY,
          "class": "signal-line" + (joined ? " joined" : "")
        }, lineLayer);
      }
      if (joined) el("circle", { cx: r.ap.x, cy: apY, r: 22, "class": "joined-ring" }, ringLayer);
    });

    tbody.innerHTML = "";
    results.forEach(function (r) {
      var q = quality(r.s.dbm);
      var tr = document.createElement("tr");
      if (r === best) tr.className = "joined";
      tr.innerHTML =
        "<th scope=\"row\">" + r.ap.name + " <span class=\"where\">" + r.ap.where + "</span>" +
        (r === best ? " <span class=\"joined-tag\">Joined</span>" : "") + "</th>" +
        "<td class=\"num\">" + r.s.dbm + " dBm</td>" +
        "<td>" + barsSvg(q.bars, q.color) + " " + q.label + "</td>" +
        "<td>" + inaway(r.s) + "</td>";
      tbody.appendChild(tr);
    });

    if (announce) {
      result.textContent = "Your phone is on floor " + (phone.floor + 1) + " and joins " + best.ap.name +
        " (" + best.ap.where.toLowerCase() + ") at " + best.s.dbm + " dBm, the strongest signal it can hear.";
    }
    if (floorButton) floorButton.textContent = phone.floor === 0 ? "Move phone upstairs" : "Move phone downstairs";
  }

  /* ------------------------------------------------------------ Moving the phone */
  function toSvgPoint(evt) {
    var pt = svg.createSVGPoint();
    pt.x = evt.clientX;
    pt.y = evt.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function placeAt(p) {
    var floor = p.y < 390 ? 0 : 1;
    phone.floor = floor;
    phone.x = clamp(p.x, 32, 768);
    phone.y = clamp(p.y - FLOOR_OFFSET[floor], 54, 366);
  }

  var dragging = false;
  var dragged = false;
  var lastDragEnd = 0;

  phoneEl.addEventListener("pointerdown", function (e) {
    dragging = true;
    dragged = false;
    phoneEl.setPointerCapture(e.pointerId);
    phoneEl.classList.add("dragging");
    e.preventDefault();
  });
  phoneEl.addEventListener("pointermove", function (e) {
    if (!dragging) return;
    dragged = true;
    placeAt(toSvgPoint(e));
    render(false);
  });
  function endDrag() {
    if (!dragging) return;
    dragging = false;
    if (dragged) lastDragEnd = Date.now();
    phoneEl.classList.remove("dragging");
    render(true);
  }
  phoneEl.addEventListener("pointerup", endDrag);
  phoneEl.addEventListener("pointercancel", endDrag);

  svg.addEventListener("click", function (e) {
    if (Date.now() - lastDragEnd < 300) return;
    if (phoneEl.contains(e.target)) return;
    placeAt(toSvgPoint(e));
    render(true);
  });

  phoneEl.addEventListener("keydown", function (e) {
    var step = e.shiftKey ? 30 : 10;
    var moves = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    var m = moves[e.key];
    if (m) {
      e.preventDefault();
      phone.x = clamp(phone.x + m[0], 32, 768);
      phone.y = clamp(phone.y + m[1], 54, 366);
      render(true);
    } else if (e.key === "PageUp" || e.key === "PageDown") {
      e.preventDefault();
      phone.floor = e.key === "PageUp" ? 1 : 0;
      render(true);
    }
  });

  if (floorButton) {
    floorButton.addEventListener("click", function () {
      phone.floor = phone.floor === 0 ? 1 : 0;
      render(true);
    });
  }

  render(true);
})();
