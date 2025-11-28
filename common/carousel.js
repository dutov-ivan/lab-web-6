var slider = document.getElementById("slider"),
  sliderItems =
    document.getElementById("slides") ||
    (slider && slider.querySelector(".slides")),
  prev = document.getElementById("prev"),
  next = document.getElementById("next");

/**
 * Core sliding behaviour. Expects wrapper (outer slider), items (container with .slide children), prev/next controls.
 * This function is defensive: it will bail out if required elements are missing.
 */
function slide(wrapper, items, prev, next) {
  if (!wrapper || !items) {
    console.error("carousel: missing wrapper or items element", {
      wrapper: wrapper,
      items: items,
    });
    return;
  }

  var posX1 = 0,
    posX2 = 0,
    posInitial,
    posFinal,
    threshold = 100,
    slides = items.getElementsByClassName("slide"),
    slidesLength = slides.length,
    // guard if there are no slides yet
    slideSize = slidesLength
      ? items.getElementsByClassName("slide")[0].offsetWidth
      : 0,
    firstSlide = slidesLength ? slides[0] : null,
    lastSlide = slidesLength ? slides[slidesLength - 1] : null,
    cloneFirst,
    cloneLast,
    index = 0,
    allowShift = true,
    // fallback timer when transitionend doesn't fire (protect against stuck state)
    shiftingTimeout = null;

  // If no slides present, nothing to initialize
  if (!firstSlide || !lastSlide) {
    // mark wrapper as not-initialized and return
    wrapper.classList.remove("loaded");
    return;
  }

  // If no slides present, nothing to initialize
  if (!firstSlide || !lastSlide) {
    // mark wrapper as not-initialized and return
    wrapper.classList.remove("loaded");
    return;
  }

  // Clone first and last slide (do this after we know they exist)
  cloneFirst = firstSlide.cloneNode(true);
  cloneLast = lastSlide.cloneNode(true);
  items.appendChild(cloneFirst);
  items.insertBefore(cloneLast, firstSlide);
  wrapper.classList.add("loaded");

  // Helper to read/modify current translateX of items (works with matrix/matrix3d)
  function getTranslateX(el) {
    var style = window.getComputedStyle(el);
    var matrix = style.transform || style.webkitTransform;
    if (!matrix || matrix === "none") return 0;
    var m = matrix.match(/matrix\(([-0-9e., ]+)\)/);
    if (m) {
      var parts = m[1].split(",");
      return parseFloat(parts[4]);
    }
    var m3 = matrix.match(/matrix3d\(([-0-9e., ]+)\)/);
    if (m3) {
      var parts3 = m3[1].split(",");
      return parseFloat(parts3[12]);
    }
    return 0;
  }

  function setTranslateX(el, x, instant) {
    if (instant) {
      // Temporarily disable inline transition to avoid unintended animation
      var prev = el.style.transition;
      el.style.transition = "none";
      el.style.transform = "translateX(" + x + "px)";
      // Force reflow to apply transform immediately, then restore
      void el.offsetHeight; // reflow
      el.style.transition = prev;
    } else {
      el.style.transform = "translateX(" + x + "px)";
    }
  }

  // Set initial position so the first real slide is visible (because we inserted a clone at the start)
  // Use pixel math based on slideSize rather than relying on CSS 'left'.
  setTranslateX(items, -slideSize, true);

  // Utility to compute current slide width (handles responsive changes)
  function getSlideSize() {
    var s = items.getElementsByClassName("slide")[0];
    return s ? s.offsetWidth : 0;
  }

  // Keep track of index-based positioning after resize
  window.addEventListener("resize", function () {
    // Snap track to the correct pixel position for the current index
    var s = getSlideSize();
    setTranslateX(items, -((index + 1) * s), true);
  });

  // Mouse events
  items.onmousedown = dragStart;

  // Touch events
  items.addEventListener("touchstart", dragStart);
  items.addEventListener("touchend", dragEnd);
  items.addEventListener("touchmove", dragAction);

  // Click events (controls may be optional)
  if (prev) {
    prev.addEventListener("click", function () {
      shiftSlide(-1);
    });
  }
  if (next) {
    next.addEventListener("click", function () {
      shiftSlide(1);
    });
  }

  // Transition events
  items.addEventListener("transitionend", checkIndex);

  // Public helpers bound to wrapper so external code can preserve/restore index without reflow glitches
  wrapper._getCurrentIndex = function () {
    return index;
  };
  wrapper._setIndex = function (newIndex, instant) {
    var s = getSlideSize();
    // clamp newIndex to valid range
    var clamped = Math.max(
      0,
      Math.min(slidesLength - 1, Number(newIndex) || 0)
    );
    index = clamped;
    // position track: account for leading clone
    setTranslateX(items, -((index + 1) * s), !!instant);
  };

  function dragStart(e) {
    e = e || window.event;
    e.preventDefault();
    posInitial = getTranslateX(items);

    if (e.type == "touchstart") {
      posX1 = e.touches[0].clientX;
    } else {
      posX1 = e.clientX;
      document.onmouseup = dragEnd;
      document.onmousemove = dragAction;
    }
  }

  function dragAction(e) {
    e = e || window.event;

    if (e.type == "touchmove") {
      posX2 = posX1 - e.touches[0].clientX;
      posX1 = e.touches[0].clientX;
    } else {
      posX2 = posX1 - e.clientX;
      posX1 = e.clientX;
    }
    // move by delta using translateX so animation stays GPU-accelerated
    setTranslateX(items, getTranslateX(items) - posX2);
  }

  function dragEnd(e) {
    posFinal = getTranslateX(items);
    if (posFinal - posInitial < -threshold) {
      shiftSlide(1, "drag");
    } else if (posFinal - posInitial > threshold) {
      shiftSlide(-1, "drag");
    } else {
      setTranslateX(items, posInitial, true);
    }

    document.onmouseup = null;
    document.onmousemove = null;
  }

  function shiftSlide(dir, action) {
    // Prevent overlapping shifts
    if (!allowShift) return;
    allowShift = false;

    items.classList.add("shifting");

    var s = getSlideSize();
    if (!action) {
      posInitial = getTranslateX(items);
    }

    if (dir == 1) {
      setTranslateX(items, posInitial - s);
      index++;
    } else if (dir == -1) {
      setTranslateX(items, posInitial + s);
      index--;
    }

    // fallback: if transitionend doesn't fire within reasonable time, trigger checkIndex
    if (shiftingTimeout) clearTimeout(shiftingTimeout);
    shiftingTimeout = setTimeout(function () {
      try {
        // fire a synthetic transitionend to recover state
        items.dispatchEvent(new Event("transitionend", { bubbles: true }));
      } catch (e) {
        // if dispatch fails, call checkIndex directly
        try {
          checkIndex();
        } catch (ignore) {}
      }
    }, 700);
  }

  function checkIndex() {
    // clear any fallback timer
    if (shiftingTimeout) {
      clearTimeout(shiftingTimeout);
      shiftingTimeout = null;
    }

    items.classList.remove("shifting");

    // recompute slide width in case it changed mid-transition
    var s = getSlideSize();

    if (index == -1) {
      // jump to the last real slide
      setTranslateX(items, -(slidesLength * s), true);
      index = slidesLength - 1;
    }

    if (index == slidesLength) {
      // jumped to the clone-of-first, snap back to real first slide
      setTranslateX(items, -(1 * s), true);
      index = 0;
    }

    allowShift = true;
  }
}

