// Carousel editor script: uses shared carousel API (no direct carousel DOM manipulation)
window.addEventListener("DOMContentLoaded", () => {
  // Ensure shared carousel is initialized (provided by common/carousel.js)
  if (
    window.SalvadorCommonCarousel &&
    typeof window.SalvadorCommonCarousel.init === "function"
  ) {
    window.SalvadorCommonCarousel.init();
  }

  const form = document.querySelector("form");

  // Local model for slides; editor mutates this and then calls setSlides(model)
  let model = [];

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
    posInput.setCustomValidity("");
    return val;
  }

  // --- UI controls ---
  const modeSelect = document.getElementById("modeSelect");
  const positionControls = document.getElementById("position-controls");
  const editControls = document.getElementById("edit-controls");
  const slideSelector = document.getElementById("slideSelector");
  const addSlideButton = document.getElementById("addSlideButton");
  const setButton = document.getElementById("setButton");
  const deleteButton = document.getElementById("deleteButton");
  const resetButton = document.getElementById("resetButton");

  function updateSlideControls() {
    if (slideSelector) {
      const prevVal = slideSelector.value;
      slideSelector.innerHTML = "";
      model.forEach((s, i) => {
        const opt = document.createElement("option");
        opt.value = String(i);
        const txt = s?.text ? String(s.text) : "(empty)";
        opt.text = `Slide ${i + 1} — ${txt.slice(0, 30)}`;
        slideSelector.appendChild(opt);
      });
      if (prevVal && slideSelector.querySelector(`option[value="${prevVal}"]`))
        slideSelector.value = prevVal;
    }

    const hasSlides = model.length > 0;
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
    const s = model[idx];
    if (!s) return;
    const textInput = document.getElementById("itemText");
    const bgInput = document.getElementById("backgroundColor");
    const colorInput = document.getElementById("textColor");
    if (textInput) textInput.value = s.text || "";
    if (bgInput) bgInput.value = s.backgroundColor || "#ffffff";
    if (colorInput) colorInput.value = s.textColor || "#000000";
  }

  function syncCarousel() {
    if (
      window.SalvadorCommonCarousel &&
      typeof window.SalvadorCommonCarousel.setSlides === "function"
    ) {
      window.SalvadorCommonCarousel.setSlides(model);
    }
  }

  // --- persistence: save/load carousel to backend ---
  async function saveCarousel() {
    try {
      const resp = await fetch("save.php", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ slides: model }),
      });
      if (!resp.ok) {
        console.error("Failed to save carousel:", resp.statusText);
      } else {
        const json = await resp.json().catch(() => null);
        if (json && json.status !== "ok")
          console.warn("save.php response:", json);
      }
    } catch (err) {
      console.error("Error saving carousel:", err);
    }
  }

  async function loadCarousel() {
    try {
      const resp = await fetch("load.php", { method: "GET" });
      if (!resp.ok) {
        console.warn("load.php returned:", resp.statusText);
        return;
      }
      const json = await resp.json().catch(() => null);
      model = json && Array.isArray(json.slides) ? json.slides : [];
      syncCarousel();
      updateSlideControls();
    } catch (err) {
      console.error("Error loading carousel:", err);
    }
  }

  // --- editor actions ---
  function addSlideToModel(
    { text = "", backgroundColor = "#ffffff", textColor = "#000000" } = {},
    position = null
  ) {
    const newSlide = {
      text: escapeHtml(text),
      backgroundColor,
      textColor,
    };
    if (position === null || position >= model.length) {
      model.push(newSlide);
    } else if (position <= 0) {
      model.splice(0, 0, newSlide);
    } else {
      model.splice(position, 0, newSlide);
    }
    syncCarousel();
    updateSlideControls();
    saveCarousel();
  }

  function applySet() {
    if (!slideSelector) return;
    const idx = parseInt(slideSelector.value || "0", 10);
    if (idx < 0 || idx >= model.length) return;
    const textInput = document.getElementById("itemText");
    const bgInput = document.getElementById("backgroundColor");
    const colorInput = document.getElementById("textColor");
    const text = textInput ? textInput.value : "";
    const bg = bgInput ? bgInput.value : "#ffffff";
    const fg = colorInput ? colorInput.value : "#000000";
    model[idx] = { text: escapeHtml(text), backgroundColor: bg, textColor: fg };
    syncCarousel();
    updateSlideControls();
    saveCarousel();
  }

  function deleteSlideAt(pos) {
    if (!model.length) return;
    const idx = Math.max(0, Math.min(pos, model.length - 1));
    model.splice(idx, 1);
    syncCarousel();
    updateSlideControls();
    saveCarousel();
  }

  function resetCarousel() {
    model = [];
    syncCarousel();
    updateSlideControls();
    saveCarousel();
  }

  if (form) {
    form.addEventListener("submit", (ev) => {
      ev.preventDefault();
      const fd = new FormData(form);
      const itemText = fd.get("itemText") || "New slide";
      const backgroundColor = fd.get("backgroundColor") || "#ffffff";
      const textColor = fd.get("textColor") || "#000000";
      const mode = modeSelect ? modeSelect.value : "insert";

      if (mode === "insert") {
        const posInput = document.getElementById("insertPosition");
        // allowed range 0..model.length
        let pos = 0;
        if (posInput) {
          const parsed = parseAndValidatePosition(posInput, 0, model.length, 0);
          if (parsed === null) return;
          pos = parsed;
        }
        addSlideToModel({ text: itemText, backgroundColor, textColor }, pos);
        if (posInput)
          posInput.value = String(Math.max(0, Math.min(pos + 1, model.length)));
        const textInput = form.querySelector('[name="itemText"]');
        if (textInput) textInput.value = "";
      } else if (mode === "delete") {
        const posInput = document.getElementById("insertPosition");
        if (!model.length) return;
        let pos = 0;
        if (posInput) {
          const parsed = parseAndValidatePosition(
            posInput,
            0,
            model.length - 1,
            0
          );
          if (parsed === null) return;
          pos = parsed;
        }
        deleteSlideAt(pos);
      } else {
        const setBtn = document.getElementById("setButton");
        if (setBtn && setBtn.style.display !== "none") applySet();
      }
    });
  }

  if (modeSelect)
    modeSelect.addEventListener("change", () => showModeControls());
  if (slideSelector)
    slideSelector.addEventListener("change", () => importSelectedSlide());
  if (setButton) setButton.addEventListener("click", () => applySet());
  if (deleteButton) {
    deleteButton.addEventListener("click", () => {
      const posInput = document.getElementById("insertPosition");
      if (!model.length) return;
      let pos = 0;
      if (posInput) {
        const parsed = parseAndValidatePosition(
          posInput,
          0,
          model.length - 1,
          0
        );
        if (parsed === null) return;
        pos = parsed;
      }
      deleteSlideAt(pos);
    });
  }
  if (resetButton) {
    resetButton.addEventListener("click", () => {
      if (
        !confirm(
          "Reset carousel? This will remove all slides and cannot be undone."
        )
      )
        return;
      resetCarousel();
    });
  }

  updateSlideControls();
  showModeControls();
  loadCarousel();
});
