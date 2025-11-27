// Minimal carousel editor script
window.addEventListener("DOMContentLoaded", () => {
  const form = document.querySelector("form");
  const mainContent = document.querySelector("#main-content");

  // create carousel structure if it's missing
  let carousel = document.querySelector(".carousel");
  if (!carousel) {
    carousel = document.createElement("div");
    carousel.className = "carousel";

    const prev = document.createElement("button");
    prev.className = "carousel-nav carousel-prev";
    prev.setAttribute("aria-label", "Previous slide");
    prev.innerText = "<";

    const next = document.createElement("button");
    next.className = "carousel-nav carousel-next";
    next.setAttribute("aria-label", "Next slide");
    next.innerText = ">";

    const track = document.createElement("div");
    track.className = "carousel-track";

    carousel.appendChild(prev);
    carousel.appendChild(track);
    carousel.appendChild(next);
    mainContent.appendChild(carousel);
  }

  const track = carousel.querySelector(".carousel-track");
  const prevBtn = carousel.querySelector(".carousel-prev");
  const nextBtn = carousel.querySelector(".carousel-next");

  let slides = [];
  let currentIndex = 0;

  function updateButtons() {
    const enabled = slides.length > 0;
    prevBtn.disabled = !enabled;
    nextBtn.disabled = !enabled;
  }

  function showSlide(index) {
    if (slides.length === 0) return;
    // circular index
    currentIndex = ((index % slides.length) + slides.length) % slides.length;
    const target = slides[currentIndex];
    if (target) {
      const trackRect = track.getBoundingClientRect();
      const slideRect = target.getBoundingClientRect();
      const pxOffset = slideRect.left - trackRect.left;
      track.style.transform = `translateX(-${Math.round(pxOffset)}px)`;
    }
    slides.forEach((s, i) => {
      s.classList.toggle("is-active", i === currentIndex);
      s.setAttribute("aria-hidden", i === currentIndex ? "false" : "true");
    });
  }

  function addSlide(
    { text = "", backgroundColor = "#ffffff", textColor = "#000000" } = {},
    position = null
  ) {
    const slide = document.createElement("div");
    slide.className = "slide";
    slide.style.background = backgroundColor;
    slide.style.color = textColor;
    slide.innerHTML = `<div class="slide-inner">${escapeHtml(text)}</div>`;

    if (position === null || position >= track.children.length) {
      track.appendChild(slide);
    } else if (position <= 0) {
      track.insertBefore(slide, track.children[0]);
    } else {
      track.insertBefore(slide, track.children[position]);
    }

    slides = Array.from(track.children);
    updateButtons();
    const newIndex =
      position === null
        ? slides.length - 1
        : Math.min(position, slides.length - 1);
    showSlide(newIndex);
    updateSlideControls();
  }

  function escapeHtml(unsafe) {
    return String(unsafe)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/\"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function parseAndValidatePosition(posInput, min, max, defaultValue = 0) {
    if (!posInput) return defaultValue;
    const raw = posInput.value || "";
    const val = parseInt(raw, 10);
    if (Number.isNaN(val)) {
      posInput.setCustomValidity("Position must be an integer.");
      posInput.reportValidity();
      return null;
    }
    if (val < min || val > max) {
      posInput.setCustomValidity(`Position must be between ${min} and ${max}.`);
      posInput.reportValidity();
      return null;
    }
    // clear any previous custom validity
    posInput.setCustomValidity("");
    return val;
  }

  if (form) {
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const itemText = fd.get("itemText") || "New slide";
      const backgroundColor = fd.get("backgroundColor") || "#ffffff";
      const textColor = fd.get("textColor") || "#000000";
      const modeSelect = document.getElementById("modeSelect");
      const mode = modeSelect ? modeSelect.value : "insert";

      if (mode === "insert") {
        const posInput = document.getElementById("insertPosition");
        // Validate position: allowed range is 0..slides.length (inclusive)
        let pos = 0;
        if (posInput) {
          const parsed = parseAndValidatePosition(
            posInput,
            0,
            slides.length,
            0
          );
          if (parsed === null) return; // validation failed, abort submit
          pos = parsed;
        }
        addSlide({ text: itemText, backgroundColor, textColor }, pos);
        if (posInput)
          posInput.value = String(
            Math.max(0, Math.min(pos + 1, slides.length))
          );
        const textInput = form.querySelector('[name="itemText"]');
        if (textInput) textInput.value = "";
      } else if (mode === "delete") {
        const posInput = document.getElementById("insertPosition");
        if (!slides.length) return;
        let pos = 0;
        if (posInput) {
          // For deletion the allowed range is 0..(slides.length-1)
          const parsed = parseAndValidatePosition(
            posInput,
            0,
            slides.length - 1,
            0
          );
          if (parsed === null) return; // validation failed
          pos = parsed;
        }
        deleteSlideAt(pos);
      } else {
        const setBtn = document.getElementById("setButton");
        if (setBtn && setBtn.style.display !== "none") applySet();
      }
    });
  }

  prevBtn.addEventListener("click", () => showSlide(currentIndex - 1));
  nextBtn.addEventListener("click", () => showSlide(currentIndex + 1));

  document.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") showSlide(currentIndex - 1);
    else if (e.key === "ArrowRight") showSlide(currentIndex + 1);
  });

  window.__salvadorCarousel = { addSlide, showSlide };

  const modeSelect = document.getElementById("modeSelect");
  const positionControls = document.getElementById("position-controls");
  const editControls = document.getElementById("edit-controls");
  const slideSelector = document.getElementById("slideSelector");
  const addSlideButton = document.getElementById("addSlideButton");
  const setButton = document.getElementById("setButton");
  const deleteButton = document.getElementById("deleteButton");

  function updateSlideControls() {
    slides = Array.from(track.children);
    if (slideSelector) {
      const prevVal = slideSelector.value;
      slideSelector.innerHTML = "";
      slides.forEach((s, i) => {
        const opt = document.createElement("option");
        opt.value = String(i);
        const txt = s.querySelector(".slide-inner")?.textContent || "(empty)";
        opt.text = `Slide ${i + 1} — ${txt.slice(0, 30)}`;
        slideSelector.appendChild(opt);
      });
      if (prevVal && slideSelector.querySelector(`option[value="${prevVal}"]`))
        slideSelector.value = prevVal;
    }

    const hasSlides = slides.length > 0;
    if (slideSelector) slideSelector.disabled = !hasSlides;
    if (setButton) setButton.disabled = !hasSlides;
    if (deleteButton) deleteButton.disabled = !hasSlides;
  }

  function showModeControls() {
    const mode = modeSelect ? modeSelect.value : "insert";
    if (mode === "insert") {
      if (positionControls) positionControls.style.display = "block";
      if (editControls) editControls.style.display = "none";
      if (addSlideButton) addSlideButton.style.display = "inline-block";
      if (setButton) setButton.style.display = "none";
      if (deleteButton) deleteButton.style.display = "none";
    } else if (mode === "delete") {
      if (positionControls) positionControls.style.display = "block";
      if (editControls) editControls.style.display = "none";
      if (addSlideButton) addSlideButton.style.display = "none";
      if (setButton) setButton.style.display = "none";
      if (deleteButton) deleteButton.style.display = "inline-block";
    } else {
      if (positionControls) positionControls.style.display = "none";
      if (editControls) editControls.style.display = "block";
      if (addSlideButton) addSlideButton.style.display = "none";
      if (setButton) setButton.style.display = "inline-block";
      if (deleteButton) deleteButton.style.display = "none";
    }
  }

  function importSelectedSlide() {
    if (!slideSelector) return;
    const idx = parseInt(slideSelector.value || "0", 10);
    const s = slides[idx];
    if (!s) return;
    const textInput = document.getElementById("itemText");
    const bgInput = document.getElementById("backgroundColor");
    const colorInput = document.getElementById("textColor");
    const inner = s.querySelector(".slide-inner");
    if (textInput) textInput.value = inner ? inner.textContent : "";
    const bgInline = s.style.background || s.style.backgroundColor;
    const fgInline = s.style.color;
    if (bgInput)
      bgInput.value =
        bgInline && bgInline.startsWith("#") ? bgInline : "#ffffff";
    if (colorInput)
      colorInput.value =
        fgInline && fgInline.startsWith("#") ? fgInline : "#000000";
  }

  function applySet() {
    if (!slideSelector) return;
    const idx = parseInt(slideSelector.value || "0", 10);
    const s = slides[idx];
    if (!s) return;
    const textInput = document.getElementById("itemText");
    const bgInput = document.getElementById("backgroundColor");
    const colorInput = document.getElementById("textColor");
    const text = textInput ? textInput.value : "";
    const bg = bgInput ? bgInput.value : "#ffffff";
    const fg = colorInput ? colorInput.value : "#000000";
    s.style.background = bg;
    s.style.color = fg;
    s.innerHTML = `<div class="slide-inner">${escapeHtml(text)}</div>`;
    updateSlideControls();
  }

  function deleteSlideAt(pos) {
    slides = Array.from(track.children);
    if (!slides.length) return;
    const idx = Math.max(0, Math.min(pos, slides.length - 1));
    const node = track.children[idx];
    if (node) track.removeChild(node);
    slides = Array.from(track.children);
    currentIndex = Math.max(0, Math.min(currentIndex, slides.length - 1));
    if (slides.length) showSlide(currentIndex);
    updateButtons();
    updateSlideControls();
  }

  if (modeSelect)
    modeSelect.addEventListener("change", () => showModeControls());
  if (slideSelector)
    slideSelector.addEventListener("change", () => importSelectedSlide());
  if (setButton) setButton.addEventListener("click", () => applySet());
  if (deleteButton) {
    deleteButton.addEventListener("click", () => {
      const posInput = document.getElementById("insertPosition");
      if (!slides.length) return;
      let pos = 0;
      if (posInput) {
        const parsed = parseAndValidatePosition(
          posInput,
          0,
          slides.length - 1,
          0
        );
        if (parsed === null) return;
        pos = parsed;
      }
      deleteSlideAt(pos);
    });
  }

  updateSlideControls();
  showModeControls();

  let resizeTimer = null;
  window.addEventListener("resize", () => {
    if (resizeTimer) clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => showSlide(currentIndex), 120);
  });

  updateButtons();
});
