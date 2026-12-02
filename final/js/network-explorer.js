/* Interactive house network diagram: explore parts, trace a connection, unplug things. */
(function () {
  "use strict";

  var root = document.getElementById("network-explorer");
  if (!root) return;

  var NS = "http://www.w3.org/2000/svg";
  var svg = root.querySelector("svg");
  var tabs = root.querySelectorAll("[data-mode-tab]");
  var panels = root.querySelectorAll("[data-panel]");
  var parts = svg.querySelectorAll(".part");
  var assocLayer = svg.querySelector(".assoc-layer");
  var traceLayer = svg.querySelector(".trace-layer");
  var markLayer = svg.querySelector(".mark-layer");
  var reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  root.classList.add("js-ready");

  /* ------------------------------------------------------------ Part info */
  var INFO = {
    internet: ["Internet line", "The cable, fiber or phone line from the internet provider. Every device in the house shares this one connection to the outside world."],
    modem: ["Modem", "Converts the internet provider's signal into Ethernet. It is the house's single link to the internet."],
    router: ["Router", "The gateway between the home network and the internet. It gives each device an IP address (DHCP), lets all devices share one public IP address (NAT) and acts as a firewall."],
    "main-switch": ["Main PoE switch", "The center of the wired network, in the network closet. Every cable in the house ends here, directly or through the upstairs switch. It powers AP1 and AP2 over their Ethernet cables."],
    uplink: ["Uplink", "The single Ethernet cable between the main switch and the upstairs switch. Everything on the second floor (AP3, AP4 and the desktop) shares it."],
    "upstairs-switch": ["Upstairs PoE switch", "Extends the wired network to the second floor so only one cable has to run between floors. It powers AP3 and AP4 and connects the office desktop."],
    "eth-ground": ["Ethernet runs, floor 1", "Cables in the ground-floor ceiling and walls, from the main switch to AP1, AP2 and the TV's wall port. Each run also carries power to its AP (PoE)."],
    "eth-up": ["Ethernet runs, floor 2", "Cables in the upstairs ceiling, from the upstairs switch to AP3 and AP4, carrying both data and power."],
    ap1: ["AP1, living room", "A ceiling-mounted access point that turns Ethernet into Wi-Fi for the living room. Powered by the main switch."],
    ap2: ["AP2, kitchen", "Covers the kitchen, dining room and entry. Powered by the main switch."],
    ap3: ["AP3, upstairs hallway", "Covers the hallway, office and smaller bedrooms. Powered by the upstairs switch, so it depends on the uplink."],
    ap4: ["AP4, primary bedroom", "Covers the primary bedroom. Powered by the upstairs switch, so it depends on the uplink."],
    wallport: ["Wall port", "An Ethernet jack in the wall, wired back to the main switch. The TV plugs in here instead of using Wi-Fi."],
    tv: ["TV", "Wired through the wall port. Streaming video over a cable is steadier and leaves Wi-Fi airtime for devices that have to be wireless."],
    desktop: ["Desktop", "Plugged straight into the upstairs switch with a short cable, so it gets a dedicated wired connection."],
    "kitchen-laptop": ["Laptop, kitchen", "Connected over Wi-Fi to AP2, the strongest access point it can hear."],
    "living-phone": ["Phone, living room", "Connected over Wi-Fi to AP1 on the living room ceiling."],
    "hallway-phone": ["Phone, upstairs hallway", "Connected over Wi-Fi to AP3 in the hallway."],
    "bedroom-laptop": ["Laptop, primary bedroom", "Connected over Wi-Fi to AP4 on the bedroom ceiling."]
  };

  /* ------------------------------------------------------------ Mode tabs */
  var mode = "explore";

  function setMode(next) {
    mode = next;
    tabs.forEach(function (t) {
      var on = t.getAttribute("data-mode-tab") === next;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
    });
    panels.forEach(function (p) {
      p.hidden = p.getAttribute("data-panel") !== next;
    });
    svg.setAttribute("data-mode", next);
    clearSelection();
    stopTrace();
    off.clear();
    renderUnplug();
  }

  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { setMode(t.getAttribute("data-mode-tab")); });
    t.addEventListener("keydown", function (e) {
      var dir = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (!dir) return;
      e.preventDefault();
      var next = tabs[(i + dir + tabs.length) % tabs.length];
      next.focus();
      setMode(next.getAttribute("data-mode-tab"));
    });
  });

  /* ------------------------------------------------------------ Explore */
  var infoBox = root.querySelector(".part-info");

  function select(id) {
    svg.classList.add("has-selection");
    parts.forEach(function (p) {
      p.classList.toggle("selected", p.getAttribute("data-part") === id);
    });
    var info = INFO[id];
    if (info && infoBox) {
      infoBox.innerHTML = "";
      var h = document.createElement("h3");
      h.textContent = info[0];
      var para = document.createElement("p");
      para.textContent = info[1];
      infoBox.appendChild(h);
      infoBox.appendChild(para);
    }
  }

  function clearSelection() {
    svg.classList.remove("has-selection");
    parts.forEach(function (p) { p.classList.remove("selected"); });
    if (infoBox) infoBox.innerHTML = "";
  }

  parts.forEach(function (p) {
    var id = p.getAttribute("data-part");
    p.addEventListener("click", function (e) {
      e.stopPropagation();
      onPart(id);
    });
    p.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onPart(id);
      }
    });
  });

  svg.addEventListener("click", function () {
    if (mode === "explore") clearSelection();
  });

  function onPart(id) {
    if (mode === "explore") {
      select(id);
    } else if (mode === "trace" && PATHS[id]) {
      deviceSelect.value = id;
      startTrace(id);
    } else if (mode === "unplug" && TOGGLES[id]) {
      toggle(id);
    }
  }

  /* ------------------------------------------------------------ Trace */
  var UPSTAIRS_TO_INTERNET = [
    { text: "Down the uplink to the main PoE switch", type: "uplink", pts: [[135, 259], [100, 259], [88, 259], [88, 443], [140, 443]] },
    { text: "Main switch to the router", type: "ethernet", pts: [[140, 443], [140, 413]] },
    { text: "Router to the modem", type: "ethernet", pts: [[140, 413], [140, 383]] },
    { text: "Modem out to the internet", type: "isp", pts: [[140, 383], [68, 383], [38, 383]] }
  ];
  var GROUND_TO_INTERNET = UPSTAIRS_TO_INTERNET.slice(1);

  var PATHS = {
    "bedroom-laptop": {
      name: "laptop in the primary bedroom",
      hops: [
        { text: "Wi-Fi to AP4 on the bedroom ceiling", type: "wifi", pts: [[618, 276], [660, 161]] },
        { text: "AP4's Ethernet run to the upstairs PoE switch", type: "ethernet", pts: [[660, 161], [660, 160], [130, 160], [130, 259], [135, 259]] }
      ].concat(UPSTAIRS_TO_INTERNET)
    },
    "hallway-phone": {
      name: "phone in the upstairs hallway",
      hops: [
        { text: "Wi-Fi to AP3 on the hallway ceiling", type: "wifi", pts: [[437, 274], [400, 161]] },
        { text: "AP3's Ethernet run to the upstairs PoE switch", type: "ethernet", pts: [[400, 161], [400, 160], [130, 160], [130, 259], [135, 259]] }
      ].concat(UPSTAIRS_TO_INTERNET)
    },
    desktop: {
      name: "office desktop",
      hops: [
        { text: "Short cable to the upstairs PoE switch", type: "ethernet", pts: [[215, 271], [192, 276], [180, 276], [180, 259], [135, 259]] }
      ].concat(UPSTAIRS_TO_INTERNET)
    },
    "kitchen-laptop": {
      name: "laptop in the kitchen",
      hops: [
        { text: "Wi-Fi to AP2 on the kitchen ceiling", type: "wifi", pts: [[348, 440], [350, 331]] },
        { text: "AP2's Ethernet run to the main PoE switch", type: "ethernet", pts: [[350, 331], [350, 330], [192, 330], [192, 443], [140, 443]] }
      ].concat(GROUND_TO_INTERNET)
    },
    "living-phone": {
      name: "phone in the living room",
      hops: [
        { text: "Wi-Fi to AP1 on the living room ceiling", type: "wifi", pts: [[592, 442], [610, 331]] },
        { text: "AP1's Ethernet run to the main PoE switch", type: "ethernet", pts: [[610, 331], [610, 330], [192, 330], [192, 443], [140, 443]] }
      ].concat(GROUND_TO_INTERNET)
    },
    tv: {
      name: "TV",
      hops: [
        { text: "Cable to the wall port, then the in-wall run to the main PoE switch", type: "ethernet", pts: [[675, 412], [690, 428], [690, 459], [712, 459], [712, 330], [192, 330], [192, 443], [140, 443]] }
      ].concat(GROUND_TO_INTERNET)
    }
  };

  var TYPE_LABEL = { wifi: "Wi-Fi", ethernet: "Ethernet", uplink: "Uplink", isp: "ISP line" };
  var deviceSelect = root.querySelector("#trace-device");
  var goButton = root.querySelector("#trace-go");
  var hopList = root.querySelector(".hops");
  var traceStatus = root.querySelector(".trace-status");
  var raf = null;

  function el(name, attrs) {
    var n = document.createElementNS(NS, name);
    for (var k in attrs) n.setAttribute(k, attrs[k]);
    return n;
  }

  function stopTrace() {
    if (raf) cancelAnimationFrame(raf);
    raf = null;
    traceLayer.innerHTML = "";
    if (hopList) hopList.innerHTML = "";
    if (traceStatus) traceStatus.textContent = "";
  }

  function startTrace(id) {
    stopTrace();
    var dev = PATHS[id];
    if (!dev) return;

    var items = [];
    dev.hops.forEach(function (h) {
      var li = document.createElement("li");
      li.textContent = h.text + " ";
      var badge = document.createElement("span");
      badge.className = "link-type " + (h.type === "isp" ? "isp" : h.type);
      badge.textContent = TYPE_LABEL[h.type];
      li.appendChild(badge);
      hopList.appendChild(li);
      items.push(li);

      traceLayer.appendChild(el("polyline", {
        points: h.pts.map(function (p) { return p.join(","); }).join(" "),
        "class": "trace-line" + (h.type === "wifi" ? " wifi" : "")
      }));
    });

    var segs = [];
    var total = 0;
    dev.hops.forEach(function (h, i) {
      for (var k = 0; k < h.pts.length - 1; k++) {
        var a = h.pts[k], b = h.pts[k + 1];
        var len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        segs.push({ a: a, b: b, len: len, start: total, hop: i });
        total += len;
      }
    });

    var dot = el("circle", { r: 7, "class": "trace-dot", cx: segs[0].a[0], cy: segs[0].a[1] });
    traceLayer.appendChild(dot);
    traceStatus.textContent = "Sending data from the " + dev.name + "…";

    function finish() {
      var last = segs[segs.length - 1];
      dot.setAttribute("cx", last.b[0]);
      dot.setAttribute("cy", last.b[1]);
      items.forEach(function (li) { li.className = "done"; });
      traceStatus.textContent = "Reached the internet in " + dev.hops.length + " hops. The reply comes back along the same path in reverse.";
      raf = null;
    }

    if (reduceMotion) { finish(); return; }

    var speed = 240; // diagram units per second
    var t0 = performance.now();
    function frame(now) {
      var dist = Math.min(total, (now - t0) / 1000 * speed);
      var seg = segs[segs.length - 1];
      for (var s = 0; s < segs.length; s++) {
        if (dist <= segs[s].start + segs[s].len) { seg = segs[s]; break; }
      }
      var t = seg.len ? (dist - seg.start) / seg.len : 1;
      dot.setAttribute("cx", seg.a[0] + (seg.b[0] - seg.a[0]) * t);
      dot.setAttribute("cy", seg.a[1] + (seg.b[1] - seg.a[1]) * t);
      items.forEach(function (li, i) {
        li.className = i < seg.hop ? "done" : i === seg.hop ? "active" : "";
      });
      if (dist < total) raf = requestAnimationFrame(frame);
      else finish();
    }
    raf = requestAnimationFrame(frame);
  }

  if (goButton) goButton.addEventListener("click", function () { startTrace(deviceSelect.value); });

  /* ------------------------------------------------------------ Unplug */
  var TOGGLES = { internet: "Internet line", uplink: "Uplink", ap1: "AP1", ap2: "AP2", ap3: "AP3", ap4: "AP4" };
  var MARKS = { internet: [38, 383], uplink: [88, 350], ap1: [610, 331], ap2: [350, 331], ap3: [400, 161], ap4: [660, 161] };
  var AP_FLOOR = { ap1: "down", ap2: "down", ap3: "up", ap4: "up" };
  var AP_POS = { ap1: [610, 331], ap2: [350, 331], ap3: [400, 161], ap4: [660, 161] };
  var DEVICES = [
    { id: "kitchen-laptop", name: "Laptop, kitchen", aps: ["ap2", "ap1", "ap3"], pos: [348, 440] },
    { id: "living-phone", name: "Phone, living room", aps: ["ap1", "ap2", "ap4"], pos: [592, 442] },
    { id: "tv", name: "TV (wired)", wired: "down" },
    { id: "hallway-phone", name: "Phone, upstairs hallway", aps: ["ap3", "ap4", "ap2"], pos: [437, 274] },
    { id: "bedroom-laptop", name: "Laptop, primary bedroom", aps: ["ap4", "ap3", "ap1"], pos: [618, 276] },
    { id: "desktop", name: "Desktop, office (wired)", wired: "up" }
  ];

  var off = new Set();
  var toggleButtons = root.querySelectorAll("[data-toggle]");
  var resetButton = root.querySelector("[data-reset]");
  var statusList = root.querySelector(".device-status");
  var summary = root.querySelector(".unplug-summary");

  function toggle(id) {
    if (off.has(id)) off.delete(id); else off.add(id);
    renderUnplug();
  }

  toggleButtons.forEach(function (b) {
    b.addEventListener("click", function () { toggle(b.getAttribute("data-toggle")); });
  });
  if (resetButton) resetButton.addEventListener("click", function () { off.clear(); renderUnplug(); });

  function deviceState(d) {
    var floor, ap = null, moved = false;
    if (d.wired) {
      floor = d.wired;
    } else {
      for (var i = 0; i < d.aps.length; i++) {
        if (!off.has(d.aps[i])) { ap = d.aps[i]; moved = i > 0; break; }
      }
      if (!ap) return { cls: "offline", text: "No connection: every access point it can reach is off." };
      floor = AP_FLOOR[ap];
    }
    var via = ap ? "AP" + ap.slice(2) : "its cable";
    var lead = d.wired ? "Plugged in" : "Connected to " + via;
    if (floor === "up" && off.has("uplink")) {
      return { cls: "no-internet", ap: ap, text: lead + ", but no internet: the uplink to the main switch is cut." };
    }
    if (off.has("internet")) {
      return { cls: "no-internet", ap: ap, text: lead + ", but no internet: the internet line is down." };
    }
    if (moved) {
      return { cls: "online", ap: ap, text: "Online through " + via + ". Its usual AP is off, so it moved to a farther one with a weaker signal." };
    }
    return { cls: "online", ap: ap, text: d.wired ? "Online over its cable." : "Online through " + via + "." };
  }

  function renderUnplug() {
    var active = mode === "unplug";
    parts.forEach(function (p) {
      var id = p.getAttribute("data-part");
      p.classList.toggle("is-off", active && off.has(id));
      p.classList.remove("status-online", "status-no-internet", "status-offline");
    });
    toggleButtons.forEach(function (b) {
      b.setAttribute("aria-pressed", off.has(b.getAttribute("data-toggle")) ? "true" : "false");
    });
    assocLayer.innerHTML = "";
    markLayer.innerHTML = "";
    if (statusList) statusList.innerHTML = "";
    if (!active) return;

    off.forEach(function (id) {
      var m = MARKS[id];
      markLayer.appendChild(el("path", {
        d: "M" + (m[0] - 8) + " " + (m[1] - 8) + " L" + (m[0] + 8) + " " + (m[1] + 8) +
           " M" + (m[0] + 8) + " " + (m[1] - 8) + " L" + (m[0] - 8) + " " + (m[1] + 8),
        "class": "off-mark"
      }));
    });

    var online = 0;
    DEVICES.forEach(function (d) {
      var st = deviceState(d);
      if (st.cls === "online") online++;
      var part = svg.querySelector('[data-part="' + d.id + '"]');
      if (part) part.classList.add("status-" + st.cls);
      if (!d.wired && st.ap) {
        var a = AP_POS[st.ap];
        assocLayer.appendChild(el("line", {
          x1: d.pos[0], y1: d.pos[1], x2: a[0], y2: a[1] + 8,
          "class": "assoc " + st.cls
        }));
      }
      var li = document.createElement("li");
      li.className = st.cls;
      var strong = document.createElement("strong");
      strong.textContent = d.name + ": ";
      li.appendChild(strong);
      li.appendChild(document.createTextNode(st.text));
      statusList.appendChild(li);
    });
    summary.textContent = online + " of " + DEVICES.length + " devices can reach the internet.";
  }

  setMode("explore");
})();
