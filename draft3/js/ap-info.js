/* Hover, tap or focus an access point on the floor plans to see its details. */
(function () {
  "use strict";

  var root = document.getElementById("ap-details");
  if (!root) return;

  var diagram = root.querySelector(".diagram");
  var tip = root.querySelector(".ap-tip");
  var spots = root.querySelectorAll(".ap-hotspot");
  root.classList.add("js-ready");

  var DATA = {
    ap1: {
      name: "AP1", where: "Living room ceiling, floor 1",
      rows: [
        ["Bands", "2.4 GHz and 5 GHz"],
        ["Channels", "2.4 GHz: channel 1 &middot; 5 GHz: channel 36 (80 MHz wide)"],
        ["Devices connected", "6"],
        ["Uplink", "1 Gbps Ethernet to the main PoE switch"]
      ]
    },
    ap2: {
      name: "AP2", where: "Kitchen ceiling, floor 1",
      rows: [
        ["Bands", "2.4 GHz and 5 GHz"],
        ["Channels", "2.4 GHz: channel 6 &middot; 5 GHz: channel 149 (80 MHz wide)"],
        ["Devices connected", "4"],
        ["Uplink", "1 Gbps Ethernet to the main PoE switch"]
      ]
    },
    ap3: {
      name: "AP3", where: "Upstairs hallway ceiling, floor 2",
      rows: [
        ["Bands", "2.4 GHz and 5 GHz"],
        ["Channels", "2.4 GHz: channel 11 &middot; 5 GHz: channel 100 (80 MHz wide)"],
        ["Devices connected", "5"],
        ["Uplink", "1 Gbps to the upstairs switch, then the shared 1 Gbps uplink to the main switch"]
      ]
    },
    ap4: {
      name: "AP4", where: "Primary bedroom ceiling, floor 2",
      rows: [
        ["Bands", "2.4 GHz and 5 GHz"],
        ["Channels", "2.4 GHz: channel 6 &middot; 5 GHz: channel 52 (80 MHz wide)"],
        ["Devices connected", "3"],
        ["Uplink", "1 Gbps to the upstairs switch, then the shared 1 Gbps uplink to the main switch"]
      ],
      note: "2.4 GHz has only three non-overlapping channels, so AP4 reuses channel 6 with AP2, the access point farthest from it."
    }
  };

  var pinned = null;

  function show(spot) {
    var d = DATA[spot.getAttribute("data-ap")];
    if (!d) return;
    var html = "<p class=\"tip-title\">" + d.name + " <span>" + d.where + "</span></p><dl>";
    d.rows.forEach(function (r) { html += "<dt>" + r[0] + "</dt><dd>" + r[1] + "</dd>"; });
    html += "</dl>";
    if (d.note) html += "<p class=\"tip-note\">" + d.note + "</p>";
    tip.innerHTML = html;
    tip.hidden = false;

    spots.forEach(function (s) { s.classList.toggle("active", s === spot); });

    // Position the card next to the AP, inside the diagram.
    var box = diagram.getBoundingClientRect();
    var r = spot.getBoundingClientRect();
    var tw = tip.offsetWidth, th = tip.offsetHeight;
    var cx = r.left + r.width / 2 - box.left;
    var left = Math.max(4, Math.min(box.width - tw - 4, cx - tw / 2));
    var top = r.top - box.top - th - 10;
    if (top < 4) top = r.bottom - box.top + 10;
    tip.style.left = left + "px";
    tip.style.top = top + "px";
  }

  function hide() {
    tip.hidden = true;
    pinned = null;
    spots.forEach(function (s) { s.classList.remove("active"); });
  }

  spots.forEach(function (spot) {
    spot.addEventListener("mouseenter", function () { if (!pinned) show(spot); });
    spot.addEventListener("mouseleave", function () { if (!pinned) hide(); });
    spot.addEventListener("focus", function () { show(spot); });
    spot.addEventListener("blur", function () { if (pinned !== spot) hide(); });
    spot.addEventListener("click", function (e) {
      e.stopPropagation();
      if (pinned === spot) { hide(); return; }
      pinned = spot;
      show(spot);
    });
    spot.addEventListener("keydown", function (e) {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        if (pinned === spot) hide(); else { pinned = spot; show(spot); }
      } else if (e.key === "Escape") {
        hide();
      }
    });
  });

  document.addEventListener("click", function (e) {
    if (pinned && !tip.contains(e.target)) hide();
  });
  window.addEventListener("resize", function () { if (!tip.hidden) hide(); });
})();
