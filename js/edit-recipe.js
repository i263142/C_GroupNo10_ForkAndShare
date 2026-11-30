/**
 * FORK & SHARE — Edit Recipe Page Logic (pages/edit-recipe.html)
 *
 * Responsibilities:
 * 1. Detect auth mode ("authenticated" | "guest" | "standalone") using the
 *    file://-compatible account.js probe.
 * 2. Read ?id=... from URL query params and locate the recipe in
 *    localStorage ("forkAndShare_myRecipes"), falling back to
 *    "forkAndShare_editRecipe" (localStorage / sessionStorage).
 * 3. Show the #edit-not-found fallback card if no matching recipe exists.
 * 4. Pre-fill categories (auto-expanding "Show more" when extra tags match),
 *    title, servings, prep/cook times, ingredients, steps, and image preview.
 * 5. Validate with the same inline checks as share-recipe.js, update the recipe
 *    in localStorage (preserving id, author, and userId), sync
 *    forkAndShare_submittedRecipes, clear forkAndShare_editRecipe, and redirect
 *    to my-recipes.html.
 * 6. Support Delete Recipe with confirmation, storage sync, draft cleanup, and
 *    redirect to my-recipes.html.
 */

(function () {
  "use strict";

  var STORAGE_KEY = "forkAndShare_myRecipes";
  var EDIT_DRAFT_KEY = "forkAndShare_editRecipe";
  var SUBMITTED_RECIPES_KEY = "forkAndShare_submittedRecipes";
  var CURRENT_USER_KEY = "forkAndShare_currentUser";
  var USERS_KEY = "forkAndShare_users";
  var MY_RECIPES_URL = "my-recipes.html";
  var PLACEHOLDER_IMAGE = "../images/meal-placeholder.jpg";
  var UNITS = ["g", "kg", "ml", "cups", "tbsp", "tsp", "pieces"];

  var UNIT_ALIASES = {
    g: "g",
    gram: "g",
    grams: "g",
    kg: "kg",
    kilogram: "kg",
    kilograms: "kg",
    ml: "ml",
    milliliter: "ml",
    milliliters: "ml",
    cup: "cups",
    cups: "cups",
    tbsp: "tbsp",
    tablespoon: "tbsp",
    tablespoons: "tbsp",
    tsp: "tsp",
    teaspoon: "tsp",
    teaspoons: "tsp",
    piece: "pieces",
    pieces: "pieces",
    pcs: "pieces"
  };

  var state = {
    recipeId: "",
    originalRecipe: null,
    selectedCategories: [],
    ingredients: [{ name: "", qty: "", unit: "g" }],
    steps: [""],
    imageDataUrl: "",
    titleTouched: false,
    auth: { status: "standalone", user: null }
  };

  var dom = {};

  /* ------------------------------------------------------------------------
     1. Helpers & Auth Check
     ------------------------------------------------------------------------ */
  async function detectAuthMode() {
    try {
      var rawUser = window.localStorage.getItem(CURRENT_USER_KEY);
      if (rawUser) {
        var parsedUser = JSON.parse(rawUser);
        if (parsedUser && typeof parsedUser === "object") {
          return { status: "authenticated", user: parsedUser };
        }
      }
    } catch (error) {
      // Ignore storage or JSON errors
    }

    return new Promise(function (resolve) {
      if (typeof document === "undefined") {
        resolve({ status: "standalone", user: null });
        return;
      }

      var settled = false;
      var probe = document.createElement("script");
      probe.src = "../js/account.js";
      probe.async = true;

      var timer = window.setTimeout(function () {
        finish("standalone");
      }, 1500);

      function finish(status) {
        if (settled) {
          return;
        }
        settled = true;
        window.clearTimeout(timer);
        if (probe.parentNode) {
          probe.parentNode.removeChild(probe);
        }
        resolve({ status: status, user: null });
      }

      probe.onload = function () {
        finish("guest");
      };

      probe.onerror = function () {
        finish("standalone");
      };

      try {
        var target = document.head || document.body || document.documentElement;
        if (!target) {
          finish("standalone");
          return;
        }
        target.appendChild(probe);
      } catch (error) {
        finish("standalone");
      }
    });
  }

  function applyGuestFormState() {
    if (!dom.form || state.auth.status !== "guest") {
      return;
    }

    var controls = dom.form.querySelectorAll("input, select, textarea, button");
    Array.prototype.forEach.call(controls, function (el) {
      el.disabled = true;
    });

    var uploadLabels = dom.form.querySelectorAll(".file-upload-label");
    Array.prototype.forEach.call(uploadLabels, function (label) {
      label.classList.add("is-disabled");
      label.setAttribute("aria-disabled", "true");
    });
  }

  function doesRecipeBelongToUser(recipe, user) {
    if (!recipe || typeof recipe !== "object" || !user || typeof user !== "object") {
      return false;
    }
    if (recipe.userId) {
      return Boolean(user.id && String(recipe.userId) === String(user.id));
    }
    if (recipe.author) {
      return Boolean(
        user.fullName &&
        String(recipe.author).trim().toLowerCase() === String(user.fullName).trim().toLowerCase()
      );
    }
    return true;
  }

  function syncSubmittedRecipesAndUser(allRecipes) {
    var auth = state.auth;
    var user = auth.status === "authenticated" ? auth.user : null;
    var userRecipes = user
      ? allRecipes.filter(function (item) { return doesRecipeBelongToUser(item, user); })
      : allRecipes.slice();

    try {
      window.localStorage.setItem(SUBMITTED_RECIPES_KEY, JSON.stringify(userRecipes));

      if (user) {
        user.submittedCount = userRecipes.length;
        window.localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(user));

        var rawUsers = window.localStorage.getItem(USERS_KEY);
        if (rawUsers) {
          var users = JSON.parse(rawUsers);
          if (Array.isArray(users)) {
            var idx = users.findIndex(function (u) {
              return (
                u &&
                ((user.id && u.id === user.id) ||
                  (user.email && u.email && u.email.toLowerCase() === user.email.toLowerCase()))
              );
            });
            if (idx >= 0) {
              users[idx] = Object.assign({}, users[idx], { submittedCount: userRecipes.length });
              window.localStorage.setItem(USERS_KEY, JSON.stringify(users));
            }
          }
        }
      }
    } catch (error) {
      // Ignore storage errors gracefully
    }
  }

  function clearEditDraft() {
    try {
      window.localStorage.removeItem(EDIT_DRAFT_KEY);
    } catch (error) {
      // Ignore storage errors gracefully
    }
    try {
      window.sessionStorage.removeItem(EDIT_DRAFT_KEY);
    } catch (error) {
      // Ignore storage errors gracefully
    }
  }

  function clampInt(value, min, max, fallback) {
    var num = parseInt(value, 10);
    if (isNaN(num)) {
      return fallback;
    }
    if (num < min) {
      return min;
    }
    if (num > max) {
      return max;
    }
    return num;
  }

  function parseMinutes(value, fallback) {
    if (typeof value === "number" && !isNaN(value)) {
      return clampInt(value, 0, 1440, fallback);
    }
    if (typeof value === "string") {
      var match = value.match(/\d+/);
      if (match) {
        return clampInt(match[0], 0, 1440, fallback);
      }
    }
    return fallback;
  }

  function parseServings(value, fallback) {
    if (typeof value === "number" && !isNaN(value)) {
      return clampInt(value, 1, 50, fallback);
    }
    if (typeof value === "string") {
      var match = value.match(/\d+/);
      if (match) {
        return clampInt(match[0], 1, 50, fallback);
      }
    }
    return fallback;
  }

  function formatNumber(num) {
    var rounded = Math.round(num * 100) / 100;
    return String(rounded);
  }

  function getValidIngredients() {
    return state.ingredients.filter(function (item) {
      var name = (item.name || "").trim();
      var qty = parseFloat(item.qty);
      return name.length > 0 && !isNaN(qty) && qty > 0;
    });
  }

  function getValidSteps() {
    return state.steps
      .map(function (step) {
        return (step || "").trim();
      })
      .filter(function (step) {
        return step.length > 0;
      });
  }

  function setError(el, message) {
    if (!el) {
      return;
    }
    if (message) {
      el.textContent = message;
      el.hidden = false;
    } else {
      el.textContent = "";
      el.hidden = true;
    }
  }

  /* ------------------------------------------------------------------------
     2. Storage Lookup & Recipe Pre-fill
     ------------------------------------------------------------------------ */
  function loadStoredRecipes() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        return [];
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function readDraftFromStorage(storage, recipeId) {
    try {
      var raw = storage.getItem(EDIT_DRAFT_KEY);
      if (!raw) {
        return null;
      }
      var parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && parsed.id && String(parsed.id) === String(recipeId)) {
        return parsed;
      }
    } catch (error) {
      // Ignore storage or JSON errors
    }
    return null;
  }

  function findRecipeById(recipeId) {
    if (!recipeId) {
      return null;
    }

    var storedRecipes = loadStoredRecipes();
    for (var i = 0; i < storedRecipes.length; i += 1) {
      var item = storedRecipes[i];
      if (item && typeof item === "object" && item.id && String(item.id) === String(recipeId)) {
        return item;
      }
    }

    return (
      readDraftFromStorage(window.localStorage, recipeId) ||
      readDraftFromStorage(window.sessionStorage, recipeId)
    );
  }

  function showNotFoundState() {
    if (dom.form) {
      dom.form.hidden = true;
      dom.form.classList.add("is-hidden");
    }
    if (dom.notFoundCard) {
      dom.notFoundCard.hidden = false;
      dom.notFoundCard.classList.remove("is-hidden");
    }
  }

  function extractRecipeCategories(recipe) {
    var raw = [];
    if (Array.isArray(recipe.categories)) {
      raw = raw.concat(recipe.categories);
    }
    if (Array.isArray(recipe.tags)) {
      raw = raw.concat(recipe.tags);
    }
    if (typeof recipe.category === "string" && recipe.category.trim()) {
      raw.push(recipe.category.trim());
    }
    return raw;
  }

  function parseIngredientEntry(entry) {
    if (entry && typeof entry === "object") {
      var unitKey = String(entry.unit || "").trim().toLowerCase();
      return {
        name: String(entry.name || "").trim(),
        qty: entry.qty !== undefined && entry.qty !== null ? String(entry.qty) : "",
        unit: UNIT_ALIASES[unitKey] || "g"
      };
    }

    var text = typeof entry === "string" ? entry.trim() : "";
    if (!text) {
      return null;
    }

    var withUnitMatch = text.match(/^(\d+(?:\.\d+)?)\s+([a-zA-Z]+)\s+(.+)$/);
    if (withUnitMatch) {
      var mappedUnit = UNIT_ALIASES[withUnitMatch[2].toLowerCase()];
      if (mappedUnit) {
        return {
          name: withUnitMatch[3].trim(),
          qty: withUnitMatch[1],
          unit: mappedUnit
        };
      }
    }

    var withQtyMatch = text.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
    if (withQtyMatch) {
      return {
        name: withQtyMatch[2].trim(),
        qty: withQtyMatch[1],
        unit: "pieces"
      };
    }

    return {
      name: text,
      qty: "1",
      unit: "pieces"
    };
  }

  function populateFormFromRecipe(recipe) {
    // 1. Categories (activate matching pills and auto-expand Show more if needed)
    state.selectedCategories = [];
    var recipeCategories = extractRecipeCategories(recipe);
    var pills = document.querySelectorAll(".pill-toggle[data-category]");
    var hasExtraCategory = false;

    Array.prototype.forEach.call(pills, function (pill) {
      var pillCategory = (pill.getAttribute("data-category") || "").trim();
      var isMatched = findCategoryIndex(recipeCategories, pillCategory) !== -1;

      if (isMatched) {
        if (findCategoryIndex(state.selectedCategories, pillCategory) === -1) {
          state.selectedCategories.push(pillCategory);
        }
        pill.classList.add("is-selected");
        pill.setAttribute("aria-pressed", "true");
        if (dom.extraTagsContainer && dom.extraTagsContainer.contains(pill)) {
          hasExtraCategory = true;
        }
      } else {
        pill.classList.remove("is-selected");
        pill.setAttribute("aria-pressed", "false");
      }
    });

    setExtraTagsExpanded(hasExtraCategory);

    // 2. Title
    if (dom.titleInput) {
      dom.titleInput.value = recipe.title || "";
    }

    // 3. Servings & Time steppers
    if (dom.servingsInput) {
      dom.servingsInput.value = String(parseServings(recipe.servings, 4));
    }
    if (dom.prepTimeInput) {
      dom.prepTimeInput.value = String(parseMinutes(recipe.prepTime, 10));
    }
    if (dom.cookTimeInput) {
      dom.cookTimeInput.value = String(parseMinutes(recipe.cookTime, 0));
    }

    // 4. Ingredients
    var parsedIngredients = Array.isArray(recipe.ingredients)
      ? recipe.ingredients.map(parseIngredientEntry).filter(Boolean)
      : [];
    state.ingredients = parsedIngredients.length > 0
      ? parsedIngredients
      : [{ name: "", qty: "", unit: "g" }];
    renderIngredients();

    // 5. Preparation Steps
    var parsedSteps = Array.isArray(recipe.steps)
      ? recipe.steps
        .map(function (step) { return typeof step === "string" ? step.trim() : ""; })
        .filter(function (step) { return step.length > 0; })
      : [];
    state.steps = parsedSteps.length > 0 ? parsedSteps : [""];
    renderSteps();

    // 6. Image Preview
    var existingImage = typeof recipe.image === "string" ? recipe.image.trim() : "";
    if (existingImage && existingImage !== PLACEHOLDER_IMAGE) {
      state.imageDataUrl = existingImage;
      if (dom.imagePreviewImg) {
        dom.imagePreviewImg.onerror = function () {
          this.onerror = null;
          this.src = PLACEHOLDER_IMAGE;
        };
        dom.imagePreviewImg.src = existingImage;
      }
      if (dom.imageStatusText) {
        dom.imageStatusText.textContent =
          existingImage.indexOf("data:") === 0
            ? "Current uploaded photo — choose a new file to replace it."
            : "Current photo loaded — choose a new file to replace it.";
      }
      if (dom.removeImageBtn) {
        dom.removeImageBtn.hidden = false;
      }
    } else {
      resetImageToPlaceholder();
    }
  }

  /* ------------------------------------------------------------------------
     3. Categories & "Show more" Tags
     ------------------------------------------------------------------------ */
  function setExtraTagsExpanded(expanded) {
    if (!dom.toggleMoreTagsBtn || !dom.extraTagsContainer) {
      return;
    }
    var isExpanded = Boolean(expanded);
    dom.toggleMoreTagsBtn.setAttribute("aria-expanded", String(isExpanded));
    dom.toggleMoreTagsBtn.textContent = isExpanded ? "Show less" : "Show more";
    dom.extraTagsContainer.hidden = !isExpanded;
    dom.extraTagsContainer.classList.toggle("is-hidden", !isExpanded);
  }

  function findCategoryIndex(list, category) {
    var target = String(category || "").trim().toLowerCase();
    for (var i = 0; i < list.length; i += 1) {
      if (String(list[i] || "").trim().toLowerCase() === target) {
        return i;
      }
    }
    return -1;
  }

  function bindCategoryControls() {
    var pills = document.querySelectorAll(".pill-toggle[data-category]");
    Array.prototype.forEach.call(pills, function (pill) {
      pill.addEventListener("click", function () {
        if (state.auth.status === "guest") {
          return;
        }
        var category = (pill.getAttribute("data-category") || "").trim();
        if (!category || category.toLowerCase() === "all") {
          return;
        }
        var index = findCategoryIndex(state.selectedCategories, category);

        if (index === -1) {
          state.selectedCategories.push(category);
          pill.classList.add("is-selected");
          pill.setAttribute("aria-pressed", "true");
        } else {
          state.selectedCategories.splice(index, 1);
          pill.classList.remove("is-selected");
          pill.setAttribute("aria-pressed", "false");
        }

        if (state.selectedCategories.length > 0) {
          setError(dom.categoriesError, "");
        }
      });
    });

    if (dom.toggleMoreTagsBtn && dom.extraTagsContainer) {
      setExtraTagsExpanded(false);
      dom.toggleMoreTagsBtn.addEventListener("click", function () {
        if (state.auth.status === "guest") {
          return;
        }
        var isExpanded = dom.toggleMoreTagsBtn.getAttribute("aria-expanded") === "true";
        setExtraTagsExpanded(!isExpanded);
      });
    }
  }

  /* ------------------------------------------------------------------------
     4. Dynamic Ingredients List
     ------------------------------------------------------------------------ */
  function renderIngredients() {
    if (!dom.ingredientsList) {
      return;
    }

    dom.ingredientsList.innerHTML = "";
    var disableRemove = state.ingredients.length <= 1;

    state.ingredients.forEach(function (item, index) {
      var row = document.createElement("div");
      row.className = "ingredient-row";

      var nameInput = document.createElement("input");
      nameInput.type = "text";
      nameInput.className = "text-input ingredient-name-input";
      nameInput.placeholder = "e.g. All-purpose flour";
      nameInput.value = item.name;
      nameInput.setAttribute("aria-label", "Ingredient " + (index + 1) + " name");
      nameInput.addEventListener("input", function (event) {
        state.ingredients[index].name = event.target.value;
        clearIngredientsErrorIfReady();
      });

      var qtyInput = document.createElement("input");
      qtyInput.type = "number";
      qtyInput.className = "text-input ingredient-qty-input";
      qtyInput.placeholder = "Qty";
      qtyInput.min = "0";
      qtyInput.step = "any";
      qtyInput.value = item.qty;
      qtyInput.setAttribute("aria-label", "Ingredient " + (index + 1) + " quantity");
      qtyInput.addEventListener("input", function (event) {
        state.ingredients[index].qty = event.target.value;
        clearIngredientsErrorIfReady();
      });

      var unitSelect = document.createElement("select");
      unitSelect.className = "select-input ingredient-unit-select";
      unitSelect.setAttribute("aria-label", "Ingredient " + (index + 1) + " unit");
      UNITS.forEach(function (unit) {
        var option = document.createElement("option");
        option.value = unit;
        option.textContent = unit;
        if (unit === item.unit) {
          option.selected = true;
        }
        unitSelect.appendChild(option);
      });
      unitSelect.addEventListener("change", function (event) {
        state.ingredients[index].unit = event.target.value;
      });

      var removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "row-icon-btn row-icon-btn--remove ingredient-remove-btn";
      removeBtn.textContent = "-";
      removeBtn.disabled = disableRemove;
      removeBtn.setAttribute("aria-label", "Remove ingredient " + (index + 1));
      removeBtn.setAttribute("title", disableRemove ? "At least one row is required" : "Remove ingredient");
      removeBtn.addEventListener("click", function () {
        if (state.auth.status === "guest" || state.ingredients.length <= 1) {
          return;
        }
        state.ingredients.splice(index, 1);
        renderIngredients();
        clearIngredientsErrorIfReady();
      });

      row.appendChild(nameInput);
      row.appendChild(qtyInput);
      row.appendChild(unitSelect);
      row.appendChild(removeBtn);
      dom.ingredientsList.appendChild(row);
    });
  }

  function clearIngredientsErrorIfReady() {
    if (getValidIngredients().length > 0 && !hasPartialIngredientRow()) {
      setError(dom.ingredientsError, "");
    }
  }

  function hasPartialIngredientRow() {
    return state.ingredients.some(function (item) {
      var name = (item.name || "").trim();
      var rawQty = String(item.qty || "").trim();
      var qty = parseFloat(rawQty);

      if (!name && !rawQty) {
        return false;
      }
      return !name || !rawQty || isNaN(qty) || qty <= 0;
    });
  }

  /* ------------------------------------------------------------------------
     5. Dynamic Preparation Steps (Numbered + Reorder ^/v)
     ------------------------------------------------------------------------ */
  function renderSteps() {
    if (!dom.stepsList) {
      return;
    }

    dom.stepsList.innerHTML = "";
    var total = state.steps.length;
    var disableRemove = total <= 1;

    state.steps.forEach(function (stepText, index) {
      var li = document.createElement("li");
      li.className = "step-row";

      var badge = document.createElement("span");
      badge.className = "step-number-badge";
      badge.textContent = String(index + 1);
      badge.setAttribute("aria-hidden", "true");

      var textarea = document.createElement("textarea");
      textarea.className = "step-textarea";
      textarea.rows = 2;
      textarea.placeholder = "Describe step " + (index + 1) + "...";
      textarea.value = stepText;
      textarea.setAttribute("aria-label", "Preparation step " + (index + 1));
      textarea.addEventListener("input", function (event) {
        state.steps[index] = event.target.value;
        if (getValidSteps().length > 0) {
          setError(dom.stepsError, "");
        }
      });

      var controls = document.createElement("div");
      controls.className = "step-row-controls";

      var upBtn = document.createElement("button");
      upBtn.type = "button";
      upBtn.className = "row-icon-btn";
      upBtn.textContent = "^";
      upBtn.disabled = index === 0;
      upBtn.setAttribute("aria-label", "Move step " + (index + 1) + " up");
      upBtn.setAttribute("title", "Move up");
      upBtn.addEventListener("click", function () {
        moveStep(index, -1);
      });

      var downBtn = document.createElement("button");
      downBtn.type = "button";
      downBtn.className = "row-icon-btn";
      downBtn.textContent = "v";
      downBtn.disabled = index === total - 1;
      downBtn.setAttribute("aria-label", "Move step " + (index + 1) + " down");
      downBtn.setAttribute("title", "Move down");
      downBtn.addEventListener("click", function () {
        moveStep(index, 1);
      });

      var removeBtn = document.createElement("button");
      removeBtn.type = "button";
      removeBtn.className = "row-icon-btn row-icon-btn--remove";
      removeBtn.textContent = "-";
      removeBtn.disabled = disableRemove;
      removeBtn.setAttribute("aria-label", "Remove step " + (index + 1));
      removeBtn.setAttribute("title", disableRemove ? "At least one step row is required" : "Remove step");
      removeBtn.addEventListener("click", function () {
        if (state.auth.status === "guest" || state.steps.length <= 1) {
          return;
        }
        state.steps.splice(index, 1);
        renderSteps();
        if (getValidSteps().length > 0) {
          setError(dom.stepsError, "");
        }
      });

      controls.appendChild(upBtn);
      controls.appendChild(downBtn);
      controls.appendChild(removeBtn);

      li.appendChild(badge);
      li.appendChild(textarea);
      li.appendChild(controls);
      dom.stepsList.appendChild(li);
    });
  }

  function moveStep(index, delta) {
    if (state.auth.status === "guest") {
      return;
    }
    var targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= state.steps.length) {
      return;
    }
    var swapped = state.steps[index];
    state.steps[index] = state.steps[targetIndex];
    state.steps[targetIndex] = swapped;
    renderSteps();
  }

  /* ------------------------------------------------------------------------
     6. Servings & Time Steppers
     ------------------------------------------------------------------------ */
  function bindSteppers() {
    var stepperButtons = document.querySelectorAll("[data-stepper-target]");
    Array.prototype.forEach.call(stepperButtons, function (btn) {
      btn.addEventListener("click", function () {
        if (state.auth.status === "guest") {
          return;
        }
        var targetId = btn.getAttribute("data-stepper-target");
        var delta = parseInt(btn.getAttribute("data-stepper-delta"), 10) || 0;
        var input = document.getElementById(targetId);
        if (!input) {
          return;
        }

        var min = parseInt(input.min, 10);
        var max = parseInt(input.max, 10);
        var current = parseInt(input.value, 10);
        if (isNaN(current)) {
          current = isNaN(min) ? 0 : min;
        }

        var next = clampInt(current + delta, isNaN(min) ? 0 : min, isNaN(max) ? 9999 : max, current);
        input.value = String(next);
      });
    });

    if (dom.servingsInput) {
      dom.servingsInput.addEventListener("blur", function () {
        dom.servingsInput.value = String(clampInt(dom.servingsInput.value, 1, 50, 4));
      });
    }

    [dom.prepTimeInput, dom.cookTimeInput].forEach(function (input) {
      if (!input) {
        return;
      }
      input.addEventListener("blur", function () {
        input.value = String(clampInt(input.value, 0, 1440, 0));
      });
    });
  }

  /* ------------------------------------------------------------------------
     7. Image Upload & Data URL Preview
     ------------------------------------------------------------------------ */
  function resetImageToPlaceholder() {
    state.imageDataUrl = "";
    if (dom.imageInput) {
      dom.imageInput.value = "";
    }
    if (dom.imagePreviewImg) {
      dom.imagePreviewImg.onerror = null;
      dom.imagePreviewImg.src = PLACEHOLDER_IMAGE;
    }
    if (dom.imageStatusText) {
      dom.imageStatusText.textContent =
        "No file chosen — default placeholder image will be used.";
    }
    if (dom.removeImageBtn) {
      dom.removeImageBtn.hidden = true;
    }
    setError(dom.imageError, "");
  }

  function bindImageUpload() {
    if (!dom.imageInput) {
      return;
    }

    dom.imageInput.addEventListener("change", function (event) {
      if (state.auth.status === "guest") {
        return;
      }
      var file = event.target.files && event.target.files[0];
      if (!file) {
        resetImageToPlaceholder();
        return;
      }

      if (!file.type || file.type.indexOf("image/") !== 0) {
        resetImageToPlaceholder();
        setError(dom.imageError, "Please select a valid image file (JPG, PNG, or WebP).");
        return;
      }

      var reader = new FileReader();
      reader.onload = function (loadEvent) {
        var result = loadEvent.target && typeof loadEvent.target.result === "string"
          ? loadEvent.target.result
          : "";

        if (!result) {
          resetImageToPlaceholder();
          setError(dom.imageError, "Could not read the selected image. Using placeholder instead.");
          return;
        }

        state.imageDataUrl = result;
        if (dom.imagePreviewImg) {
          dom.imagePreviewImg.onerror = null;
          dom.imagePreviewImg.src = result;
        }
        if (dom.imageStatusText) {
          dom.imageStatusText.textContent = "Selected: " + file.name;
        }
        if (dom.removeImageBtn) {
          dom.removeImageBtn.hidden = false;
        }
        setError(dom.imageError, "");
      };

      reader.onerror = function () {
        resetImageToPlaceholder();
        setError(dom.imageError, "Could not read the selected image. Using placeholder instead.");
      };

      reader.readAsDataURL(file);
    });

    if (dom.removeImageBtn) {
      dom.removeImageBtn.addEventListener("click", function () {
        if (state.auth.status === "guest") {
          return;
        }
        resetImageToPlaceholder();
      });
    }
  }

  /* ------------------------------------------------------------------------
     8. Validation, Update & Delete Logic
     ------------------------------------------------------------------------ */
  function validateTitle(showError) {
    var value = dom.titleInput ? dom.titleInput.value.trim() : "";
    var isValid = value.length > 0;

    if (dom.titleInput) {
      dom.titleInput.setAttribute("aria-invalid", String(!isValid && showError));
    }

    if (!isValid && showError) {
      setError(dom.titleError, "Please enter a recipe title.");
    } else if (isValid) {
      setError(dom.titleError, "");
    }

    return isValid;
  }

  function validateForm() {
    state.titleTouched = true;
    var firstInvalidEl = null;

    var hasCategory = state.selectedCategories.length > 0;
    if (!hasCategory) {
      setError(dom.categoriesError, "Please select at least one category.");
      firstInvalidEl = firstInvalidEl || document.querySelector(".pill-toggle[data-category]");
    } else {
      setError(dom.categoriesError, "");
    }

    var hasTitle = validateTitle(true);
    if (!hasTitle) {
      firstInvalidEl = firstInvalidEl || dom.titleInput;
    }

    var validIngredients = getValidIngredients();
    var partialIngredient = hasPartialIngredientRow();
    var hasIngredients = validIngredients.length > 0 && !partialIngredient;
    if (validIngredients.length === 0) {
      setError(dom.ingredientsError, "Please add at least one ingredient with a name and quantity greater than 0.");
      firstInvalidEl = firstInvalidEl || dom.ingredientsList.querySelector("input");
    } else if (partialIngredient) {
      setError(dom.ingredientsError, "Complete or remove any partially filled ingredient row (name and quantity > 0 required).");
      firstInvalidEl = firstInvalidEl || dom.ingredientsList.querySelector("input");
    } else {
      setError(dom.ingredientsError, "");
    }

    var validSteps = getValidSteps();
    var hasSteps = validSteps.length > 0;
    if (!hasSteps) {
      setError(dom.stepsError, "Please add at least one preparation step.");
      firstInvalidEl = firstInvalidEl || dom.stepsList.querySelector("textarea");
    } else {
      setError(dom.stepsError, "");
    }

    var allValid = hasCategory && hasTitle && hasIngredients && hasSteps;
    if (!allValid) {
      setError(dom.formErrorBanner, "Please fix the highlighted fields before updating your recipe.");
      if (firstInvalidEl && typeof firstInvalidEl.focus === "function") {
        firstInvalidEl.focus();
      }
    } else {
      setError(dom.formErrorBanner, "");
    }

    return allValid;
  }

  function buildUpdatedRecipeObject() {
    var base = state.originalRecipe || {};
    var title = dom.titleInput.value.trim();
    var servings = clampInt(dom.servingsInput.value, 1, 50, 4);
    var prepMins = clampInt(dom.prepTimeInput.value, 0, 1440, 10);
    var cookMins = clampInt(dom.cookTimeInput.value, 0, 1440, 0);
    var auth = state.auth;

    var formattedIngredients = getValidIngredients().map(function (item) {
      return formatNumber(parseFloat(item.qty)) + " " + item.unit + " " + item.name.trim();
    });

    var updatedRecipe = Object.assign({}, base, {
      id: base.id || state.recipeId,
      title: title,
      categories: state.selectedCategories.slice(),
      prepTime: prepMins + " mins",
      cookTime: cookMins + " mins",
      servings: servings,
      image: state.imageDataUrl || PLACEHOLDER_IMAGE,
      imageAlt: title,
      description: typeof base.description === "string" ? base.description : "",
      ingredients: formattedIngredients,
      steps: getValidSteps()
    });

    if (Object.prototype.hasOwnProperty.call(base, "author")) {
      updatedRecipe.author = base.author;
    }
    if (Object.prototype.hasOwnProperty.call(base, "userId")) {
      updatedRecipe.userId = base.userId;
    }

    if (auth.status === "authenticated" && auth.user) {
      if (!updatedRecipe.author) {
        updatedRecipe.author = auth.user.fullName || "Home Cook";
      }
      if (!updatedRecipe.userId && auth.user.id) {
        updatedRecipe.userId = auth.user.id;
      }
    }

    return updatedRecipe;
  }

  function saveUpdatedRecipeWithQuotaFallback(updatedRecipe, existingRecipes) {
    var updatedList = existingRecipes.slice();
    var matchIndex = updatedList.findIndex(function (item) {
      return item && item.id && String(item.id) === String(updatedRecipe.id);
    });

    if (matchIndex >= 0) {
      updatedList[matchIndex] = updatedRecipe;
    } else {
      updatedList.unshift(updatedRecipe);
    }

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
      syncSubmittedRecipesAndUser(updatedList);
      return true;
    } catch (error) {
      if (updatedRecipe.image !== PLACEHOLDER_IMAGE) {
        updatedRecipe.image = PLACEHOLDER_IMAGE;
        if (matchIndex >= 0) {
          updatedList[matchIndex] = updatedRecipe;
        }
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updatedList));
          syncSubmittedRecipesAndUser(updatedList);
          return true;
        } catch (fallbackError) {
          return false;
        }
      }
      return false;
    }
  }

  function handleUpdateSubmit(event) {
    event.preventDefault();

    if (state.auth.status === "guest") {
      setError(dom.formErrorBanner, "Please sign in to update a recipe.");
      return;
    }

    if (!state.originalRecipe) {
      return;
    }

    if (!validateForm()) {
      return;
    }

    var existingRecipes = loadStoredRecipes();
    var updatedRecipe = buildUpdatedRecipeObject();
    var saved = saveUpdatedRecipeWithQuotaFallback(updatedRecipe, existingRecipes);

    if (!saved) {
      setError(
        dom.formErrorBanner,
        "Unable to save changes to browser storage. Please check storage permissions and try again."
      );
      return;
    }

    clearEditDraft();
    window.location.href = MY_RECIPES_URL;
  }

  function handleDeleteRecipe() {
    if (state.auth.status === "guest") {
      setError(dom.formErrorBanner, "Please sign in to delete a recipe.");
      return;
    }

    if (!state.originalRecipe) {
      return;
    }

    var recipeTitle = (dom.titleInput && dom.titleInput.value.trim()) || state.originalRecipe.title || "this recipe";
    var confirmed = window.confirm('Delete "' + recipeTitle + '"? This action cannot be undone.');
    if (!confirmed) {
      return;
    }

    var existingRecipes = loadStoredRecipes();
    var remainingRecipes = existingRecipes.filter(function (item) {
      return !(item && item.id && String(item.id) === String(state.recipeId));
    });

    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(remainingRecipes));
      syncSubmittedRecipesAndUser(remainingRecipes);
    } catch (error) {
      setError(
        dom.formErrorBanner,
        "Unable to delete recipe from browser storage. Please check storage permissions and try again."
      );
      return;
    }

    clearEditDraft();
    window.location.href = MY_RECIPES_URL;
  }

  /* ------------------------------------------------------------------------
     9. Initialization
     ------------------------------------------------------------------------ */
  function cacheDom() {
    dom.notFoundCard = document.getElementById("edit-not-found");
    dom.form = document.getElementById("edit-recipe-form");
    dom.formErrorBanner = document.getElementById("form-error-banner");
    dom.categoriesError = document.getElementById("categories-error");
    dom.toggleMoreTagsBtn = document.getElementById("toggle-more-tags");
    dom.extraTagsContainer = document.getElementById("extra-category-pills");

    dom.titleInput = document.getElementById("recipe-title");
    dom.titleError = document.getElementById("title-error");

    dom.servingsInput = document.getElementById("recipe-servings");
    dom.prepTimeInput = document.getElementById("recipe-prep-time");
    dom.cookTimeInput = document.getElementById("recipe-cook-time");

    dom.ingredientsList = document.getElementById("ingredients-list");
    dom.addIngredientBtn = document.getElementById("add-ingredient-btn");
    dom.ingredientsError = document.getElementById("ingredients-error");

    dom.stepsList = document.getElementById("steps-list");
    dom.addStepBtn = document.getElementById("add-step-btn");
    dom.stepsError = document.getElementById("steps-error");

    dom.imageInput = document.getElementById("recipe-image-input");
    dom.imagePreviewImg = document.getElementById("image-preview-img");
    dom.imageStatusText = document.getElementById("image-status-text");
    dom.removeImageBtn = document.getElementById("remove-image-btn");
    dom.imageError = document.getElementById("image-error");

    dom.deleteBtn = document.getElementById("delete-recipe-btn");
    dom.updateBtn = document.getElementById("update-recipe-btn");
  }

  function bindEvents() {
    if (dom.titleInput) {
      dom.titleInput.addEventListener("input", function () {
        state.titleTouched = true;
        validateTitle(true);
      });
      dom.titleInput.addEventListener("blur", function () {
        state.titleTouched = true;
        validateTitle(true);
      });
    }

    if (dom.addIngredientBtn) {
      dom.addIngredientBtn.addEventListener("click", function () {
        if (state.auth.status === "guest") {
          return;
        }
        state.ingredients.push({ name: "", qty: "", unit: "g" });
        renderIngredients();
        var inputs = dom.ingredientsList.querySelectorAll(".ingredient-name-input");
        if (inputs.length > 0) {
          inputs[inputs.length - 1].focus();
        }
      });
    }

    if (dom.addStepBtn) {
      dom.addStepBtn.addEventListener("click", function () {
        if (state.auth.status === "guest") {
          return;
        }
        state.steps.push("");
        renderSteps();
        var textareas = dom.stepsList.querySelectorAll(".step-textarea");
        if (textareas.length > 0) {
          textareas[textareas.length - 1].focus();
        }
      });
    }

    if (dom.form) {
      dom.form.addEventListener("submit", handleUpdateSubmit);
    }

    if (dom.deleteBtn) {
      dom.deleteBtn.addEventListener("click", handleDeleteRecipe);
    }
  }

  async function init() {
    cacheDom();
    bindCategoryControls();
    bindSteppers();
    bindImageUpload();
    bindEvents();

    state.auth = await detectAuthMode();

    var params = new URLSearchParams(window.location.search);
    var recipeId = (params.get("id") || "").trim();
    var matchedRecipe = findRecipeById(recipeId);

    if (
      matchedRecipe &&
      state.auth.status === "authenticated" &&
      state.auth.user &&
      !doesRecipeBelongToUser(matchedRecipe, state.auth.user)
    ) {
      matchedRecipe = null;
    }

    if (!matchedRecipe) {
      showNotFoundState();
      return;
    }

    state.recipeId = matchedRecipe.id || recipeId;
    state.originalRecipe = matchedRecipe;

    populateFormFromRecipe(matchedRecipe);
    applyGuestFormState();
  }

  document.addEventListener("DOMContentLoaded", function () {
    init();
  });
})();
