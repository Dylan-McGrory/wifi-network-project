/* Devices-per-AP slider: speed per device = bottleneck / number of active devices. */
(function () {
  "use strict";

  var root = document.getElementById("speed-slider");
  if (!root) return;
  root.classList.add("js-ready");

  var AP_CAPACITY = 600; // Mbps of real throughput from one Wi-Fi 6 access point (illustrative)

  var range = root.querySelector("#device-count");
  var countOut = root.querySelector(".device-count-out");
  var plan = root.querySelector("#internet-plan");
  var bar = root.querySelector(".share-bar");
  var icons = root.querySelector(".share-devices");
  var speedOut = root.querySelector(".speed-out");
  var why = root.querySelector(".bottleneck");

  function update() {
    var n = parseInt(range.value, 10);
    var planMbps = parseInt(plan.value, 10);
    var limit = Math.min(AP_CAPACITY, planMbps);
    var each = limit / n;

    countOut.textContent = n + (n === 1 ? " device" : " devices");
    range.setAttribute("aria-valuetext", n + (n === 1 ? " device" : " devices"));

    bar.innerHTML = "";
    icons.innerHTML = "";
    for (var i = 0; i < n; i++) {
      var seg = document.createElement("span");
      bar.appendChild(seg);
      var dev = document.createElement("span");
      dev.className = "mini-device";
      icons.appendChild(dev);
    }

    var shown = each >= 10 ? Math.round(each) : Math.round(each * 10) / 10;
    speedOut.textContent = "About " + shown + " Mbps per device";
    speedOut.className = "speed-out " + (each >= 100 ? "fast" : each >= 25 ? "ok" : "slow");

    if (planMbps < AP_CAPACITY) {
      why.textContent = "Bottleneck: the " + planMbps + " Mbps internet plan, shared by " + n +
        (n === 1 ? " device" : " devices") + ". The access point could deliver more, but the internet connection cannot.";
    } else {
      why.textContent = "Bottleneck: the access point's airtime, about " + AP_CAPACITY + " Mbps shared by " + n +
        (n === 1 ? " device" : " devices") + ". A faster internet plan would not help here.";
    }
  }

  range.addEventListener("input", update);
  plan.addEventListener("change", update);
  update();
})();
