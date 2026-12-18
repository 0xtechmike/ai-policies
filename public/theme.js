/* Appearance: Auto (light from 7 a.m., dark from 6 p.m., local time), Light or Dark.
   Runs before styles paint. Uses the same saved setting as nysaic.org, so a visitor's
   choice carries over when this tracker is served from nysaic.org. Stored only in this browser. */
(function () {
  var key = "nysaic-appearance";
  var choices = ["auto", "light", "dark"];
  var root = document.documentElement;
  var choice = "auto";
  try {
    var saved = localStorage.getItem(key);
    if (choices.indexOf(saved) !== -1) choice = saved;
  } catch (e) { /* storage blocked: stay on Auto */ }

  function resolve() {
    if (choice !== "auto") return choice;
    var h = new Date().getHours();
    return h >= 18 || h < 7 ? "dark" : "light";
  }

  function apply() {
    var theme = resolve();
    root.setAttribute("data-theme", theme);
    root.setAttribute("data-theme-choice", choice);
    var inputs = document.querySelectorAll("input[data-theme-choice]");
    for (var i = 0; i < inputs.length; i++) inputs[i].checked = inputs[i].value === choice;
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#091424" : "#0047ab");
  }

  apply();

  document.addEventListener("DOMContentLoaded", function () {
    var controls = document.querySelectorAll(".theme-control");
    for (var c = 0; c < controls.length; c++) controls[c].hidden = false;
    var inputs = document.querySelectorAll("input[data-theme-choice]");
    for (var i = 0; i < inputs.length; i++) {
      inputs[i].addEventListener("change", function (event) {
        var value = event.target.value;
        if (!event.target.checked || choices.indexOf(value) === -1) return;
        choice = value;
        try { localStorage.setItem(key, choice); } catch (e) { /* not saved */ }
        apply();
      });
    }
    apply();
    setInterval(function () { if (choice === "auto" && !document.hidden) apply(); }, 30000);
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) apply(); });
  window.addEventListener("pageshow", apply);
  window.addEventListener("storage", function (event) {
    if (event.key !== key && event.key !== null) return;
    choice = choices.indexOf(event.newValue) !== -1 ? event.newValue : "auto";
    apply();
  });
  window.addEventListener("beforeprint", function () { root.setAttribute("data-theme", "light"); });
  window.addEventListener("afterprint", apply);
})();

/* Mobile menu: collapses the site links behind a Menu button on small screens.
   Without JavaScript the links stay visible. */
(function () {
  document.documentElement.classList.add("js-nav");
  document.addEventListener("DOMContentLoaded", function () {
    var button = document.querySelector(".nav-toggle");
    var nav = document.getElementById("site-nav");
    if (!button || !nav) return;
    var label = button.querySelector(".nav-toggle-label");
    function set(open) {
      button.setAttribute("aria-expanded", open ? "true" : "false");
      nav.classList.toggle("is-open", open);
      if (label) label.textContent = open ? "Close" : "Menu";
    }
    button.addEventListener("click", function () {
      set(button.getAttribute("aria-expanded") !== "true");
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && nav.classList.contains("is-open")) { set(false); button.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (nav.classList.contains("is-open") && !e.target.closest(".site-header")) set(false);
    });
    window.matchMedia("(min-width: 721px)").addEventListener("change", function (m) { if (m.matches) set(false); });
  });
})();
