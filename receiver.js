// Receiver script: loads carousel slides from load.php and polls for updates.
(function () {
  // Maintain last known slides array to decide if current slide was deleted
  let _lastSlides = null;
  async function fetchSlidesOnce() {
    try {
      const resp = await fetch("load.php", {
        method: "GET",
        cache: "no-store",
      });
      if (!resp.ok) {
        console.warn(
          "receiver: load.php returned non-OK:",
          resp.status,
          resp.statusText
        );
        return null;
      }
      const json = await resp.json().catch(() => null);
      if (!json || !Array.isArray(json.slides)) {
        console.warn("receiver: load.php returned unexpected payload", json);
        return null;
      }
      return json.slides;
    } catch (err) {
      console.error("receiver: error fetching slides:", err);
      return null;
    }
  }

  async function refreshSlides() {
    const slides = await fetchSlidesOnce();
    if (!slides) return;
    try {
      if (
        window.SalvadorCommonCarousel &&
        typeof window.SalvadorCommonCarousel.setSlides === "function"
      ) {
        // Determine current index if possible
        let currentIndex = 0;
        try {
          const slider = document.getElementById("slider");
          if (slider && typeof slider._getCurrentIndex === "function") {
            currentIndex = slider._getCurrentIndex();
          }
        } catch (_) {}

        // Decide target index: preserve current unless it no longer exists due to deletion
        let targetIndex = currentIndex;
        const newLen = slides.length;
        // if slide count decreased and currentIndex is out of bounds, clamp to last slide
        if (newLen === 0) {
          targetIndex = 0;
        } else if (currentIndex >= newLen) {
          targetIndex = newLen - 1;
        }

        // Apply slides with target index to avoid moving unless deleted
        window.SalvadorCommonCarousel.setSlides(slides, { targetIndex });
        _lastSlides = slides;
        // reset the countdown timer to 5 seconds after each successful update
      } else {
        console.warn("receiver: carousel API not available yet");
      }
    } catch (err) {
      console.error("receiver: error applying slides:", err);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    // ensure carousel is initialized (common script auto-inits, but call explicitly)
    if (
      window.SalvadorCommonCarousel &&
      typeof window.SalvadorCommonCarousel.init === "function"
    ) {
      window.SalvadorCommonCarousel.init();
    }

    // countdown UI handling: update the carousel timer every second
    let countdownInterval = null;
    function startCountdown(seconds) {
      if (countdownInterval) clearInterval(countdownInterval);
      let left = Math.max(0, Math.floor(Number(seconds) || 0));
      // initial display in external timer element
      const timerOutside = document.getElementById("carousel-timer");
      if (timerOutside) timerOutside.textContent = `Next update in ${left}s`;
      countdownInterval = setInterval(() => {
        left -= 1;
        const timerOutside = document.getElementById("carousel-timer");
        if (timerOutside)
          timerOutside.textContent = `Next update in ${Math.max(0, left)}s`;
        if (left <= 0) {
          clearInterval(countdownInterval);
          countdownInterval = null;
        }
      }, 1000);
    }

    // initial load and robust polling loop every 5 seconds
    (async function pollLoop() {
      // run at least once, then wait 5s and repeat forever (until page unload)
      while (true) {
        try {
          const prev = Date.now();
          await refreshSlides();
          // reset and start countdown after successful refresh
          startCountdown(5);
        } catch (err) {
          // refreshSlides already logs errors; still continue polling
          console.error(
            "receiver: unexpected error in refreshSlides loop:",
            err
          );
        }
        // wait 5 seconds before next poll
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    })();
  });
})();
