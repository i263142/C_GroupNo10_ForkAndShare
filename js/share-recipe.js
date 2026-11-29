/**
 * FORK & SHARE — Submit Recipe Page Logic (pages/share-recipe.html)
 *
 * Responsibilities:
 * 1. Manage multi-select category pills and "Show more" extra tags.
 * 2. Manage dynamic ingredient rows (Name, Qty, Unit, remove) and numbered
 *    preparation step rows (reorder ^/v, remove).
 * 3. Handle servings, prep time, and optional cook time stepper controls.
 * 4. Convert uploaded image files to Data URLs with graceful fallback to
 *    ../images/meal-placeholder.jpg.
 * 5. Validate required fields with inline error messages, save the new recipe
 *    into localStorage ("forkAndShare_myRecipes") matching my-recipes.js schema,
 *    and redirect to my-recipes.html.
 */

(function () {
  "use strict";

  var STORAGE_KEY = "forkAndShare_myRecipes";
  var SUBMITTED_RECIPES_KEY = "forkAndShare_submittedRecipes";
  var CURRENT_USER_KEY = "forkAndShare_currentUser";
  var USERS_KEY = "forkAndShare_users";
  var MY_RECIPES_URL = "my-recipes.html";
  var PLACEHOLDER_IMAGE = "../images/meal-placeholder.jpg";
  var UNITS = ["g", "kg", "ml", "cups", "tbsp", "tsp", "pieces"];

  var state = {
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

  function slugifyTitle(title) {
    var base = title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
    return base || "custom-recipe";
  }

  function generateUniqueId(title, existingRecipes) {
    var base = slugifyTitle(title);
    var usedIds = existingRecipes.map(function (item) {
      return item && item.id ? String(item.id).toLowerCase() : "";
    });

    if (usedIds.indexOf(base) === -1) {
      return base;
    }

    var counter = 2;
    while (usedIds.indexOf(base + "-" + counter) !== -1) {
      counter += 1;
    }
    return base + "-" + counter;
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
     2. Categories & "Show more" Tags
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

  /* ------------------------------------------------------------------------
     3. Dynamic Ingredients List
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
     4. Dynamic Preparation Steps (Numbered + Reorder ^/v)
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

  /* ------------------------------------------------------------------------
     5. Servings & Time Steppers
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
     6. Image Upload & Data URL Preview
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

  function bindImageUpload() {
    if (!dom.imageInput) {
      return;
    }

    dom.imageInput.addEventListener("change", function (event) {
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
      dom.removeImageBtn.addEventListener("click", resetImageToPlaceholder);
    }
  }

  /* ------------------------------------------------------------------------
     7. Validation & Submission to localStorage ("forkAndShare_myRecipes")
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
      setError(dom.formErrorBanner, "Please fix the highlighted fields before submitting your recipe.");
      if (firstInvalidEl && typeof firstInvalidEl.focus === "function") {
        firstInvalidEl.focus();
      }
    } else {
      setError(dom.formErrorBanner, "");
    }

    return allValid;
  }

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

  function saveRecipeWithQuotaFallback(recipe, existingRecipes) {
    var updated = [recipe].concat(existingRecipes);
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      syncSubmittedRecipesAndUser(updated);
      return true;
    } catch (error) {
      // If an uploaded Data URL exceeded localStorage quota, fall back gracefully to placeholder
      if (recipe.image !== PLACEHOLDER_IMAGE) {
        recipe.image = PLACEHOLDER_IMAGE;
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          syncSubmittedRecipesAndUser(updated);
          return true;
        } catch (fallbackError) {
          return false;
        }
      }
      return false;
    }
  }

  function buildNewRecipeObject(existingRecipes) {
    var title = dom.titleInput.value.trim();
    var servings = clampInt(dom.servingsInput.value, 1, 50, 4);
    var prepMins = clampInt(dom.prepTimeInput.value, 0, 1440, 10);
    var cookMins = clampInt(dom.cookTimeInput.value, 0, 1440, 0);
    var auth = state.auth;

    var formattedIngredients = getValidIngredients().map(function (item) {
      return formatNumber(parseFloat(item.qty)) + " " + item.unit + " " + item.name.trim();
    });

    var recipeObj = {
      id: generateUniqueId(title, existingRecipes),
      title: title,
      categories: state.selectedCategories.slice(),
      prepTime: prepMins + " mins",
      cookTime: cookMins + " mins",
      servings: servings,
      image: state.imageDataUrl || PLACEHOLDER_IMAGE,
      imageAlt: title,
      description: "",
      ingredients: formattedIngredients,
      steps: getValidSteps()
    };

    if (auth.status === "authenticated" && auth.user) {
      recipeObj.author = auth.user.fullName || "Home Cook";
      recipeObj.userId = auth.user.id || null;
    }

    return recipeObj;
  }

  function handleSubmit(event) {
    event.preventDefault();

    if (state.auth.status === "guest") {
      setError(dom.formErrorBanner, "Please sign in to submit a recipe.");
      return;
    }

    if (!validateForm()) {
      return;
    }

    var existingRecipes = loadStoredRecipes();
    var newRecipe = buildNewRecipeObject(existingRecipes);

    var saved = saveRecipeWithQuotaFallback(newRecipe, existingRecipes);
    if (!saved) {
      setError(
        dom.formErrorBanner,
        "Unable to save recipe to browser storage. Please check storage permissions and try again."
      );
      return;
    }

    window.location.href = MY_RECIPES_URL;
  }

  /* ------------------------------------------------------------------------
     8. Initialization
     ------------------------------------------------------------------------ */
  function cacheDom() {
    dom.form = document.getElementById("share-recipe-form");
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
      dom.form.addEventListener("submit", handleSubmit);
    }
  }

  async function init() {
    cacheDom();
    bindCategoryControls();
    bindSteppers();
    bindImageUpload();
    bindEvents();

    renderIngredients();
    renderSteps();

    state.auth = await detectAuthMode();
    applyGuestFormState();
  }

  document.addEventListener("DOMContentLoaded", function () {
    init();
  });
})();
