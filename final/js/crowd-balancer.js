/* Party in the living room: unmanaged vs. load balancing + band steering. */
(function () {
  "use strict";

  var root = document.getElementById("crowd-balancer");
  if (!root) return;
  root.classList.add("js-ready");

  var NS = "http://www.w3.org/2000/svg";
  var svg = root.querySelector("svg");
  var layer = svg.querySelector(".crowd-layer");
  var buttons = root.querySelectorAll("[data-crowd-mode]");
  var cards = root.querySelectorAll("[data-ap-card]");
  var summary = root.querySelector(".crowd-summary");

  var CAP_5 = 600, CAP_24 = 100; // Mbps per AP, illustrative
  var COLS = { ap2: 150, ap1: 400, ap4: 650 };

  // Each device: [AP and band without management, AP and band with management]
  // d4 and d14 are older devices that only support 2.4 GHz.
  var DEVICES = [
    ["ap1", "24", "ap1", "5"], ["ap1", "24", "ap1", "5"], ["ap1", "24", "ap2", "5"], ["ap1", "24", "ap2", "5"],
    ["ap1", "24", "ap1", "24"], ["ap1", "5", "ap1", "5"], ["ap1", "5", "ap1", "5"], ["ap1", "5", "ap1", "5"],
    ["ap1", "5", "ap1", "5"], ["ap1", "5", "ap1", "5"], ["ap1", "5", "ap4", "5"], ["ap1", "5", "ap4", "5"],
    ["ap1", "5", "ap4", "5"], ["ap1", "5", "ap4", "5"],
    ["ap2", "24", "ap2", "24"], ["ap2", "5", "ap2", "5"], ["ap2", "5", "ap2", "5"], ["ap2", "5", "ap2", "5"],
    ["ap4", "5", "ap4", "5"], ["ap4", "5", "ap4", "5"]
  ];

  var els = DEVICES.map(function () {
    var g = document.createElementNS(NS, "g");
    g.setAttribute("class", "crowd-dev");
    var r = document.createElementNS(NS, "rect");
    r.setAttribute("x", -7); r.setAttribute("y", -12);
    r.setAttribute("width", 14); r.setAttribute("height", 24); r.setAttribute("rx", 3);
    g.appendChild(r);
    layer.appendChild(g);
    return g;
  });

  function fmt(x) { return Math.round(x); }

  function render(managed) {
    var off = managed ? 2 : 0;
    var slots = { ap1: 0, ap2: 0, ap4: 0 };
    var stats = { ap1: { n5: 0, n24: 0 }, ap2: { n5: 0, n24: 0 }, ap4: { n5: 0, n24: 0 } };

    DEVICES.forEach(function (d, i) {
      var ap = d[off], band = d[off + 1];
      var k = slots[ap]++;
      var col = k % 5, row = Math.floor(k / 5);
      var x = COLS[ap] - 68 + col * 34;
      var y = 142 + row * 42;
      els[i].style.transform = "translate(" + x + "px," + y + "px)";
      els[i].setAttribute("class", "crowd-dev band-" + band);
      if (band === "5") stats[ap].n5++; else stats[ap].n24++;
    });

    var slowest = Infinity, busiest = 0;
    cards.forEach(function (card) {
      var ap = card.getAttribute("data-ap-card");
      var s = stats[ap];
      var total = s.n5 + s.n24;
      busiest = Math.max(busiest, total);
      var lines = [];
      if (s.n5) { var v5 = CAP_5 / s.n5; slowest = Math.min(slowest, v5); lines.push("5 GHz: about " + fmt(v5) + " Mbps each"); }
      if (s.n24) { var v24 = CAP_24 / s.n24; slowest = Math.min(slowest, v24); lines.push("2.4 GHz: about " + fmt(v24) + " Mbps each"); }
      card.querySelector(".ap-count").textContent = total + (total === 1 ? " device" : " devices");
      var load = card.querySelector(".load-fill");
      load.style.width = Math.min(100, total / 14 * 100) + "%";
      load.className = "load-fill " + (total >= 12 ? "high" : total >= 7 ? "mid" : "low");
      card.querySelector(".ap-speeds").innerHTML = lines.join("<br>");
    });

    var n24 = DEVICES.filter(function (d) { return d[off + 1] === "24"; }).length;
    summary.textContent = (managed
      ? "Managed: devices are spread across three APs and steered to 5 GHz. "
      : "Unmanaged: most devices pile onto AP1 because it has the strongest signal. ") +
      "Busiest AP: " + busiest + " devices. Devices on 2.4 GHz: " + n24 + ". Slowest device: about " + fmt(slowest) + " Mbps.";

    buttons.forEach(function (b) {
      b.setAttribute("aria-pressed", (b.getAttribute("data-crowd-mode") === "managed") === managed ? "true" : "false");
    });
  }

  buttons.forEach(function (b) {
    b.addEventListener("click", function () { render(b.getAttribute("data-crowd-mode") === "managed"); });
  });

  render(false);
})();
