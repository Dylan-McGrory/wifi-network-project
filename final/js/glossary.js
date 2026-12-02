/* Pop-up definitions for glossary terms. Without JavaScript the terms are plain links to the glossary. */
(function () {
  "use strict";

  var DEFS = {
    "ap": [
      "Access point (AP)",
      "A device that turns a wired Ethernet connection into Wi-Fi so wireless devices can join the network. The example house has four."
    ],
    "airtime": [
      "Airtime",
      "The share of time a device gets to transmit on a channel. Devices on the same channel take turns, so airtime is shared."
    ],
    "band": [
      "Band",
      "A range of radio frequencies Wi-Fi can use: 2.4 GHz, 5 GHz or 6 GHz. Lower bands reach farther; higher bands are faster and less crowded."
    ],
    "band-steering": [
      "Band steering",
      "Nudging devices that support 5 or 6 GHz to use those faster bands instead of 2.4 GHz."
    ],
    "channel": [
      "Channel",
      "A slice of a band that one access point transmits on. Nearby access points on the same channel have to take turns."
    ],
    "co-channel": [
      "Co-channel interference",
      "The slowdown when nearby access points use the same channel and must share airtime, even if they belong to different networks."
    ],
    "dbm": [
      "dBm",
      "Decibels relative to one milliwatt, the unit used for signal strength. Wi-Fi values are negative: closer to zero is stronger, and every 10 dB is a factor of 10."
    ],
    "load-balancing": [
      "Load balancing",
      "Spreading devices across several access points so that no single access point is overloaded."
    ],
    "mcs": [
      "MCS (modulation and coding scheme)",
      "How densely data is packed into the radio signal and how much error correction is added. A strong signal allows a high MCS and a fast data rate; a weak signal forces a low one."
    ],
    "poe": [
      "PoE (Power over Ethernet)",
      "Sending electrical power over the same Ethernet cable that carries data, so an access point needs only one cable."
    ],
    "roaming": [
      "Roaming",
      "A device moving its connection from one access point to another on the same network, for example while walking through the house."
    ],
    "rssi": [
      "RSSI",
      "Received signal strength indicator: a device's measurement of how strong an access point's signal is when it arrives, usually given in dBm."
    ],
    "ssid": [
      "SSID",
      "Service set identifier: the network name that access points broadcast. All four access points in the house share one SSID."
    ],
    "sticky-client": [
      "Sticky client",
      "A device that stays connected to a distant access point even though a much closer one is available."
    ],
    "uplink": [
      "Uplink",
      "The wired connection from a switch or access point toward the center of the network. In the house, it is the single cable between the upstairs switch and the main switch."
    ]
  };

  var terms = document.querySelectorAll("a.term[data-term]");
  if (!terms.length) return;

  var pop = document.createElement("div");
  pop.className = "term-pop";
  pop.id = "term-pop";
  pop.setAttribute("role", "tooltip");
  pop.hidden = true;
  document.body.appendChild(pop);

  var current = null;
  var lastPointer = "mouse";
  var hideTimer = null;

  document.addEventListener("pointerdown", function (e) {
    lastPointer = e.pointerType || "mouse";
    if (current && !pop.contains(e.target) && !current.contains(e.target)) hide();
  }, true);

  function position(el) {
    var r = el.getBoundingClientRect();
    var pw = pop.offsetWidth, ph = pop.offsetHeight;
    var vw = document.documentElement.clientWidth;
    var left = r.left + r.width / 2 - pw / 2;
    left = Math.max(8, Math.min(left, vw - pw - 8));
    var top = r.top - ph - 8;
    if (top < 8) top = r.bottom + 8;
    pop.style.left = (left + window.scrollX) + "px";
    pop.style.top = (top + window.scrollY) + "px";
  }

  function show(el) {
    var d = DEFS[el.getAttribute("data-term")];
    if (!d) return;
    clearTimeout(hideTimer);
    if (current && current !== el) current.removeAttribute("aria-describedby");
    pop.innerHTML = "";
    var t = document.createElement("p");
    t.className = "term-title";
    t.textContent = d[0];
    var p = document.createElement("p");
    p.textContent = d[1];
    var a = document.createElement("a");
    a.href = el.getAttribute("href");
    a.textContent = "Open the glossary \u2192";
    pop.appendChild(t);
    pop.appendChild(p);
    pop.appendChild(a);
    pop.hidden = false;
    current = el;
    el.setAttribute("aria-describedby", "term-pop");
    position(el);
  }

  function hide() {
    clearTimeout(hideTimer);
    pop.hidden = true;
    if (current) current.removeAttribute("aria-describedby");
    current = null;
  }

  function hideSoon() {
    clearTimeout(hideTimer);
    hideTimer = setTimeout(hide, 200);
  }

  terms.forEach(function (el) {
    el.addEventListener("mouseenter", function () { if (lastPointer !== "touch") show(el); });
    el.addEventListener("mouseleave", hideSoon);
    el.addEventListener("focus", function () { show(el); });
    el.addEventListener("blur", hideSoon);
    el.addEventListener("pointerdown", function () {
      // Remember whether the definition was already open before this tap began
      // (tapping a link also focuses it, which opens the definition).
      el.wasOpen = current === el && !pop.hidden;
    });
    el.addEventListener("click", function (e) {
      // On touch screens the first tap shows the definition; a second tap follows the link.
      if (lastPointer === "touch" && !el.wasOpen) {
        e.preventDefault();
        show(el);
      }
    });
  });

  pop.addEventListener("mouseenter", function () { clearTimeout(hideTimer); });
  pop.addEventListener("mouseleave", hideSoon);
  pop.addEventListener("focusin", function () { clearTimeout(hideTimer); });
  pop.addEventListener("focusout", hideSoon);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") hide(); });
  window.addEventListener("resize", function () { if (current) position(current); });
})();
