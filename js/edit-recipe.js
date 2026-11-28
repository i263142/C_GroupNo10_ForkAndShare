/**
 * FORK & SHARE — Edit Recipe Page Logic (pages/edit-recipe.html)
 *
 * Responsibilities:
 * 1. Check standalone auth state safely via localStorage ("forkAndShare_currentUser")
 *    without depending on js/account.js.
 * 2. Load the target recipe by ?id=... from localStorage ("forkAndShare_myRecipes")
 *    with fallback to "forkAndShare_editRecipe" (localStorage/sessionStorage).
 * 3. Pre-fill categories, title, servings, prep/cook times, ingredients, steps,
 *    and image preview; show a "Recipe not found" state if no recipe matches.
 * 4. Validate and update the recipe in "forkAndShare_myRecipes" (preserving id
 *    and author/userId), clear "forkAndShare_editRecipe", and redirect to
 *    my-recipes.html; support deleting with confirmation.
 */

(function () {
  "use strict";

  var STORAGE_KEYS = {
    MY_RECIPES: "forkAndShare_myRecipes",
    EDIT_RECIPE_DRAFT: "forkAndShare_editRecipe",
    SUBMITTED_RECIPES: "forkAndShare_submittedRecipes",
    CURRENT_USER: "forkAndShare_currentUser",
    USERS: "forkAndShare_users"
  };

  var MY_RECIPES_URL = "my-recipes.html";
  var PLACEHOLDER_IMAGE = "../images/meal-placeholder.jpg";
  var UNITS = ["g", "kg", "ml", "cups", "tbsp", "tsp", "pieces"];

  var state = {
    targetRecipe: null,
    selectedCategories: [],
    ingredients: [{ name: "", qty: "", unit: "g" }],
    steps: [""],
    imageDataUrl: "",
    titleTouched: false,
    auth: { status: "standalone", user: null }
  };

  var dom = {};

  /* ------------------------------------------------------------------------
     1. Auth & Storage Helpers
     ------------------------------------------------------------------------ */
  async function detectAuthMode() {
    try {
      var rawUser = window.localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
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
    if (!dom.form) {
      return;
    }
    if (state.auth.status !== "guest") {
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

  function loadStoredRecipes() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEYS.MY_RECIPES);
      if (!raw) {
        return [];
      }
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      return [];
    }
  }

  function readDraftRecipe() {
    var storages = [window.localStorage, window.sessionStorage];
    for (var i = 0; i < storages.length; i += 1) {
      try {
        var raw = storages[i].getItem(STORAGE_KEYS.EDIT_RECIPE_DRAFT);
        if (!raw) {
          continue;
        }
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          return parsed;
        }
      } catch (error) {
        // Ignore storage access or JSON errors
      }
    }
    return null;
  }

  function clearEditDraft() {
    try {
      window.localStorage.removeItem(STORAGE_KEYS.EDIT_RECIPE_DRAFT);
    } catch (error) {
      // Ignore storage errors
    }
    try {
      window.sessionStorage.removeItem(STORAGE_KEYS.EDIT_RECIPE_DRAFT);
    } catch (error) {
      // Ignore storage errors
    }
  }

  function syncSubmittedRecipesAndUser(allRecipes) {
    var auth = state.auth;
    var user = auth.status === "authenticated" ? auth.user : null;
    var userRecipes = user
      ? allRecipes.filter(function (item) { return doesRecipeBelongToUser(item, user); })
      : allRecipes.slice();

    try {
      window.localStorage.setItem(STORAGE_KEYS.SUBMITTED_RECIPES, JSON.stringify(userRecipes));

      if (user) {
        user.submittedCount = userRecipes.length;
        window.localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));

        var rawUsers = window.localStorage.getItem(STORAGE_KEYS.USERS);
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
              window.localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
            }
          }
        }
      }
    } catch (error) {
      // Ignore storage errors gracefully
    }
  }

  function findRecipeForEditing() {
    var params = new URLSearchParams(window.location.search);
    var requestedId = params.get("id");
    var storedRecipes = loadStoredRecipes();

    if (requestedId) {
      var fromStored = storedRecipes.find(function (item) {
        return item && String(item.id) === String(requestedId);
      });
      if (fromStored) {
        return fromStored;
      }

      var draftWithId = readDraftRecipe();
      if (draftWithId && String(draftWithId.id) === String(requestedId)) {
        return draftWithId;
      }
      return null;
    }

    var draft = readDraftRecipe();
    if (draft && draft.id) {
      var matched = storedRecipes.find(function (item) {
        return item && String(item.id) === String(draft.id);
      });
      return matched || draft;
    }

    return draft;
  }

  /* ------------------------------------------------------------------------
     2. Parsing & Formatting Helpers
     ------------------------------------------------------------------------ */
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

  function formatNumber(num) {
    var rounded = Math.round(num * 100) / 100;
    return String(rounded);
  }

  function parseMinutesValue(value, fallback) {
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

  function matchKnownUnit(rawUnit) {
    if (!rawUnit) {
      return "";
    }
    var lower = String(rawUnit).trim().toLowerCase();
    if (lower === "cup") {
      return "cups";
    }
    if (lower === "piece" || lower === "pcs") {
      return "pieces";
    }
    for (var i = 0; i < UNITS.length; i += 1) {
      if (UNITS[i].toLowerCase() === lower) {
        return UNITS[i];
      }
    }
    return "";
  }

  function parseIngredientEntry(entry) {
    if (entry && typeof entry === "object") {
      return {
        name: String(entry.name || "").trim(),
        qty: entry.qty !== undefined && entry.qty !== null ? String(entry.qty) : "",
        unit: matchKnownUnit(entry.unit) || "g"
      };
    }

    var text = String(entry || "").trim();
    if (!text) {
      return { name: "", qty: "", unit: "g" };
    }

    // Match "<qty><optional unit> <name>" or "<qty> <unit> <name>"
    var match = text.match(/^(\d+(?:\.\d+)?)\s*([a-zA-Z]+)?\s+(.+)$/);
    if (match) {
      var qty = match[1];
      var maybeUnit = match[2] || "";
      var rest = match[3].trim();
      var knownUnit = matchKnownUnit(maybeUnit);

      if (knownUnit) {
        return { name: rest, qty: qty, unit: knownUnit };
      }

      var combinedName = maybeUnit ? maybeUnit + " " + rest : rest;
      return { name: combinedName.trim(), qty: qty, unit: "pieces" };
    }

    return { name: text, qty: "1", unit: "pieces" };
  }

  function getRecipeCategories(recipe) {
    var rawList = [];
    if (Array.isArray(recipe.categories)) {
      rawList = rawList.concat(recipe.categories);
    }
    if (Array.isArray(recipe.tags)) {
      rawList = rawList.concat(recipe.tags);
    }
    if (typeof recipe.category === "string" && recipe.category.trim()) {
      rawList.push(recipe.category.trim());
    }

    var seen = {};
    return rawList
      .map(function (cat) {
        return typeof cat === "string" ? cat.trim() : "";
      })
      .filter(function (cat) {
        if (!cat) {
          return false;
        }
        var key = cat.toLowerCase();
        if (key === "all" || seen[key]) {
          return false;
        }
        seen[key] = true;
        return true;
      });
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
        var isExpanded = dom.toggleMoreTagsBtn.getAttribute("aria-expanded") === "true";
        setExtraTagsExpanded(!isExpanded);
      });
    }
  }

  function prefillCategories(recipe) {
    var recipeCats = getRecipeCategories(recipe);
    var pills = document.querySelectorAll(".pill-toggle[data-category]");
    var hasExtraSelected = false;

    state.selectedCategories = [];

    Array.prototype.forEach.call(pills, function (pill) {
      var pillCat = (pill.getAttribute("data-category") || "").trim();
      var matched = findCategoryIndex(recipeCats, pillCat) !== -1;

      pill.classList.toggle("is-selected", matched);
      pill.setAttribute("aria-pressed", String(matched));

      if (matched) {
        if (findCategoryIndex(state.selectedCategories, pillCat) === -1) {
          state.selectedCategories.push(pillCat);
        }
        if (dom.extraTagsContainer && dom.extraTagsContainer.contains(pill)) {
          hasExtraSelected = true;
        }
      }
    });

    // Preserve any custom tags not represented in the predefined pill list
    recipeCats.forEach(function (cat) {
      if (findCategoryIndex(state.selectedCategories, cat) === -1) {
        state.selectedCategories.push(cat);
      }
    });

    if (hasExtraSelected) {
      setExtraTagsExpanded(true);
    }
  }

  /* ------------------------------------------------------------------------
     4. Dynamic Ingredients List
     ------------------------------------------------------------------------ */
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
        if (state.ingredients.length <= 1) {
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

  /* ------------------------------------------------------------------------
     5. Dynamic Preparation Steps (Numbered + Reorder ^/v)
     ------------------------------------------------------------------------ */
  function moveStep(index, delta) {
    var targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= state.steps.length) {
      return;
    }
    var swapped = state.steps[index];
    state.steps[index] = state.steps[targetIndex];
    state.steps[targetIndex] = swapped;
    renderSteps();
  }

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
        if (state.steps.length <= 1) {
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

  /* ------------------------------------------------------------------------
     6. Servings & Time Steppers
     ------------------------------------------------------------------------ */
  function bindSteppers() {
    var stepperButtons = document.querySelectorAll("[data-stepper-target]");
    Array.prototype.forEach.call(stepperButtons, function (btn) {
      btn.addEventListener("click", function () {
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
     7. Image Upload & Preview
     ------------------------------------------------------------------------ */
  function resetImageToPlaceholder() {
    state.imageDataUrl = "";
    if (dom.imageInput) {
      dom.imageInput.value = "";
    }
    if (dom.imagePreviewImg) {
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

  function applyInitialImage(imageSrc) {
    if (!imageSrc || imageSrc === PLACEHOLDER_IMAGE) {
      resetImageToPlaceholder();
      return;
    }

    state.imageDataUrl = imageSrc;
    if (dom.imagePreviewImg) {
      dom.imagePreviewImg.onerror = function () {
        this.onerror = null;
        this.src = PLACEHOLDER_IMAGE;
      };
      dom.imagePreviewImg.src = imageSrc;
    }
    if (dom.imageStatusText) {
      dom.imageStatusText.textContent = "Current recipe photo loaded.";
    }
    if (dom.removeImageBtn) {
      dom.removeImageBtn.hidden = false;
    }
    setError(dom.imageError, "");
  }

  function bindImageUpload() {
    if (!dom.imageInput) {
      return;
    }

    dom.imageInput.addEventListener("change", function (event) {
      var file = event.target.files && event.target.files[0];
      if (!file) {
        return;
      }

      if (!file.type || file.type.indexOf("image/") !== 0) {
        setError(dom.imageError, "Please select a valid image file (JPG, PNG, or WebP).");
        return;
      }

      var reader = new FileReader();
      reader.onload = function (loadEvent) {
        var result = loadEvent.target && typeof loadEvent.target.result === "string"
          ? loadEvent.target.result
          : "";

        if (!result) {
          setError(dom.imageError, "Could not read the selected image. Keeping existing photo.");
          return;
        }

        state.imageDataUrl = result;
        if (dom.imagePreviewImg) {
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
        setError(dom.imageError, "Could not read the selected image. Keeping existing photo.");
      };

      reader.readAsDataURL(file);
    });

    if (dom.removeImageBtn) {
      dom.removeImageBtn.addEventListener("click", resetImageToPlaceholder);
    }
  }

  /* ------------------------------------------------------------------------
     8. Validation, Update & Delete Actions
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
    var existing = state.targetRecipe;
    var auth = state.auth;
    var title = dom.titleInput.value.trim();
    var servings = clampInt(dom.servingsInput.value, 1, 50, 4);
    var prepMins = clampInt(dom.prepTimeInput.value, 0, 1440, 10);
    var cookMins = clampInt(dom.cookTimeInput.value, 0, 1440, 0);

    var formattedIngredients = getValidIngredients().map(function (item) {
      return formatNumber(parseFloat(item.qty)) + " " + item.unit + " " + item.name.trim();
    });

    var updated = Object.assign({}, existing, {
      id: existing.id,
      title: title,
      categories: state.selectedCategories.slice(),
      prepTime: prepMins + " mins",
      cookTime: cookMins + " mins",
      servings: servings,
      image: state.imageDataUrl || PLACEHOLDER_IMAGE,
      imageAlt: title,
      ingredients: formattedIngredients,
      steps: getValidSteps()
    });

    if (auth.status === "authenticated" && auth.user) {
      updated.author = existing.author || auth.user.fullName || "Home Cook";
      updated.userId = existing.userId || auth.user.id || null;
    } else {
      if (Object.prototype.hasOwnProperty.call(existing, "author")) {
        updated.author = existing.author;
      }
      if (Object.prototype.hasOwnProperty.call(existing, "userId")) {
        updated.userId = existing.userId;
      }
    }

    return updated;
  }

  function persistUpdatedRecipe(updatedRecipe) {
    var existingRecipes = loadStoredRecipes();
    var idx = existingRecipes.findIndex(function (item) {
      return item && String(item.id) === String(updatedRecipe.id);
    });

    var nextRecipes = existingRecipes.slice();
    if (idx !== -1) {
      nextRecipes[idx] = updatedRecipe;
    } else {
      nextRecipes.unshift(updatedRecipe);
    }

    try {
      window.localStorage.setItem(STORAGE_KEYS.MY_RECIPES, JSON.stringify(nextRecipes));
      syncSubmittedRecipesAndUser(nextRecipes);
      return true;
    } catch (error) {
      if (updatedRecipe.image !== PLACEHOLDER_IMAGE) {
        updatedRecipe.image = PLACEHOLDER_IMAGE;
        try {
          window.localStorage.setItem(STORAGE_KEYS.MY_RECIPES, JSON.stringify(nextRecipes));
          syncSubmittedRecipesAndUser(nextRecipes);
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
    if (!state.targetRecipe || !validateForm()) {
      return;
    }

    var updatedRecipe = buildUpdatedRecipeObject();
    if (!persistUpdatedRecipe(updatedRecipe)) {
      setError(
        dom.formErrorBanner,
        "Unable to update recipe in browser storage. Please check storage permissions and try again."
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
    if (!state.targetRecipe) {
      return;
    }

    var title = state.targetRecipe.title || "this recipe";
    var confirmed = window.confirm(
      'Are you sure you want to delete "' + title + '"? This action cannot be undone.'
    );
    if (!confirmed) {
      return;
    }

    var targetId = String(state.targetRecipe.id);
    var remaining = loadStoredRecipes().filter(function (item) {
      return item && String(item.id) !== targetId;
    });

    try {
      window.localStorage.setItem(STORAGE_KEYS.MY_RECIPES, JSON.stringify(remaining));
      syncSubmittedRecipesAndUser(remaining);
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
     9. Pre-fill & Initialization
     ------------------------------------------------------------------------ */
  function populateForm(recipe) {
    prefillCategories(recipe);

    if (dom.titleInput) {
      dom.titleInput.value = recipe.title || "";
    }
    if (dom.servingsInput) {
      dom.servingsInput.value = String(clampInt(recipe.servings, 1, 50, 4));
    }
    if (dom.prepTimeInput) {
      dom.prepTimeInput.value = String(parseMinutesValue(recipe.prepTime, 10));
    }
    if (dom.cookTimeInput) {
      dom.cookTimeInput.value = String(parseMinutesValue(recipe.cookTime, 0));
    }

    if (Array.isArray(recipe.ingredients) && recipe.ingredients.length > 0) {
      state.ingredients = recipe.ingredients.map(parseIngredientEntry);
    } else {
      state.ingredients = [{ name: "", qty: "", unit: "g" }];
    }

    if (Array.isArray(recipe.steps) && recipe.steps.length > 0) {
      state.steps = recipe.steps.map(function (step) {
        return String(step || "");
      });
    } else {
      state.steps = [""];
    }

    renderIngredients();
    renderSteps();
    applyInitialImage(recipe.image || "");
  }

  function cacheDom() {
    dom.notFoundBox = document.getElementById("edit-not-found");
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

    var recipe = findRecipeForEditing();
    if (!recipe) {
      if (dom.form) {
        dom.form.hidden = true;
      }
      if (dom.notFoundBox) {
        dom.notFoundBox.hidden = false;
      }
      return;
    }

    state.targetRecipe = recipe;
    if (dom.notFoundBox) {
      dom.notFoundBox.hidden = true;
    }
    if (dom.form) {
      dom.form.hidden = false;
    }

    bindCategoryControls();
    bindSteppers();
    bindImageUpload();
    bindEvents();
    populateForm(recipe);

    state.auth = await detectAuthMode();
    applyGuestFormState();
  }

  document.addEventListener("DOMContentLoaded", function () {
    init();
  });
})();