// Expose a minimal API so other scripts (like receiver.js) can interact with the carousel
window.SalvadorCommonCarousel = window.SalvadorCommonCarousel || {};

window.SalvadorCommonCarousel.init = function () {
  // re-query elements (in case DOM changed)
  slider = document.getElementById("slider");
  sliderItems =
    document.getElementById("slides") ||
    (slider && slider.querySelector(".slides"));
  prev = document.getElementById("prev");
  next = document.getElementById("next");

  // guard and initialize
  if (!slider || !sliderItems) {
    console.warn(
      "SalvadorCommonCarousel.init: slider or slides container not found yet"
    );
    return false;
  }

  // call slide to wire up behaviour
  try {
    slide(slider, sliderItems, prev, next);
    return true;
  } catch (err) {
    console.error(
      "SalvadorCommonCarousel.init: error initializing carousel",
      err
    );
    return false;
  }
};

window.SalvadorCommonCarousel.setSlides = function (slidesArray, options) {
  options = options || {};
  // slidesArray is expected to be an array of slide data. We will render simple slides.
  slider = document.getElementById("slider");
  sliderItems =
    document.getElementById("slides") ||
    (slider && slider.querySelector(".slides"));
  if (!slider || !sliderItems) {
    console.warn("SalvadorCommonCarousel.setSlides: slider not available yet");
    return false;
  }

  // If a shift/transition is currently in progress, defer applying slides until it finishes.
  // Store pending slides on the slider element to avoid scheduling multiple timers/listeners.
  try {
    if (sliderItems.classList.contains("shifting")) {
      // replace any previously pending slides with the latest
      slider._pendingSetSlides = slidesArray;

      // only attach a single transitionend handler
      if (!slider._pendingHandlerAttached) {
        const finishHandler = function () {
          // cleanup
          sliderItems.removeEventListener("transitionend", finishHandler);
          slider._pendingHandlerAttached = false;
          if (slider._pendingTimer) {
            clearTimeout(slider._pendingTimer);
            slider._pendingTimer = null;
          }
          const pending = slider._pendingSetSlides;
          slider._pendingSetSlides = null;
          if (pending) {
            // apply pending slides after transition
            window.SalvadorCommonCarousel.setSlides(pending);
          }
        };
        sliderItems.addEventListener("transitionend", finishHandler);
        slider._pendingHandlerAttached = true;

        // fallback timer in case transitionend doesn't fire
        slider._pendingTimer = setTimeout(() => {
          if (slider._pendingHandlerAttached) {
            sliderItems.removeEventListener("transitionend", finishHandler);
            slider._pendingHandlerAttached = false;
          }
          const pending = slider._pendingSetSlides;
          slider._pendingSetSlides = null;
          if (slider._pendingTimer) {
            clearTimeout(slider._pendingTimer);
            slider._pendingTimer = null;
          }
          if (pending) window.SalvadorCommonCarousel.setSlides(pending);
        }, 800);
      }
      return false;
    }
  } catch (err) {
    // defensive: if any error checking classList, just proceed to apply slides
  }

  // Prevent duplicate event listeners and handlers by replacing the slides container
  // with a fresh clone (keeps attributes like id/class but removes listeners).
  try {
    var fresh = sliderItems.cloneNode(false);
    sliderItems.parentNode.replaceChild(fresh, sliderItems);
    sliderItems = fresh;
  } catch (err) {
    // fallback: ignore and proceed
  }

  // Clear existing content (remove clones and old slides)
  sliderItems.innerHTML = "";

  // Create slide elements. Accept flexible slide object shapes.
  slidesArray.forEach(function (s) {
    var slideEl = document.createElement("div");
    slideEl.className = "slide";
    // attempt to use common properties, fallback to raw string
    var content = "";
    if (s && typeof s === "object") {
      content = s.text || s.content || s.html || JSON.stringify(s);
      if (s.background || s.backgroundColor || s.bg) {
        slideEl.style.background = s.background || s.backgroundColor || s.bg;
      }
      if (s.color || s.textColor) {
        slideEl.style.color = s.color || s.textColor;
      }
    } else {
      content = String(s);
    }
    slideEl.innerHTML = '<div class="slide-inner">' + content + "</div>";
    sliderItems.appendChild(slideEl);
  });

  // remove any previous 'loaded' marker so init can run cleanly
  slider.classList.remove("loaded");
  // capture current index prior to re-init if available
  var prevIndex = 0;
  try {
    if (typeof slider._getCurrentIndex === "function") {
      prevIndex = slider._getCurrentIndex();
    }
  } catch (_) {}

  // re-init carousel behaviour now that slides exist
  var ok = window.SalvadorCommonCarousel.init();
  if (ok) {
    var targetIndex =
      typeof options.targetIndex === "number" ? options.targetIndex : prevIndex;
    try {
      if (typeof slider._setIndex === "function") {
        slider._setIndex(targetIndex, true);
      }
    } catch (_) {}
  }
  return ok;
};

// auto-init when script loads (best-effort)
document.addEventListener("DOMContentLoaded", function () {
  window.SalvadorCommonCarousel.init();
});
