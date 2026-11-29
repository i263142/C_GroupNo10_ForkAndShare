/**
 * FORK & SHARE — My Recipes Page Logic (pages/my-recipes.html)
 *
 * Responsibilities:
 * 1. Render the responsive "My Recipes" card grid with the "Create New" action card
 *    always pinned first.
 * 2. Load and persist user-created recipes in localStorage (starts empty
 *    when no recipes exist and strips any untouched legacy seed items).
 * 3. Navigate to Submit Recipe ("share-recipe.html") on Create New click, and to
 *    Edit Recipe ("edit-recipe.html?id=...") with pre-filled recipe data on pencil
 *    icon click (stopping event propagation so card details don't open).
 * 4. Save the selected recipe to storage and navigate to
 *    Recipe Details ("recipe-details.html?id=...") when clicking a recipe card.
 * 5. Support search query & category filtering via in-body controls, URL params,
 *    custom events ("forkAndShare:filterChange"), and window.ForkAndShareMyRecipes.
 */

(function () {
  "use strict";

  /* ------------------------------------------------------------------------
     1. Configuration, Routes & Category Contract
     ------------------------------------------------------------------------ */
  var ROUTES = {
    createRecipe: "share-recipe.html",
    editRecipe: "edit-recipe.html",
    recipeDetails: "recipe-details.html"
  };

  var STORAGE_KEYS = {
    MY_RECIPES: "forkAndShare_myRecipes",
    EDIT_RECIPE_DRAFT: "forkAndShare_editRecipe",
    SELECTED_RECIPE: "forkAndShare_selectedRecipe",
    CURRENT_USER: "forkAndShare_currentUser",
    USERS: "forkAndShare_users"
  };

  var FALLBACK_IMAGE = "../images/meal-placeholder.jpg";

  var CATEGORIES = [
    "All",
    "Breakfast",
    "Lunch",
    "Snack",
    "Dinner",
    "Starter",
    "Main Course",
    "Dessert",
    "Sweet-Snack",
    "Soups",
    "Drinks",
    "Hot",
    "Cold",
    "Vegetarian",
    "Vegan",
    "Halal",
    "Gluten-Free",
    "Dairy-Free",
    "High-Protein",
    "Low-Carb",
    "Quick & Easy",
    "30-Min",
    "One-Pot",
    "Pakistani",
    "South Asian",
    "Indian",
    "Italian",
    "Asian",
    "Mexican",
    "Eid"
  ];

  var KNOWN_EXTRA_TAGS = [
    "Nut-Free",
    "Keto",
    "Comfort",
    "Baking",
    "Brunch",
    "Weeknight",
    "American",
    "Mediterranean",
    "Winter",
    "Summer",
    "Spring",
    "Autumn",
    "Monsoon"
  ];

  /* ------------------------------------------------------------------------
     2. Legacy Seed Signatures (Cleaned Up Automatically If Untouched)
     ------------------------------------------------------------------------ */
  var LEGACY_SEED_SIGNATURES = {
    sandwiches: {
      title: "Sandwiches",
      image: "../images/meal-placeholder.jpg",
      description:
        "Crisp cucumber, vine-ripened tomato, herb cream cheese, and shaved cheddar layered between toasted whole-grain slices."
    },
    nankhatai: {
      title: "Nankhatai",
      image: "../images/meal-placeholder.jpg",
      description:
        "Melt-in-the-mouth traditional shortbread biscuits infused with green cardamom, nutmeg, and toasted almond slivers."
    },
    "spinach-feta-omelette": {
      title: "Spinach & Feta Omelette",
      image: "../images/spinach-feta-omelette.jpg",
      description:
        "Fluffy folded eggs filled with sautéed baby spinach, tangy crumbled feta cheese, and fragrant fresh dill."
    },
    "warm-berry-oat-bowl": {
      title: "Warm Berry Oat Bowl",
      image: "../images/oat-berry-bowl.jpg",
      description:
        "Creamy rolled oats simmered with milk and topped with blueberries, banana slices, toasted walnuts, and wildflower honey."
    },
    "herb-chicken-flatbread": {
      title: "Herb Chicken Flatbread",
      image: "../images/herb-chicken-flatbread.jpg",
      description:
        "Crisp whole-wheat flatbread brushed with basil pesto and finished with grilled herb chicken, peppery arugula, and shaved parmesan."
    },
    "coconut-red-lentil-curry": {
      title: "Coconut Red Lentil Curry",
      image: "../images/coconut-red-lentil-curry.jpg",
      description:
        "Velvety red lentils simmered with coconut milk, fresh ginger, turmeric, diced tomatoes, and wilted spinach."
    }
  };

  function isUntouchedLegacySeed(recipe) {
    if (!recipe || typeof recipe !== "object" || !recipe.id) {
      return false;
    }

    var signature = LEGACY_SEED_SIGNATURES[recipe.id];
    if (!signature) {
      return false;
    }

    return (
      recipe.title === signature.title &&
      recipe.image === signature.image &&
      recipe.description === signature.description
    );
  }

  /* ------------------------------------------------------------------------
     3. Application State & DOM Cache
     ------------------------------------------------------------------------ */
  var state = {
    recipes: [],
    searchQuery: "",
    categoryFilter: "All",
    auth: { status: "standalone", user: null }
  };

  var dom = {};

  /* ------------------------------------------------------------------------
     4. Auth, Storage & URL Helpers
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

  function renderAuthStatus() {
    var auth = state.auth;
    var isGuest = auth.status === "guest";

    if (dom.authBadge) {
      if (auth.status === "authenticated" && auth.user) {
        dom.authBadge.textContent = "Signed in as " + (auth.user.fullName || "Home Cook");
        dom.authBadge.hidden = false;
      } else {
        dom.authBadge.textContent = "";
        dom.authBadge.hidden = true;
      }
    }

    if (dom.searchInput) {
      dom.searchInput.disabled = isGuest;
    }

    if (dom.createCard) {
      dom.createCard.disabled = isGuest;
      if (isGuest) {
        dom.createCard.setAttribute("aria-disabled", "true");
        dom.createCard.classList.add("is-disabled");
      } else {
        dom.createCard.removeAttribute("aria-disabled");
        dom.createCard.classList.remove("is-disabled");
      }
    }
  }

  function cloneRecipe(recipe) {
    return JSON.parse(JSON.stringify(recipe));
  }

  function loadRecipes() {
    var auth = state.auth;
    if (auth.status === "guest") {
      return [];
    }

    try {
      var raw = window.localStorage.getItem(STORAGE_KEYS.MY_RECIPES);
      if (!raw) {
        return [];
      }

      var parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }

      var cleanedRecipes = parsed.filter(function (recipe) {
        return recipe && typeof recipe === "object" && !isUntouchedLegacySeed(recipe);
      });

      if (cleanedRecipes.length !== parsed.length) {
        saveRecipes(cleanedRecipes);
      }

      if (auth.status === "authenticated" && auth.user) {
        return cleanedRecipes.filter(function (recipe) {
          return doesRecipeBelongToUser(recipe, auth.user);
        });
      }

      return cleanedRecipes;
    } catch (error) {
      return [];
    }
  }

  function saveRecipes(recipes) {
    try {
      window.localStorage.setItem(STORAGE_KEYS.MY_RECIPES, JSON.stringify(recipes));
    } catch (error) {
      // Ignore storage quota / privacy-mode errors gracefully
    }
  }

  function normalizeCategory(value) {
    if (!value || typeof value !== "string") {
      return "All";
    }

    var trimmed = value.trim();
    var target = trimmed.toLowerCase();
    var allKnown = CATEGORIES.concat(KNOWN_EXTRA_TAGS);
    var matched = allKnown.find(function (cat) {
      return cat.toLowerCase() === target;
    });

    return matched || "All";
  }

  function readInitialFiltersFromContext() {
    var params = new URLSearchParams(window.location.search);
    var urlQuery = params.get("q") || params.get("search") || "";
    var urlCategory = params.get("category") || "";

    var rootQuery = dom.pageRoot ? dom.pageRoot.getAttribute("data-search-query") || "" : "";
    var rootCategory = dom.pageRoot ? dom.pageRoot.getAttribute("data-category-filter") || "" : "";

    state.searchQuery = (urlQuery || rootQuery).trim();
    state.categoryFilter = normalizeCategory(urlCategory || rootCategory);
  }

  function syncRootAttributes() {
    if (!dom.pageRoot) {
      return;
    }

    dom.pageRoot.setAttribute("data-search-query", state.searchQuery);
    dom.pageRoot.setAttribute("data-category-filter", state.categoryFilter);
  }

  /* ------------------------------------------------------------------------
     5. Filtering Logic
     ------------------------------------------------------------------------ */
  function getRecipeCategories(recipe) {
    var rawList = [];
    if (Array.isArray(recipe.categories) && recipe.categories.length > 0) {
      rawList = rawList.concat(recipe.categories);
    }
    if (Array.isArray(recipe.tags) && recipe.tags.length > 0) {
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

  function filterRecipes() {
    var query = state.searchQuery.trim().toLowerCase();
    var activeCategory = state.categoryFilter.trim().toLowerCase();

    return state.recipes.filter(function (recipe) {
      var categories = getRecipeCategories(recipe);

      var matchesCategory =
        activeCategory === "all" ||
        categories.some(function (cat) {
          return cat.toLowerCase() === activeCategory;
        });

      if (!matchesCategory) {
        return false;
      }

      if (!query) {
        return true;
      }

      var searchableParts = [
        recipe.title || "",
        recipe.description || "",
        categories.join(" "),
        Array.isArray(recipe.ingredients) ? recipe.ingredients.join(" ") : ""
      ];

      return searchableParts.join(" ").toLowerCase().indexOf(query) !== -1;
    });
  }

  /* ------------------------------------------------------------------------
     6. Navigation Actions
     ------------------------------------------------------------------------ */
  function navigateToCreateRecipe(event) {
    if (state.auth.status === "guest") {
      if (event) {
        event.preventDefault();
      }
      return;
    }

    var customEvent = new CustomEvent("forkAndShare:navigate", {
      cancelable: true,
      detail: {
        target: "create-recipe",
        url: ROUTES.createRecipe
      }
    });

    var shouldProceed = document.dispatchEvent(customEvent);
    if (!shouldProceed && event) {
      event.preventDefault();
    }
  }

  function handleEditRecipe(recipe, event) {
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }

    if (state.auth.status === "guest") {
      return;
    }

    try {
      window.localStorage.setItem(STORAGE_KEYS.EDIT_RECIPE_DRAFT, JSON.stringify(recipe));
      window.sessionStorage.setItem(STORAGE_KEYS.EDIT_RECIPE_DRAFT, JSON.stringify(recipe));
    } catch (error) {
      // Ignore storage restrictions; URL query param still identifies the recipe
    }

    var editUrl = ROUTES.editRecipe + "?id=" + encodeURIComponent(recipe.id);

    var customEvent = new CustomEvent("forkAndShare:editRecipe", {
      cancelable: true,
      detail: {
        recipe: cloneRecipe(recipe),
        url: editUrl
      }
    });

    var shouldProceed = document.dispatchEvent(customEvent);
    if (shouldProceed) {
      window.location.href = editUrl;
    }
  }

  function handleViewRecipe(recipe, event) {
    if (event) {
      event.preventDefault();
    }

    try {
      var serialized = JSON.stringify(recipe);
      window.localStorage.setItem(STORAGE_KEYS.SELECTED_RECIPE, serialized);
      window.sessionStorage.setItem(STORAGE_KEYS.SELECTED_RECIPE, serialized);
    } catch (error) {
      // Ignore storage restrictions; URL query param still identifies the recipe
    }

    var detailsUrl = ROUTES.recipeDetails + "?id=" + encodeURIComponent(recipe.id);

    var customEvent = new CustomEvent("forkAndShare:viewRecipe", {
      cancelable: true,
      detail: {
        recipe: cloneRecipe(recipe),
        url: detailsUrl
      }
    });

    var shouldProceed = document.dispatchEvent(customEvent);
    if (shouldProceed) {
      window.location.href = detailsUrl;
    }
  }

  /* ------------------------------------------------------------------------
     7. DOM Rendering
     ------------------------------------------------------------------------ */
  function createEditIconSvg() {
    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("width", "16");
    svg.setAttribute("height", "16");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "2");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");

    var path1 = document.createElementNS(svgNS, "path");
    path1.setAttribute("d", "M12 20h9");

    var path2 = document.createElementNS(svgNS, "path");
    path2.setAttribute("d", "M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z");

    svg.appendChild(path1);
    svg.appendChild(path2);
    return svg;
  }

  function createEmptyStateElement() {
    var hasActiveFilters = Boolean(state.searchQuery) || state.categoryFilter !== "All";
    var emptyBox = document.createElement("div");
    emptyBox.className = "my-recipes-empty";
    emptyBox.setAttribute("role", "status");

    var iconWrap = document.createElement("span");
    iconWrap.className = "my-recipes-empty__icon";
    iconWrap.setAttribute("aria-hidden", "true");

    var heading = document.createElement("h2");
    heading.className = "my-recipes-empty__title";

    var copy = document.createElement("p");
    copy.className = "my-recipes-empty__copy";

    emptyBox.appendChild(iconWrap);
    emptyBox.appendChild(heading);
    emptyBox.appendChild(copy);

    if (!hasActiveFilters && state.recipes.length === 0) {
      iconWrap.innerHTML =
        '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>';
      heading.textContent = "You don't have any recipes yet.";
      copy.textContent =
        "Click Create New or use the button below to upload and share your first recipe.";

      var createLink = document.createElement("a");
      createLink.href = ROUTES.createRecipe;
      createLink.className = "btn btn-primary";
      createLink.textContent = "Upload Your First Recipe";
      if (state.auth.status === "guest") {
        createLink.disabled = true;
        createLink.setAttribute("aria-disabled", "true");
        createLink.classList.add("is-disabled");
      }
      createLink.addEventListener("click", navigateToCreateRecipe);
      emptyBox.appendChild(createLink);

      return emptyBox;
    }

    iconWrap.innerHTML =
      '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>';
    heading.textContent = "No recipes match your search or filter.";

    if (state.searchQuery && state.categoryFilter !== "All") {
      copy.textContent =
        'No recipes matched "' +
        state.searchQuery +
        '" in the ' +
        state.categoryFilter +
        " category. Reset your filters or create a new recipe.";
    } else if (state.searchQuery) {
      copy.textContent =
        'No recipes matched "' +
        state.searchQuery +
        '". Try a different search term or reset filters.';
    } else {
      copy.textContent =
        "You do not have any recipes tagged under " +
        state.categoryFilter +
        " yet. Switch categories or reset filters.";
    }

    var clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "btn btn-outline";
    clearBtn.textContent = "Reset Filters";
    clearBtn.addEventListener("click", function () {
      resetFilters();
    });
    emptyBox.appendChild(clearBtn);

    return emptyBox;
  }

  function createRecipeCardElement(recipe) {
    var categories = getRecipeCategories(recipe);

    var card = document.createElement("article");
    card.className = "recipe-card recipe-card--item";
    card.dataset.recipeId = recipe.id;

    // Subtle top-right Edit button (pencil icon)
    var editBtn = document.createElement("button");
    editBtn.type = "button";
    editBtn.className = "recipe-card__edit-btn";
    editBtn.setAttribute("aria-label", "Edit " + recipe.title);
    editBtn.setAttribute("title", "Edit " + recipe.title);
    if (state.auth.status === "guest") {
      editBtn.disabled = true;
      editBtn.setAttribute("aria-disabled", "true");
    }
    editBtn.appendChild(createEditIconSvg());
    editBtn.addEventListener("click", function (event) {
      handleEditRecipe(recipe, event);
    });

    // Top image thumbnail area
    var media = document.createElement("div");
    media.className = "recipe-card__media";

    var img = document.createElement("img");
    img.className = "recipe-card__img";
    img.src = recipe.image || FALLBACK_IMAGE;
    img.alt = recipe.imageAlt || recipe.title;
    img.loading = "lazy";
    img.onerror = function () {
      this.onerror = null;
      this.src = FALLBACK_IMAGE;
    };
    media.appendChild(img);

    // Card footer/body displaying title below image
    var body = document.createElement("div");
    body.className = "recipe-card__body";

    var title = document.createElement("h2");
    title.className = "recipe-card__title";

    var detailTrigger = document.createElement("button");
    detailTrigger.type = "button";
    detailTrigger.className = "recipe-card__detail-trigger";
    detailTrigger.textContent = recipe.title;
    detailTrigger.setAttribute("aria-label", "View recipe details for " + recipe.title);
    detailTrigger.addEventListener("click", function (event) {
      handleViewRecipe(recipe, event);
    });
    title.appendChild(detailTrigger);

    var meta = document.createElement("div");
    meta.className = "recipe-card__meta";

    var primaryCategory = document.createElement("span");
    primaryCategory.className = "recipe-card__category";
    primaryCategory.textContent = categories[0] || "Recipe";
    meta.appendChild(primaryCategory);

    if (recipe.prepTime || recipe.cookTime) {
      var timeText = document.createElement("span");
      timeText.className = "recipe-card__time";
      timeText.textContent = recipe.cookTime && recipe.cookTime !== "0 mins"
        ? recipe.cookTime
        : recipe.prepTime;
      meta.appendChild(timeText);
    }

    body.appendChild(title);
    body.appendChild(meta);

    card.appendChild(editBtn);
    card.appendChild(media);
    card.appendChild(body);

    return card;
  }

  function renderCategoryChips() {
    if (!dom.categoriesBar) {
      return;
    }

    dom.categoriesBar.innerHTML = "";
    CATEGORIES.forEach(function (category) {
      var isActive = state.categoryFilter.toLowerCase() === category.toLowerCase();
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "category-chip" + (isActive ? " is-active" : "");
      btn.textContent = category;
      btn.setAttribute("aria-pressed", String(isActive));
      btn.addEventListener("click", function () {
        setCategoryFilter(category);
      });
      dom.categoriesBar.appendChild(btn);
    });
  }

  function renderGrid() {
    if (!dom.grid || !dom.createCard) {
      return;
    }

    syncRootAttributes();

    var filtered = filterRecipes();

    // Remove everything except the pinned "Create New" first card
    Array.prototype.slice.call(dom.grid.children).forEach(function (child) {
      if (child !== dom.createCard) {
        dom.grid.removeChild(child);
      }
    });

    if (filtered.length === 0) {
      dom.grid.appendChild(createEmptyStateElement());
    } else {
      filtered.forEach(function (recipe) {
        dom.grid.appendChild(createRecipeCardElement(recipe));
      });
    }

    if (dom.countLabel) {
      var total = state.recipes.length;
      dom.countLabel.textContent =
        filtered.length === total
          ? total + (total === 1 ? " recipe" : " recipes")
          : filtered.length + " of " + total + " shown";
    }
  }

  /* ------------------------------------------------------------------------
     8. Public Filter & Data API (for Shared Header Integration)
     ------------------------------------------------------------------------ */
  function setSearchQuery(query) {
    state.searchQuery = typeof query === "string" ? query : "";
    if (dom.searchInput && dom.searchInput.value !== state.searchQuery) {
      dom.searchInput.value = state.searchQuery;
    }
    renderGrid();
  }

  function setCategoryFilter(category) {
    state.categoryFilter = normalizeCategory(category);
    renderCategoryChips();
    renderGrid();
  }

  function setFilters(options) {
    if (!options || typeof options !== "object") {
      return;
    }
    if (Object.prototype.hasOwnProperty.call(options, "searchQuery")) {
      state.searchQuery = typeof options.searchQuery === "string" ? options.searchQuery : "";
    } else if (Object.prototype.hasOwnProperty.call(options, "query")) {
      state.searchQuery = typeof options.query === "string" ? options.query : "";
    }

    if (Object.prototype.hasOwnProperty.call(options, "category")) {
      state.categoryFilter = normalizeCategory(options.category);
    }

    if (dom.searchInput && dom.searchInput.value !== state.searchQuery) {
      dom.searchInput.value = state.searchQuery;
    }
    renderCategoryChips();
    renderGrid();
  }

  function resetFilters() {
    setFilters({ searchQuery: "", category: "All" });
  }

  /* ------------------------------------------------------------------------
     9. Event Binding & Initialization
     ------------------------------------------------------------------------ */
  function cacheDom() {
    dom.pageRoot = document.getElementById("my-recipes-page");
    dom.authBadge = document.getElementById("my-recipes-auth-badge");
    dom.grid = document.getElementById("my-recipes-grid");
    dom.createCard = document.getElementById("create-new-recipe-card");
    dom.searchInput = document.getElementById("my-recipes-search");
    dom.categoriesBar = document.getElementById("my-recipes-categories");
    dom.countLabel = document.getElementById("my-recipes-count");
  }

  function bindEvents() {
    if (dom.createCard) {
      dom.createCard.setAttribute("href", ROUTES.createRecipe);
      dom.createCard.addEventListener("click", navigateToCreateRecipe);
    }

    if (dom.searchInput) {
      dom.searchInput.addEventListener("input", function (event) {
        setSearchQuery(event.target.value);
      });
    }

    // Listen for shared header search/filter events
    document.addEventListener("forkAndShare:filterChange", function (event) {
      if (event && event.detail) {
        setFilters(event.detail);
      }
    });

    document.addEventListener("forkAndShare:search", function (event) {
      if (event && event.detail) {
        setSearchQuery(event.detail.query || event.detail.searchQuery || "");
      }
    });

    document.addEventListener("forkAndShare:categoryChange", function (event) {
      if (event && event.detail) {
        setCategoryFilter(event.detail.category || "All");
      }
    });
  }

  async function init() {
    cacheDom();
    readInitialFiltersFromContext();

    if (dom.searchInput) {
      dom.searchInput.value = state.searchQuery;
    }

    bindEvents();
    renderCategoryChips();

    state.auth = await detectAuthMode();
    renderAuthStatus();
    state.recipes = loadRecipes();
    renderGrid();

    window.ForkAndShareMyRecipes = {
      CATEGORIES: CATEGORIES.slice(),
      ROUTES: Object.assign({}, ROUTES),
      setSearchQuery: setSearchQuery,
      setCategoryFilter: setCategoryFilter,
      setFilters: setFilters,
      resetFilters: resetFilters,
      getFilters: function () {
        return {
          searchQuery: state.searchQuery,
          category: state.categoryFilter
        };
      },
      getRecipes: function () {
        return state.recipes.map(cloneRecipe);
      },
      setRecipes: function (nextRecipes) {
        if (Array.isArray(nextRecipes)) {
          state.recipes = nextRecipes.map(cloneRecipe);
          saveRecipes(state.recipes);
          renderGrid();
        }
      }
    };
  }

  document.addEventListener("DOMContentLoaded", function () {
    init();
  });
})();
