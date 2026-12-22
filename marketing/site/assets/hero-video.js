// Starts the hero demo loop once loaded and in view, unless the visitor wants less motion or data.
(function () {
  var video = document.querySelector(".hero-video");
  var toggle = document.querySelector(".video-toggle");
  if (!video || !toggle) return;
  var connection = navigator.connection;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || (connection && connection.saveData)) return;

  // With an observer, nothing starts (or downloads) until it has reported on the frame.
  var loaded = false, reported = !("IntersectionObserver" in window), visible = reported, userPaused = false;

  function update() {
    if (!loaded || !reported) return;
    if (userPaused || !visible) return void video.pause();
    var started = video.play();
    if (started && started.catch) started.catch(function () {});
  }

  video.addEventListener("playing", function () {
    video.parentNode.classList.add("playing");
    toggle.hidden = false;
  });
  toggle.addEventListener("click", function () {
    userPaused = !userPaused;
    toggle.setAttribute("aria-pressed", String(userPaused));
    toggle.textContent = toggle.getAttribute(userPaused ? "data-play" : "data-pause");
    update();
  });
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      reported = true;
      visible = entries[0].isIntersecting;
      update();
    }, { threshold: 0.25 }).observe(video.parentNode);
  }
  function ready() { loaded = true; update(); }
  if (document.readyState === "complete") ready();
  else window.addEventListener("load", ready);
})();
