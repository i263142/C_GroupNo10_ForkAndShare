/**
 * FORK & SHARE — User Account & Personalization Script
 * Handles authentication (login.html), profile management (profile.html),
 * and saved recipes (saved-recipes.html) via shared localStorage keys.
 * Author: Ibrar Ul Haq (26I-3142)
 */

(function () {
  "use strict";

  var STORAGE_KEYS = {
    USERS: "forkAndShare_users",
    CURRENT_USER: "forkAndShare_currentUser",
    SAVED_RECIPES: "forkAndShare_savedRecipes",
    SAVED_IDS: "forkAndShare_savedRecipeIds",
    SUBMITTED_RECIPES: "forkAndShare_submittedRecipes"
  };

  var DIETARY_OPTIONS = [
    "Halal",
    "Vegetarian",
    "Vegan",
    "Gluten-Free",
    "Dairy-Free",
    "High-Protein",
    "Low-Carb",
    "Nut-Free"
  ];

  var AVATARS = [
    {
      id: "chef-green",
      label: "Forest Chef",
      svg:
        '<svg viewBox="0 0 80 80" aria-hidden="true">' +
        '<rect width="80" height="80" fill="#F5EBDD"/>' +
        '<circle cx="40" cy="30" r="14" fill="#354C37"/>' +
        '<path d="M16 74c2-15 11-24 24-24s22 9 24 24" fill="#87966D"/>' +
        '<path d="M26 21c0-7 6-12 14-12s14 5 14 12H26z" fill="#DDAA79"/>' +
        "</svg>"
    },
    {
      id: "herb-apron",
      label: "Sage Baker",
      svg:
        '<svg viewBox="0 0 80 80" aria-hidden="true">' +
        '<rect width="80" height="80" fill="#EDF5EE"/>' +
        '<circle cx="40" cy="31" r="13" fill="#493A30"/>' +
        '<path d="M18 74c2-14 10-22 22-22s20 8 22 22" fill="#354C37"/>' +
        '<rect x="31" y="54" width="18" height="14" rx="3" fill="#DDAA79"/>' +
        "</svg>"
    },
    {
      id: "warm-spice",
      label: "Warm Spice",
      svg:
        '<svg viewBox="0 0 80 80" aria-hidden="true">' +
        '<rect width="80" height="80" fill="#FDF5E8"/>' +
        '<circle cx="40" cy="30" r="13" fill="#87966D"/>' +
        '<path d="M16 74c3-14 11-22 24-22s21 8 24 22" fill="#493A30"/>' +
        '<circle cx="40" cy="30" r="6" fill="#F5EBDD"/>' +
        "</svg>"
    },
    {
      id: "olive-whisk",
      label: "Olive Whisk",
      svg:
        '<svg viewBox="0 0 80 80" aria-hidden="true">' +
        '<rect width="80" height="80" fill="#F5EBDD"/>' +
        '<circle cx="40" cy="31" r="14" fill="#DDAA79"/>' +
        '<path d="M17 74c2-14 11-22 23-22s21 8 23 22" fill="#354C37"/>' +
        '<path d="M27 21c3-7 8-10 13-10s10 3 13 10H27z" fill="#354C37"/>' +
        "</svg>"
    },
    {
      id: "harvest-leaf",
      label: "Harvest Leaf",
      svg:
        '<svg viewBox="0 0 80 80" aria-hidden="true">' +
        '<rect width="80" height="80" fill="#354C37"/>' +
        '<circle cx="40" cy="31" r="13" fill="#F5EBDD"/>' +
        '<path d="M18 74c2-14 10-22 22-22s20 8 22 22" fill="#87966D"/>' +
        '<circle cx="40" cy="31" r="6" fill="#DDAA79"/>' +
        "</svg>"
    }
  ];

  var DEFAULT_DEMO_USER = {
    id: "usr_ibrar_263142",
    fullName: "Ibrar ul haq",
    email: "ibrar47@example.com",
    password: "ForkShare1",
    avatar: "chef-green",
    bio: "Home cook sharing family Biryani recipes, crisp homemade pizza, and weeknight pasta bowls.",
    location: "Islamabad, Pakistan",
    skillLevel: "Home Chef",
    memberSince: "22 Nov, 2026",
    dietaryPreferences: [],
    newsletterOptIn: true,
    publicProfile: true,
    submittedCount: 0
  };

  var RECIPE_IMAGE_MAP = {
    biryani: {
      src: "../images/recipe-chicken-biryani.jpg",
      alt: "Overhead photograph of spiced Chicken Biryani with saffron basmati rice, caramelized onions, and fresh mint"
    },
    pizza: {
      src: "../images/recipe-pizza.jpg",
      alt: "Wood-fired Margherita Pizza with blistered sourdough crust, crushed tomato sauce, mozzarella, and fresh basil"
    },
    pasta: {
      src: "../images/recipe-pasta.jpg",
      alt: "Ceramic bowl of garlic-herb penne pasta with blistered cherry tomatoes, basil, and shaved parmesan"
    },
    chickpea: {
      src: "../images/recipe-chickpea-bowl.jpg",
      alt: "Spiced chickpea and baby spinach curry bowl with fresh coriander, lemon wedges, and warm flatbread"
    }
  };

  var SAMPLE_SAVED_RECIPES = [
    {
      id: "rec_chicken_biryani",
      title: "Chicken Biryani",
      category: "South Asian",
      prepTime: "45 mins",
      servings: 4,
      difficulty: "Medium",
      author: "Ibrar ul haq",
      dietary: ["Halal", "Gluten-Free", "High-Protein"],
      image: RECIPE_IMAGE_MAP.biryani.src,
      imageAlt: RECIPE_IMAGE_MAP.biryani.alt,
      description:
        "Fragrant basmati rice layered with spiced yogurt-marinated chicken, caramelized onions, and fresh mint.",
      ingredients: [
        "500g bone-in chicken pieces",
        "2 cups aged basmati rice, soaked 30 minutes",
        "2 large onions, thinly sliced and fried golden",
        "1/2 cup plain yogurt, 1 tbsp ginger-garlic paste",
        "1 tsp garam masala, 1/2 tsp turmeric, saffron pinch",
        "Fresh coriander and mint leaves"
      ],
      steps: [
        "Marinate chicken with yogurt, ginger-garlic paste, turmeric, chili, and half the fried onions for 30 minutes.",
        "Parboil soaked basmati rice with whole spices until 70% cooked and drain.",
        "Cook marinated chicken in a heavy pot for 12 minutes, then layer parboiled rice, herbs, and saffron milk on top.",
        "Seal and steam on low heat (dum) for 15 minutes before gently fluffing."
      ],
      savedAt: "2026-11-22T10:00:00.000Z"
    },
    {
      id: "rec_margherita_pizza",
      title: "Pizza",
      category: "Italian",
      prepTime: "30 mins",
      servings: 2,
      difficulty: "Easy",
      author: "Chef Amina",
      dietary: ["Vegetarian", "Halal"],
      image: RECIPE_IMAGE_MAP.pizza.src,
      imageAlt: RECIPE_IMAGE_MAP.pizza.alt,
      description:
        "Crisp stone-baked sourdough crust topped with crushed San Marzano tomatoes, mozzarella, and sweet basil.",
      ingredients: [
        "250g homemade or fresh pizza dough ball",
        "1/2 cup crushed plum tomatoes with pinch of sea salt",
        "120g fresh mozzarella, sliced",
        "Fresh basil leaves & 1 tbsp extra-virgin olive oil"
      ],
      steps: [
        "Preheat oven and baking stone to 245 C (475 F) for at least 20 minutes.",
        "Stretch dough onto floured parchment into a 12-inch round.",
        "Spread tomato sauce thinly, scatter mozzarella, and bake 9-11 minutes until blistered.",
        "Finish with fresh basil leaves and a drizzle of olive oil."
      ],
      savedAt: "2026-11-23T14:20:00.000Z"
    },
    {
      id: "rec_herb_pasta",
      title: "Pasta",
      category: "Italian",
      prepTime: "20 mins",
      servings: 3,
      difficulty: "Easy",
      author: "Tariq Mahmood",
      dietary: ["Vegetarian", "Halal"],
      image: RECIPE_IMAGE_MAP.pasta.src,
      imageAlt: RECIPE_IMAGE_MAP.pasta.alt,
      description:
        "Silky garlic-herb penne tossed with roasted cherry tomatoes, toasted pine nuts, and aged parmesan.",
      ingredients: [
        "300g penne or rigatoni pasta",
        "3 cloves garlic, thinly sliced",
        "1 cup cherry tomatoes, halved",
        "2 tbsp olive oil, fresh parsley & basil",
        "1/3 cup grated parmesan & pasta cooking water"
      ],
      steps: [
        "Boil pasta in salted water until al dente, reserving 1/2 cup pasta water.",
        "Saute garlic gently in olive oil, add cherry tomatoes until blistered.",
        "Toss drained pasta with tomatoes, herbs, parmesan, and splashes of pasta water until glossy."
      ],
      savedAt: "2026-11-24T18:10:00.000Z"
    },
    {
      id: "rec_chickpea_curry",
      title: "Spiced Chickpea & Spinach Bowl",
      category: "Quick & Easy",
      prepTime: "25 mins",
      servings: 4,
      difficulty: "Easy",
      author: "Sara Khan",
      dietary: ["Vegan", "Vegetarian", "Gluten-Free", "Halal"],
      image: RECIPE_IMAGE_MAP.chickpea.src,
      imageAlt: RECIPE_IMAGE_MAP.chickpea.alt,
      description:
        "Warm weeknight chana masala simmered with baby spinach, roasted cumin, ginger, and bright lemon.",
      ingredients: [
        "2 cans chickpeas, rinsed and drained",
        "2 cups baby spinach leaves",
        "1 onion, 2 tomatoes diced, 1 tbsp cumin & coriander",
        "Fresh lemon juice and toasted flatbread to serve"
      ],
      steps: [
        "Cook diced onions and spices in oil until fragrant, then stir in tomatoes.",
        "Add chickpeas and 1/2 cup water; simmer 10 minutes until thickened.",
        "Fold in baby spinach until wilted and finish with fresh lemon juice."
      ],
      savedAt: "2026-11-25T12:00:00.000Z"
    }
  ];

  var SITE_RECIPE_CATALOG = [
    {
      id: "creamy-lemon-asparagus-pasta",
      title: "Creamy Lemon Asparagus Pasta",
      category: "Quick & Easy",
      prepTime: "20 mins",
      servings: 2,
      difficulty: "Easy",
      author: "Chef Elena Rossi",
      dietary: ["Vegetarian"],
      image: "../images/home/lemon-asparagus-pasta.jpg",
      imageAlt: "Creamy Lemon Asparagus Pasta",
      description: "Bright lemon zest, crisp-tender spring asparagus, and silky parmesan sauce tossed with linguine.",
      ingredients: [
        "200 g linguine pasta",
        "1 bunch fresh asparagus, trimmed and cut into bite-sized pieces",
        "1 large lemon (zest and juice)",
        "2 cloves garlic, finely minced",
        "50 g grated parmesan cheese",
        "2 tbsp olive oil & 1/3 cup reserved pasta water"
      ],
      steps: [
        "Boil linguine in salted water until al dente, adding asparagus during the last 3 minutes.",
        "Warm olive oil in a skillet and gently saute garlic for 1 minute until fragrant.",
        "Toss drained pasta and asparagus with garlic, lemon zest, lemon juice, parmesan, and pasta water.",
        "Season with cracked black pepper and serve immediately."
      ]
    },
    {
      id: "spiced-chickpea-spinach-stew",
      title: "Spiced Chickpea & Spinach Stew",
      category: "Quick & Easy",
      prepTime: "25 mins",
      servings: 4,
      difficulty: "Easy",
      author: "Tariq Mansoor",
      dietary: ["Vegan", "Vegetarian"],
      image: "../images/home/chickpea-spinach-stew.jpg",
      imageAlt: "Spiced Chickpea & Spinach Stew",
      description: "Warm cumin, smoked paprika, ripe tomatoes, and wilted greens simmered into a cozy weeknight bowl.",
      ingredients: [
        "2 cans (400 g each) chickpeas, drained and rinsed",
        "1 can crushed tomatoes",
        "3 cups fresh baby spinach",
        "1 tsp ground cumin & 1 tsp smoked paprika",
        "1 yellow onion, diced, and 3 cloves garlic",
        "2 tbsp olive oil & 1 cup vegetable broth"
      ],
      steps: [
        "Saute onion and garlic in olive oil for 5 minutes until softened.",
        "Stir in cumin and smoked paprika for 30 seconds, then add tomatoes, chickpeas, and broth.",
        "Simmer gently for 12 minutes until rich and thickened.",
        "Fold in spinach until wilted, adjust salt, and serve with warm flatbread."
      ]
    },
    {
      id: "rosemary-sea-salt-focaccia",
      title: "Rosemary & Sea Salt Focaccia",
      category: "Comfort Classics",
      prepTime: "35 mins",
      servings: 8,
      difficulty: "Medium",
      author: "Nadia Kowalski",
      dietary: ["Vegetarian"],
      image: "../images/home/rosemary-focaccia.jpg",
      imageAlt: "Rosemary & Sea Salt Focaccia",
      description: "Airy, olive-oil-rich focaccia topped with flaky sea salt and fresh garden rosemary sprigs.",
      ingredients: [
        "500 g bread flour",
        "400 ml lukewarm water",
        "7 g instant yeast & 10 g fine sea salt",
        "4 tbsp extra-virgin olive oil",
        "2 sprigs fresh rosemary",
        "1 tsp flaky sea salt for topping"
      ],
      steps: [
        "Whisk flour, yeast, salt, water, and 2 tbsp olive oil into a shaggy dough; rest until doubled.",
        "Transfer to an oiled baking pan, stretch gently to corners, and proof 30 minutes.",
        "Dimple the surface with oiled fingertips and scatter rosemary leaves and flaky salt.",
        "Bake at 220 C (425 F) for 22-25 minutes until deeply golden and crisp."
      ]
    },
    {
      id: "roasted-carrot-ginger-soup",
      title: "Roasted Carrot & Ginger Soup",
      category: "Soups & Salads",
      prepTime: "35 mins",
      servings: 4,
      difficulty: "Easy",
      author: "Clara Bennett",
      dietary: ["Vegan", "Vegetarian"],
      image: "../images/home/carrot-ginger-soup.jpg",
      imageAlt: "Roasted Carrot & Ginger Soup",
      description: "Caramelized sweet carrots blended with fresh ginger root, coconut milk, and toasted pumpkin seeds.",
      ingredients: [
        "700 g carrots, peeled and sliced",
        "1 tbsp fresh ginger, grated",
        "1 medium onion, quartered",
        "750 ml vegetable stock",
        "150 ml coconut milk",
        "2 tbsp toasted pumpkin seeds"
      ],
      steps: [
        "Roast carrots and onion tossed in olive oil at 200 C for 25 minutes until caramelized.",
        "Transfer to a pot with ginger and stock, then simmer for 8 minutes.",
        "Blend until velvety smooth and swirl in coconut milk.",
        "Ladle into warm bowls and top with toasted pumpkin seeds."
      ]
    },
    {
      id: "garlic-herb-roast-chicken",
      title: "Garlic Herb & Preserved Lemon Roast Chicken",
      category: "Comfort Classics",
      prepTime: "45 mins",
      servings: 4,
      difficulty: "Medium",
      author: "Chef Maya Lin",
      dietary: ["Gluten-Free", "High-Protein"],
      image: "../images/home/herb-roast-chicken-card.jpg",
      imageAlt: "Garlic Herb & Preserved Lemon Roast Chicken",
      description: "Crisp golden skin, tender rosemary-infused meat, and a bright pan jus ready for Sunday supper.",
      ingredients: [
        "4 bone-in chicken thighs and drumsticks",
        "1 preserved lemon, finely chopped",
        "4 cloves garlic, smashed",
        "3 tbsp softened butter & 1 tbsp olive oil",
        "Fresh thyme and rosemary sprigs",
        "1/2 cup chicken stock for pan jus"
      ],
      steps: [
        "Pat chicken dry and rub thoroughly with garlic, herbs, preserved lemon, butter, and salt.",
        "Sear skin-side down in an oven-safe skillet until golden.",
        "Transfer skillet to a 200 C oven and roast for 30 minutes until cooked through.",
        "Rest chicken while simmering pan drippings with stock to make a bright jus."
      ]
    },
    {
      id: "spiced-peach-oat-crisp",
      title: "Warm Spiced Peach & Oat Crisp",
      category: "Baked Goods",
      prepTime: "40 mins",
      servings: 6,
      difficulty: "Easy",
      author: "Hannah Brooks",
      dietary: ["Vegetarian"],
      image: "../images/home/peach-oat-crisp.jpg",
      imageAlt: "Warm Spiced Peach & Oat Crisp",
      description: "Juicy cinnamon-kissed peaches baked beneath a golden brown-butter oat and pecan crumble.",
      ingredients: [
        "6 ripe peaches, sliced",
        "1 cup rolled oats & 1/2 cup all-purpose flour",
        "1/3 cup brown sugar & 1 tsp cinnamon",
        "75 g melted butter",
        "1/3 cup chopped pecans",
        "1 tsp lemon juice & pinch of salt"
      ],
      steps: [
        "Toss sliced peaches with lemon juice, 1 tbsp brown sugar, and half the cinnamon in a baking dish.",
        "Stir oats, flour, remaining sugar, cinnamon, pecans, and melted butter into coarse crumbs.",
        "Scatter crumble evenly over the peaches.",
        "Bake at 190 C (375 F) for 35 minutes until bubbling and golden."
      ]
    },
    {
      id: "buttermilk-berry-oat-pancakes",
      title: "Buttermilk Berry & Oat Pancakes",
      category: "Breakfast & Brunch",
      prepTime: "20 mins",
      servings: 4,
      difficulty: "Easy",
      author: "Samir Patel",
      dietary: ["Vegetarian"],
      image: "../images/explore/berry-oat-pancakes.jpg",
      imageAlt: "Buttermilk Berry & Oat Pancakes",
      description: "Fluffy whole-grain oat and buttermilk pancakes studded with blueberries and warm maple drizzle.",
      ingredients: [
        "1 cup rolled oats, finely pulsed",
        "1 cup all-purpose flour & 1 tsp baking powder",
        "1 1/4 cups buttermilk",
        "2 large eggs & 2 tbsp melted butter",
        "1 cup fresh blueberries",
        "Maple syrup for serving"
      ],
      steps: [
        "Whisk pulsed oats, flour, baking powder, and a pinch of salt in a bowl.",
        "Beat buttermilk, eggs, and melted butter together, then fold gently into dry ingredients.",
        "Pour batter onto a lightly greased skillet and dot with blueberries.",
        "Cook 2 minutes per side until puffed and golden; serve warm."
      ]
    },
    {
      id: "herb-baked-eggs-skillet",
      title: "Herb & Tomato Baked Eggs Skillet",
      category: "Breakfast & Brunch",
      prepTime: "18 mins",
      servings: 2,
      difficulty: "Easy",
      author: "Lucia Fernandez",
      dietary: ["Vegetarian"],
      image: "../images/explore/herb-baked-eggs.jpg",
      imageAlt: "Herb & Tomato Baked Eggs Skillet",
      description: "Rich spiced tomato sauce simmered in one pan with gently set eggs, parsley, and crusty toast.",
      ingredients: [
        "4 large eggs",
        "1 can diced tomatoes",
        "1 red bell pepper, thinly sliced",
        "2 cloves garlic & 1/2 tsp smoked paprika",
        "2 tbsp chopped fresh parsley",
        "2 tbsp olive oil"
      ],
      steps: [
        "Cook bell pepper and garlic in olive oil until tender.",
        "Stir in paprika and diced tomatoes; simmer 6 minutes until thickened.",
        "Make four small wells and crack an egg into each; cover and cook 4-5 minutes.",
        "Scatter with parsley and serve straight from the skillet."
      ]
    },
    {
      id: "rustic-sourdough-ricotta-loaf",
      title: "Crusty Sourdough & Whipped Ricotta Loaf",
      category: "Breakfast & Brunch",
      prepTime: "45 mins",
      servings: 8,
      difficulty: "Medium",
      author: "Jonas Meyer",
      dietary: ["Vegetarian"],
      image: "../images/explore/sourdough-ricotta.jpg",
      imageAlt: "Crusty Sourdough & Whipped Ricotta Loaf",
      description: "Tangy blistered sourdough boule paired with lemon-herb whipped ricotta and flaky sea salt.",
      ingredients: [
        "1 rustic sourdough country loaf",
        "1 cup whole-milk ricotta",
        "1 tbsp extra-virgin olive oil",
        "1 tsp lemon zest",
        "Fresh thyme leaves",
        "Flaky sea salt & cracked pepper"
      ],
      steps: [
        "Warm or bake the sourdough loaf until crisp on the outside and tender within.",
        "Whip ricotta with olive oil, lemon zest, and salt until smooth and airy.",
        "Slice thick pieces of toasted sourdough.",
        "Spread generously with whipped ricotta and garnish with thyme and pepper."
      ]
    },
    {
      id: "crispy-sage-butter-gnocchi",
      title: "Crispy Sage & Brown Butter Gnocchi",
      category: "Quick & Easy",
      prepTime: "15 mins",
      servings: 2,
      difficulty: "Easy",
      author: "Marco Bellini",
      dietary: ["Vegetarian"],
      image: "../images/explore/sage-butter-gnocchi.jpg",
      imageAlt: "Crispy Sage & Brown Butter Gnocchi",
      description: "Pan-seared pillowy potato gnocchi toasted in nutty brown butter with crispy sage and parmesan.",
      ingredients: [
        "400 g shelf-stable or fresh potato gnocchi",
        "4 tbsp unsalted butter",
        "10 fresh sage leaves",
        "1 clove garlic, lightly crushed",
        "1/3 cup grated parmesan",
        "1 tsp fresh lemon juice"
      ],
      steps: [
        "Pan-sear gnocchi in 1 tbsp butter over medium-high heat until golden on one side.",
        "Add remaining butter, garlic, and sage leaves; swirl until butter turns nutty brown.",
        "Remove from heat and stir in lemon juice and parmesan.",
        "Serve immediately with extra cracked pepper."
      ]
    },
    {
      id: "lemon-herb-quinoa-chickpea-salad",
      title: "Lemon Herb Quinoa & Chickpea Salad",
      category: "Soups & Salads",
      prepTime: "15 mins",
      servings: 3,
      difficulty: "Easy",
      author: "Amira Haddad",
      dietary: ["Vegan", "Vegetarian"],
      image: "../images/explore/quinoa-chickpea-salad.jpg",
      imageAlt: "Lemon Herb Quinoa & Chickpea Salad",
      description: "Refreshing meal-prep bowl of fluffy quinoa, chickpeas, cucumber, and bright lemon-oregano dressing.",
      ingredients: [
        "2 cups cooked quinoa, cooled",
        "1 can chickpeas, drained and rinsed",
        "1 crisp cucumber, diced",
        "1/2 cup cherry tomatoes, halved",
        "3 tbsp olive oil & juice of 1 lemon",
        "1/4 cup fresh parsley & mint, chopped"
      ],
      steps: [
        "Combine cooled quinoa, chickpeas, cucumber, tomatoes, and herbs in a large bowl.",
        "Whisk olive oil, lemon juice, dried oregano, salt, and pepper.",
        "Toss dressing evenly through the salad.",
        "Serve chilled or pack for easy weekday lunches."
      ]
    },
    {
      id: "brown-butter-cardamom-pear-tart",
      title: "Brown Butter Cardamom Pear Tart",
      category: "Baked Goods",
      prepTime: "45 mins",
      servings: 8,
      difficulty: "Medium",
      author: "Claire Dubois",
      dietary: ["Vegetarian"],
      image: "../images/explore/pear-cardamom-tart.jpg",
      imageAlt: "Brown Butter Cardamom Pear Tart",
      description: "Tender almond-frangipane tart layered with poached pears, fragrant cardamom, and crisp pastry crust.",
      ingredients: [
        "1 chilled shortcrust tart shell",
        "2 ripe Bartlett pears, thinly sliced",
        "100 g browned butter, cooled",
        "100 g almond flour & 80 g sugar",
        "2 eggs & 1/2 tsp ground cardamom",
        "1 tbsp sliced almonds for topping"
      ],
      steps: [
        "Whisk brown butter, sugar, eggs, almond flour, and cardamom into a smooth filling.",
        "Spread filling into the tart shell and fan sliced pears on top.",
        "Scatter sliced almonds over the edges.",
        "Bake at 180 C (350 F) for 35-40 minutes until golden and set."
      ]
    }
  ];

  /* ------------------------------------------------------------------------
     Storage Helpers
     ------------------------------------------------------------------------ */
  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (raw === null) {
        return fallback;
      }
      return JSON.parse(raw);
    } catch (err) {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      return false;
    }
  }

  function getUsers() {
    var users = readJSON(STORAGE_KEYS.USERS, null);
    if (!Array.isArray(users) || users.length === 0) {
      users = [Object.assign({}, DEFAULT_DEMO_USER)];
      writeJSON(STORAGE_KEYS.USERS, users);
    }
    return users;
  }

  function saveUsers(users) {
    writeJSON(STORAGE_KEYS.USERS, users);
  }

  function getCurrentUser() {
    return readJSON(STORAGE_KEYS.CURRENT_USER, null);
  }

  function setCurrentUser(user) {
    if (!user) {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
      localStorage.removeItem(STORAGE_KEYS.SAVED_IDS);
      localStorage.removeItem(STORAGE_KEYS.SAVED_RECIPES);
      return;
    }
    writeJSON(STORAGE_KEYS.CURRENT_USER, user);
    var users = getUsers();
    var idx = users.findIndex(function (u) {
      return u.id === user.id || u.email.toLowerCase() === user.email.toLowerCase();
    });
    if (idx >= 0) {
      users[idx] = user;
    } else {
      users.push(user);
    }
    saveUsers(users);
  }

  function normalizeRecipeImagePath(path) {
    if (!path) return "";
    if (/^\.?\/?images\//i.test(path)) {
      return "../" + path.replace(/^\.?\//, "");
    }
    return path;
  }

  function findMappedRecipeImage(recipe) {
    var exactSample = SAMPLE_SAVED_RECIPES.find(function (sample) {
      return (
        sample.id === recipe.id ||
        sample.title.toLowerCase() === String(recipe.title || "").toLowerCase()
      );
    });
    if (exactSample) {
      return { src: exactSample.image, alt: exactSample.imageAlt };
    }

    var text = (String(recipe.id || "") + " " + String(recipe.title || "")).toLowerCase();
    if (text.indexOf("chickpea") !== -1 || text.indexOf("chana") !== -1) {
      return RECIPE_IMAGE_MAP.chickpea;
    }
    if (text.indexOf("pizza") !== -1 || text.indexOf("margherita") !== -1) {
      return RECIPE_IMAGE_MAP.pizza;
    }
    if (text.indexOf("pasta") !== -1 || text.indexOf("penne") !== -1) {
      return RECIPE_IMAGE_MAP.pasta;
    }
    if (text.indexOf("biryani") !== -1) {
      return RECIPE_IMAGE_MAP.biryani;
    }
    return RECIPE_IMAGE_MAP.biryani;
  }

  function resolveRecipeImage(recipe) {
    var mapped = findMappedRecipeImage(recipe || {});
    var rawPath = (recipe && recipe.image) || mapped.src;
    return {
      src: normalizeRecipeImagePath(rawPath),
      alt:
        (recipe && recipe.imageAlt) ||
        mapped.alt ||
        (recipe && recipe.title ? recipe.title + " dish photograph" : "Fork & Share recipe photograph")
    };
  }

  function formatTitleFromId(recipeId) {
    return String(recipeId || "Saved Recipe")
      .replace(/^rec_/, "")
      .split(/[-_]+/)
      .filter(Boolean)
      .map(function (word) {
        return word.charAt(0).toUpperCase() + word.slice(1);
      })
      .join(" ");
  }

  function findCatalogRecipeById(recipeId) {
    return (
      SAMPLE_SAVED_RECIPES.find(function (r) {
        return r.id === recipeId;
      }) ||
      SITE_RECIPE_CATALOG.find(function (r) {
        return r.id === recipeId;
      }) ||
      null
    );
  }

  function getSavedRecipeIds() {
    var rawIds = localStorage.getItem(STORAGE_KEYS.SAVED_IDS);
    if (rawIds !== null) {
      var parsedIds = readJSON(STORAGE_KEYS.SAVED_IDS, []);
      if (!Array.isArray(parsedIds)) return [];
      return parsedIds.filter(function (id, index) {
        return typeof id === "string" && id && parsedIds.indexOf(id) === index;
      });
    }

    var legacyObjects = readJSON(STORAGE_KEYS.SAVED_RECIPES, []);
    if (!Array.isArray(legacyObjects)) return [];
    var derivedIds = [];
    legacyObjects.forEach(function (item) {
      var id = typeof item === "string" ? item : item && typeof item.id === "string" ? item.id : "";
      if (id && derivedIds.indexOf(id) === -1) {
        derivedIds.push(id);
      }
    });
    return derivedIds;
  }

  function getSavedRecipes() {
    if (!getCurrentUser() && localStorage.getItem(STORAGE_KEYS.SAVED_IDS) === null && localStorage.getItem(STORAGE_KEYS.SAVED_RECIPES) === null) {
      return [];
    }

    var savedIds = getSavedRecipeIds();
    if (savedIds.length === 0) {
      return [];
    }

    var parsedObjects = readJSON(STORAGE_KEYS.SAVED_RECIPES, []);
    var objectMap = {};
    if (Array.isArray(parsedObjects)) {
      parsedObjects.forEach(function (recipe) {
        if (recipe && typeof recipe === "object" && typeof recipe.id === "string" && recipe.id) {
          objectMap[recipe.id] = recipe;
        }
      });
    }

    return savedIds.map(function (id) {
      var base =
        objectMap[id] ||
        findCatalogRecipeById(id) || {
          id: id,
          title: formatTitleFromId(id),
          category: "Saved Recipe",
          prepTime: "30 mins",
          servings: 2,
          difficulty: "Easy",
          author: "Fork & Share",
          dietary: [],
          description: "Saved from Fork & Share recipes.",
          ingredients: [],
          steps: [],
          savedAt: new Date().toISOString()
        };
      var imgInfo = resolveRecipeImage(base);
      return Object.assign({}, base, {
        image: imgInfo.src,
        imageAlt: imgInfo.alt
      });
    });
  }

  function setSavedRecipes(recipes) {
    var seen = {};
    var uniqueRecipes = (Array.isArray(recipes) ? recipes : []).filter(function (r) {
      if (!r || typeof r.id !== "string" || !r.id || seen[r.id]) {
        return false;
      }
      seen[r.id] = true;
      return true;
    });
    writeJSON(STORAGE_KEYS.SAVED_RECIPES, uniqueRecipes);
    writeJSON(
      STORAGE_KEYS.SAVED_IDS,
      uniqueRecipes.map(function (r) {
        return r.id;
      })
    );
  }

  function getSubmittedCount(user) {
    var submitted = readJSON(STORAGE_KEYS.SUBMITTED_RECIPES, null);
    if (Array.isArray(submitted)) {
      return submitted.length;
    }
    return user && typeof user.submittedCount === "number" ? user.submittedCount : 0;
  }

  function getAvatarById(avatarId) {
    return (
      AVATARS.find(function (a) {
        return a.id === avatarId;
      }) || AVATARS[0]
    );
  }

  function formatCurrentDate() {
    var months = [
      "Jan", "Feb", "Mar", "Apr", "May", "Jun",
      "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
    ];
    var now = new Date();
    return now.getDate() + " " + months[now.getMonth()] + ", " + now.getFullYear();
  }

  function escapeHTML(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /* ------------------------------------------------------------------------
     Validation Helpers (Shared by Login, Sign Up & Edit Profile)
     ------------------------------------------------------------------------ */
  function validateFullName(value) {
    var trimmed = value.trim();
    if (!trimmed) {
      return { valid: false, message: "Full name is required." };
    }
    if (trimmed.length < 2) {
      return { valid: false, message: "Full name must be at least 2 characters." };
    }
    if (!/^[a-zA-Z\s'.-]+$/.test(trimmed)) {
      return {
        valid: false,
        message: "Use letters, spaces, hyphens, or apostrophes only."
      };
    }
    return { valid: true, message: "Looks good!" };
  }

  function validateEmail(value) {
    var trimmed = value.trim();
    if (!trimmed) {
      return { valid: false, message: "Email address is required." };
    }
    var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(trimmed)) {
      return { valid: false, message: "Enter a valid email address (e.g., ibrar@gmail.com)." };
    }
    return { valid: true, message: "Valid email format." };
  }

  function evaluatePassword(value) {
    var hasMinLength = value.length >= 8;
    var hasUppercase = /[A-Z]/.test(value);
    var hasNumber = /[0-9]/.test(value);
    var score = (hasMinLength ? 1 : 0) + (hasUppercase ? 1 : 0) + (hasNumber ? 1 : 0);

    var valid = hasMinLength && hasUppercase && hasNumber;
    var level = "weak";
    var label = "Weak";
    if (score === 2) {
      level = "medium";
      label = "Almost there";
    } else if (score === 3) {
      level = "strong";
      label = "Strong password";
    }

    var missing = [];
    if (!hasMinLength) missing.push("8+ characters");
    if (!hasUppercase) missing.push("an uppercase letter");
    if (!hasNumber) missing.push("a number");

    return {
      valid: valid,
      hasMinLength: hasMinLength,
      hasUppercase: hasUppercase,
      hasNumber: hasNumber,
      score: score,
      level: level,
      label: label,
      message: valid
        ? "Strong password meets all requirements."
        : "Password needs " + missing.join(", ") + "."
    };
  }

  function setFieldUI(inputEl, feedbackEl, state, message) {
    if (!inputEl || !feedbackEl) return;
    inputEl.classList.remove("is-invalid", "is-valid");
    feedbackEl.classList.remove("is-error", "is-success", "is-hint");
    inputEl.removeAttribute("aria-invalid");

    if (state === "error") {
      inputEl.classList.add("is-invalid");
      inputEl.setAttribute("aria-invalid", "true");
      feedbackEl.classList.add("is-error");
    } else if (state === "success") {
      inputEl.classList.add("is-valid");
      feedbackEl.classList.add("is-success");
    } else {
      feedbackEl.classList.add("is-hint");
    }
    feedbackEl.textContent = message || "";
  }

  function attachPasswordToggle(btn) {
    if (!btn) return;
    btn.addEventListener("click", function () {
      var targetId = btn.getAttribute("data-toggle-password");
      var input = document.getElementById(targetId);
      if (!input) return;
      var showing = input.type === "text";
      input.type = showing ? "password" : "text";
      btn.textContent = showing ? "Show" : "Hide";
      btn.setAttribute("aria-label", showing ? "Show password" : "Hide password");
    });
  }

  /* ------------------------------------------------------------------------
     Page 1: Sign Up / Login (pages/login.html)
     ------------------------------------------------------------------------ */
  function initLoginPage() {
    var signupTabBtn = document.getElementById("tab-signup");
    var loginTabBtn = document.getElementById("tab-login");
    var signupPanel = document.getElementById("panel-signup");
    var loginPanel = document.getElementById("panel-login");
    var alreadySignedBanner = document.getElementById("already-signed-banner");
    var fillDemoBtn = document.getElementById("fill-demo-login-btn");

    // Sign Up elements
    var signupForm = document.getElementById("signup-form");
    var signupName = document.getElementById("signup-name");
    var signupEmail = document.getElementById("signup-email");
    var signupPassword = document.getElementById("signup-password");
    var signupConfirm = document.getElementById("signup-confirm");
    var signupBanner = document.getElementById("signup-status-banner");

    var nameFeedback = document.getElementById("signup-name-feedback");
    var emailFeedback = document.getElementById("signup-email-feedback");
    var passwordFeedback = document.getElementById("signup-password-feedback");
    var confirmFeedback = document.getElementById("signup-confirm-feedback");

    var strengthBar = document.getElementById("strength-bar-fill");
    var strengthLabel = document.getElementById("strength-label");
    var ruleLength = document.getElementById("rule-length");
    var ruleUpper = document.getElementById("rule-upper");
    var ruleNumber = document.getElementById("rule-number");

    // Login elements
    var loginForm = document.getElementById("login-form");
    var loginEmail = document.getElementById("login-email");
    var loginPassword = document.getElementById("login-password");
    var loginEmailFeedback = document.getElementById("login-email-feedback");
    var loginPasswordFeedback = document.getElementById("login-password-feedback");
    var loginBanner = document.getElementById("login-status-banner");

    // Attach password visibility toggles
    document.querySelectorAll("[data-toggle-password]").forEach(attachPasswordToggle);

    function switchAuthTab(mode) {
      var isSignup = mode === "signup";
      signupTabBtn.classList.toggle("is-active", isSignup);
      loginTabBtn.classList.toggle("is-active", !isSignup);
      signupTabBtn.setAttribute("aria-selected", String(isSignup));
      loginTabBtn.setAttribute("aria-selected", String(!isSignup));
      signupPanel.hidden = !isSignup;
      loginPanel.hidden = isSignup;
    }

    signupTabBtn.addEventListener("click", function () {
      switchAuthTab("signup");
    });

    loginTabBtn.addEventListener("click", function () {
      switchAuthTab("login");
    });

    document.querySelectorAll("[data-switch-auth]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchAuthTab(btn.getAttribute("data-switch-auth"));
      });
    });

    // Check URL query or hash for initial mode
    var params = new URLSearchParams(window.location.search);
    if (params.get("tab") === "login" || window.location.hash === "#login") {
      switchAuthTab("login");
    } else {
      switchAuthTab("signup");
    }

    // Check if already logged in
    var activeUser = getCurrentUser();
    if (activeUser && alreadySignedBanner) {
      alreadySignedBanner.hidden = false;
      var activeNameEl = document.getElementById("already-signed-name");
      if (activeNameEl) {
        activeNameEl.textContent = activeUser.fullName;
      }
    }

    function showBanner(bannerEl, type, message) {
      if (!bannerEl) return;
      bannerEl.className = "status-banner status-banner--" + type;
      bannerEl.textContent = message;
      bannerEl.hidden = false;
    }

    function hideBanner(bannerEl) {
      if (bannerEl) {
        bannerEl.hidden = true;
        bannerEl.textContent = "";
      }
    }

    // Real-time Sign Up Validation
    function checkSignupName(showEmptyError) {
      var val = signupName.value;
      if (!val.trim() && !showEmptyError) {
        setFieldUI(signupName, nameFeedback, "hint", "Enter your full name (e.g., Ibrar ul haq).");
        return false;
      }
      var res = validateFullName(val);
      setFieldUI(signupName, nameFeedback, res.valid ? "success" : "error", res.message);
      return res.valid;
    }

    function checkSignupEmail(showEmptyError) {
      var val = signupEmail.value;
      if (!val.trim() && !showEmptyError) {
        setFieldUI(signupEmail, emailFeedback, "hint", "We will use this for your Fork & Share login.");
        return false;
      }
      var res = validateEmail(val);
      if (!res.valid) {
        setFieldUI(signupEmail, emailFeedback, "error", res.message);
        return false;
      }
      var exists = getUsers().some(function (u) {
        return u.email.toLowerCase() === val.trim().toLowerCase();
      });
      if (exists) {
        setFieldUI(
          signupEmail,
          emailFeedback,
          "error",
          "An account with this email already exists. Try logging in instead."
        );
        return false;
      }
      setFieldUI(signupEmail, emailFeedback, "success", "Email is available.");
      return true;
    }

    function updatePasswordMeter(val) {
      var info = evaluatePassword(val);
      var pct = val.length === 0 ? 0 : Math.round((info.score / 3) * 100);
      strengthBar.style.width = pct + "%";
      strengthBar.setAttribute("data-strength", info.level);
      strengthLabel.textContent =
        val.length === 0 ? "Strength: Enter a password" : "Strength: " + info.label;

      ruleLength.classList.toggle("is-met", info.hasMinLength);
      ruleUpper.classList.toggle("is-met", info.hasUppercase);
      ruleNumber.classList.toggle("is-met", info.hasNumber);
      return info;
    }

    function checkSignupPassword(showEmptyError) {
      var val = signupPassword.value;
      var info = updatePasswordMeter(val);
      if (!val && !showEmptyError) {
        setFieldUI(
          signupPassword,
          passwordFeedback,
          "hint",
          "Minimum 8 characters with an uppercase letter and a number."
        );
        return false;
      }
      if (!val && showEmptyError) {
        setFieldUI(signupPassword, passwordFeedback, "error", "Password is required.");
        return false;
      }
      setFieldUI(signupPassword, passwordFeedback, info.valid ? "success" : "error", info.message);
      return info.valid;
    }

    function checkSignupConfirm(showEmptyError) {
      var val = signupConfirm.value;
      var pwd = signupPassword.value;
      if (!val && !showEmptyError) {
        setFieldUI(signupConfirm, confirmFeedback, "hint", "Re-enter your password to confirm.");
        return false;
      }
      if (!val) {
        setFieldUI(signupConfirm, confirmFeedback, "error", "Please confirm your password.");
        return false;
      }
      if (val !== pwd) {
        setFieldUI(signupConfirm, confirmFeedback, "error", "Passwords do not match.");
        return false;
      }
      setFieldUI(signupConfirm, confirmFeedback, "success", "Passwords match.");
      return true;
    }

    signupName.addEventListener("input", function () {
      hideBanner(signupBanner);
      checkSignupName(false);
    });
    signupEmail.addEventListener("input", function () {
      hideBanner(signupBanner);
      checkSignupEmail(false);
    });
    signupPassword.addEventListener("input", function () {
      hideBanner(signupBanner);
      checkSignupPassword(true);
      if (signupConfirm.value) {
        checkSignupConfirm(true);
      }
    });
    signupConfirm.addEventListener("input", function () {
      hideBanner(signupBanner);
      checkSignupConfirm(true);
    });

    signupForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var okName = checkSignupName(true);
      var okEmail = checkSignupEmail(true);
      var okPassword = checkSignupPassword(true);
      var okConfirm = checkSignupConfirm(true);

      if (!okName || !okEmail || !okPassword || !okConfirm) {
        showBanner(
          signupBanner,
          "error",
          "Please fix the highlighted fields before creating your account."
        );
        return;
      }

      var newUser = {
        id: "usr_" + Date.now(),
        fullName: signupName.value.trim(),
        email: signupEmail.value.trim(),
        password: signupPassword.value,
        avatar: "chef-green",
        bio: "Excited to discover and share homemade recipes on Fork & Share!",
        location: "Kitchen Explorer",
        skillLevel: "Home Cook",
        memberSince: formatCurrentDate(),
        dietaryPreferences: [],
        newsletterOptIn: true,
        publicProfile: true,
        submittedCount: 0
      };

      setCurrentUser(newUser);
      showBanner(
        signupBanner,
        "success",
        "Account created successfully! Redirecting to your profile..."
      );

      setTimeout(function () {
        window.location.href = "profile.html";
      }, 750);
    });

    // Real-time & Submit Login Validation
    function checkLoginEmail(showEmptyError) {
      var val = loginEmail.value;
      if (!val.trim() && !showEmptyError) {
        setFieldUI(loginEmail, loginEmailFeedback, "hint", "");
        return false;
      }
      var res = validateEmail(val);
      setFieldUI(
        loginEmail,
        loginEmailFeedback,
        res.valid ? "success" : "error",
        res.valid ? "" : res.message
      );
      return res.valid;
    }

    function checkLoginPassword(showEmptyError) {
      var val = loginPassword.value;
      if (!val && showEmptyError) {
        setFieldUI(loginPassword, loginPasswordFeedback, "error", "Enter your password.");
        return false;
      }
      if (val) {
        setFieldUI(loginPassword, loginPasswordFeedback, "hint", "");
      }
      return Boolean(val);
    }

    loginEmail.addEventListener("input", function () {
      hideBanner(loginBanner);
      checkLoginEmail(false);
    });

    loginPassword.addEventListener("input", function () {
      hideBanner(loginBanner);
      checkLoginPassword(false);
    });

    if (fillDemoBtn) {
      fillDemoBtn.addEventListener("click", function () {
        getUsers(); // ensure demo user exists
        switchAuthTab("login");
        loginEmail.value = DEFAULT_DEMO_USER.email;
        loginPassword.value = DEFAULT_DEMO_USER.password;
        checkLoginEmail(true);
        checkLoginPassword(true);
        showBanner(
          loginBanner,
          "info",
          "Demo credentials filled! Click Log In to continue to the profile."
        );
      });
    }

    loginForm.addEventListener("submit", function (event) {
      event.preventDefault();
      var okEmail = checkLoginEmail(true);
      var okPassword = checkLoginPassword(true);
      if (!okEmail || !okPassword) {
        showBanner(loginBanner, "error", "Please enter a valid email and password.");
        return;
      }

      var users = getUsers();
      var matched = users.find(function (u) {
        return (
          u.email.toLowerCase() === loginEmail.value.trim().toLowerCase() &&
          u.password === loginPassword.value
        );
      });

      if (!matched) {
        showBanner(
          loginBanner,
          "error",
          "Invalid email or password. Try again or use the Demo Account."
        );
        setFieldUI(loginPassword, loginPasswordFeedback, "error", "Incorrect credentials.");
        return;
      }

      setCurrentUser(matched);
      showBanner(loginBanner, "success", "Welcome back, " + matched.fullName + "! Redirecting...");
      setTimeout(function () {
        window.location.href = "profile.html";
      }, 650);
    });
  }

  /* ------------------------------------------------------------------------
     Page 2: User Profile (pages/profile.html)
     ------------------------------------------------------------------------ */
  function initProfilePage() {
    var guestCard = document.getElementById("guest-fallback-card");
    var workspace = document.getElementById("profile-workspace");
    var useDemoBtn = document.getElementById("use-demo-profile-btn");

    // Sidebar & Tab Elements
    var sidebarNavBtns = document.querySelectorAll("[data-profile-tab-trigger]");
    var tabButtons = document.querySelectorAll("[data-profile-tab]");
    var tabPanels = document.querySelectorAll("[data-profile-panel]");
    var logoutBtns = document.querySelectorAll("[data-logout-btn]");
    var sidebarSavedBadge = document.getElementById("sidebar-saved-count");

    // Summary Card Elements
    var avatarFrame = document.getElementById("profile-avatar-frame");
    var avatarPicker = document.getElementById("avatar-picker-options");
    var summaryName = document.getElementById("profile-summary-name");
    var summaryEmail = document.getElementById("profile-summary-email");
    var summaryMember = document.getElementById("profile-summary-member");
    var summarySkill = document.getElementById("profile-summary-skill");
    var summaryBio = document.getElementById("profile-summary-bio");
    var summaryTags = document.getElementById("profile-dietary-tags");
    var statSaved = document.getElementById("stat-saved-count");
    var statSubmitted = document.getElementById("stat-submitted-count");
    var statDietary = document.getElementById("stat-dietary-count");

    // Details Tab Elements
    var detailFullName = document.getElementById("detail-full-name");
    var detailEmail = document.getElementById("detail-email");
    var detailMemberSince = document.getElementById("detail-member-since");
    var detailLocation = document.getElementById("detail-location");
    var detailSkill = document.getElementById("detail-skill");
    var detailVisibility = document.getElementById("detail-visibility");

    // Dietary Tab Elements
    var dietaryGrid = document.getElementById("dietary-options-grid");
    var dietaryStatus = document.getElementById("dietary-status-banner");

    // Settings Tab Elements
    var toggleNewsletter = document.getElementById("setting-newsletter");
    var togglePublicProfile = document.getElementById("setting-public-profile");
    var passwordForm = document.getElementById("change-password-form");
    var currentPwdInput = document.getElementById("settings-current-password");
    var newPwdInput = document.getElementById("settings-new-password");
    var confirmPwdInput = document.getElementById("settings-confirm-password");
    var passwordSettingsBanner = document.getElementById("settings-password-banner");

    // Edit Modal Elements
    var openEditBtns = document.querySelectorAll("[data-open-edit-modal]");
    var editModal = document.getElementById("edit-profile-modal");
    var closeEditBtns = document.querySelectorAll("[data-close-edit-modal]");
    var editForm = document.getElementById("edit-profile-form");
    var editName = document.getElementById("edit-full-name");
    var editEmail = document.getElementById("edit-email");
    var editLocation = document.getElementById("edit-location");
    var editSkill = document.getElementById("edit-skill");
    var editBio = document.getElementById("edit-bio");
    var editNameFeedback = document.getElementById("edit-name-feedback");
    var editEmailFeedback = document.getElementById("edit-email-feedback");

    // Toast
    var toastBanner = document.getElementById("profile-toast");
    var toastMsg = document.getElementById("profile-toast-msg");
    var toastTimer = null;

    document.querySelectorAll("[data-toggle-password]").forEach(attachPasswordToggle);

    function showToast(message) {
      if (!toastBanner || !toastMsg) return;
      toastMsg.textContent = message;
      toastBanner.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastBanner.hidden = true;
      }, 3200);
    }

    function switchProfileTab(tabName) {
      tabButtons.forEach(function (btn) {
        var isMatch = btn.getAttribute("data-profile-tab") === tabName;
        btn.classList.toggle("is-active", isMatch);
        btn.setAttribute("aria-selected", String(isMatch));
      });
      sidebarNavBtns.forEach(function (btn) {
        var isMatch = btn.getAttribute("data-profile-tab-trigger") === tabName;
        btn.classList.toggle("is-active", isMatch);
      });
      tabPanels.forEach(function (panel) {
        panel.hidden = panel.getAttribute("data-profile-panel") !== tabName;
      });
    }

    tabButtons.forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchProfileTab(btn.getAttribute("data-profile-tab"));
      });
    });

    sidebarNavBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchProfileTab(btn.getAttribute("data-profile-tab-trigger"));
      });
    });

    if (window.location.hash === "#settings") {
      switchProfileTab("settings");
    } else if (window.location.hash === "#dietary") {
      switchProfileTab("dietary");
    }

    function renderAvatarPicker(user) {
      if (!avatarPicker) return;
      avatarPicker.innerHTML = "";
      AVATARS.forEach(function (av) {
        var btn = document.createElement("button");
        btn.type = "button";
        btn.className = "avatar-option-btn" + (user.avatar === av.id ? " is-selected" : "");
        btn.setAttribute("aria-label", "Select " + av.label + " avatar");
        btn.setAttribute("title", av.label);
        btn.innerHTML = av.svg;
        btn.addEventListener("click", function () {
          var latest = getCurrentUser();
          if (!latest) return;
          latest.avatar = av.id;
          setCurrentUser(latest);
          renderProfile(latest);
          showToast("Avatar updated to " + av.label + ".");
        });
        avatarPicker.appendChild(btn);
      });
    }

    function renderDietaryGrid(user) {
      if (!dietaryGrid) return;
      dietaryGrid.innerHTML = "";
      var activePrefs = Array.isArray(user.dietaryPreferences) ? user.dietaryPreferences : [];

      DIETARY_OPTIONS.forEach(function (opt) {
        var isChecked = activePrefs.indexOf(opt) !== -1;
        var label = document.createElement("label");
        label.className = "diet-toggle-card" + (isChecked ? " is-checked" : "");

        var checkbox = document.createElement("input");
        checkbox.type = "checkbox";
        checkbox.checked = isChecked;
        checkbox.value = opt;

        checkbox.addEventListener("change", function () {
          var current = getCurrentUser();
          if (!current) return;
          var list = Array.isArray(current.dietaryPreferences)
            ? current.dietaryPreferences.slice()
            : [];
          if (checkbox.checked) {
            if (list.indexOf(opt) === -1) list.push(opt);
          } else {
            list = list.filter(function (item) {
              return item !== opt;
            });
          }
          current.dietaryPreferences = list;
          setCurrentUser(current);
          renderProfile(current);
          if (dietaryStatus) {
            dietaryStatus.className = "status-banner status-banner--success";
            dietaryStatus.textContent = "Dietary preferences saved to your profile.";
            dietaryStatus.hidden = false;
          }
        });

        var span = document.createElement("span");
        span.textContent = opt;
        label.appendChild(checkbox);
        label.appendChild(span);
        dietaryGrid.appendChild(label);
      });
    }

    function renderProfile(user) {
      var savedCount = user ? getSavedRecipes().length : 0;
      if (sidebarSavedBadge) {
        sidebarSavedBadge.textContent = String(savedCount);
      }
      if (statSaved) {
        statSaved.textContent = String(savedCount);
      }

      if (!user) {
        guestCard.hidden = false;
        workspace.hidden = true;
        return;
      }

      guestCard.hidden = true;
      workspace.hidden = false;

      var avatarObj = getAvatarById(user.avatar);
      avatarFrame.innerHTML = avatarObj.svg;
      summaryName.textContent = user.fullName;
      summaryEmail.textContent = user.email;
      summaryMember.textContent = "Member since " + (user.memberSince || "22 Nov, 2026");
      summarySkill.textContent = user.skillLevel || "Home Cook";
      summaryBio.textContent =
        user.bio || "Home cook exploring and sharing recipes on Fork & Share.";

      var prefs = Array.isArray(user.dietaryPreferences) ? user.dietaryPreferences : [];
      summaryTags.innerHTML = "";
      if (prefs.length === 0) {
        var emptyTag = document.createElement("span");
        emptyTag.className = "pill-tag";
        emptyTag.textContent = "No dietary tags selected";
        summaryTags.appendChild(emptyTag);
      } else {
        prefs.forEach(function (pref) {
          var badge = document.createElement("span");
          badge.className = "pill-tag";
          badge.textContent = pref;
          summaryTags.appendChild(badge);
        });
      }

      statSaved.textContent = String(savedCount);
      statSubmitted.textContent = String(getSubmittedCount(user));
      statDietary.textContent = String(prefs.length);

      detailFullName.textContent = user.fullName;
      detailEmail.textContent = user.email;
      detailMemberSince.textContent = user.memberSince || "22 Nov, 2026";
      detailLocation.textContent = user.location || "Not specified";
      detailSkill.textContent = user.skillLevel || "Home Cook";
      detailVisibility.textContent = user.publicProfile !== false ? "Public Community Profile" : "Private";

      if (toggleNewsletter) toggleNewsletter.checked = user.newsletterOptIn !== false;
      if (togglePublicProfile) togglePublicProfile.checked = user.publicProfile !== false;

      renderAvatarPicker(user);
      renderDietaryGrid(user);
    }

    // Settings Toggles
    if (toggleNewsletter) {
      toggleNewsletter.addEventListener("change", function () {
        var user = getCurrentUser();
        if (!user) return;
        user.newsletterOptIn = toggleNewsletter.checked;
        setCurrentUser(user);
        showToast("Email recipe digest preference updated.");
      });
    }

    if (togglePublicProfile) {
      togglePublicProfile.addEventListener("change", function () {
        var user = getCurrentUser();
        if (!user) return;
        user.publicProfile = togglePublicProfile.checked;
        setCurrentUser(user);
        renderProfile(user);
        showToast("Profile visibility updated.");
      });
    }

    // Change Password Form
    if (passwordForm) {
      passwordForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var user = getCurrentUser();
        if (!user) return;

        if (currentPwdInput.value !== user.password) {
          passwordSettingsBanner.className = "status-banner status-banner--error";
          passwordSettingsBanner.textContent = "Current password does not match your account.";
          passwordSettingsBanner.hidden = false;
          return;
        }

        var pwdCheck = evaluatePassword(newPwdInput.value);
        if (!pwdCheck.valid) {
          passwordSettingsBanner.className = "status-banner status-banner--error";
          passwordSettingsBanner.textContent = pwdCheck.message;
          passwordSettingsBanner.hidden = false;
          return;
        }

        if (newPwdInput.value !== confirmPwdInput.value) {
          passwordSettingsBanner.className = "status-banner status-banner--error";
          passwordSettingsBanner.textContent = "New password and confirmation do not match.";
          passwordSettingsBanner.hidden = false;
          return;
        }

        user.password = newPwdInput.value;
        setCurrentUser(user);
        passwordForm.reset();
        passwordSettingsBanner.className = "status-banner status-banner--success";
        passwordSettingsBanner.textContent = "Password updated successfully.";
        passwordSettingsBanner.hidden = false;
      });
    }

    // Edit Profile Modal
    function openEditModal() {
      var user = getCurrentUser();
      if (!user || !editModal) return;
      editName.value = user.fullName || "";
      editEmail.value = user.email || "";
      editLocation.value = user.location || "";
      editSkill.value = user.skillLevel || "Home Cook";
      editBio.value = user.bio || "";
      setFieldUI(editName, editNameFeedback, "hint", "");
      setFieldUI(editEmail, editEmailFeedback, "hint", "");
      editModal.hidden = false;
      editName.focus();
    }

    function closeEditModal() {
      if (editModal) {
        editModal.hidden = true;
      }
    }

    openEditBtns.forEach(function (btn) {
      btn.addEventListener("click", openEditModal);
    });

    closeEditBtns.forEach(function (btn) {
      btn.addEventListener("click", closeEditModal);
    });

    if (editModal) {
      editModal.addEventListener("click", function (event) {
        if (event.target === editModal) {
          closeEditModal();
        }
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !editModal.hidden) {
          closeEditModal();
        }
      });
    }

    if (editForm) {
      editForm.addEventListener("submit", function (event) {
        event.preventDefault();
        var nameRes = validateFullName(editName.value);
        var emailRes = validateEmail(editEmail.value);
        setFieldUI(editName, editNameFeedback, nameRes.valid ? "success" : "error", nameRes.message);
        setFieldUI(editEmail, editEmailFeedback, emailRes.valid ? "success" : "error", emailRes.message);

        if (!nameRes.valid || !emailRes.valid) {
          return;
        }

        var user = getCurrentUser();
        if (!user) return;
        user.fullName = editName.value.trim();
        user.email = editEmail.value.trim();
        user.location = editLocation.value.trim() || "Not specified";
        user.skillLevel = editSkill.value;
        user.bio = editBio.value.trim() || "Home cook sharing recipes on Fork & Share.";
        setCurrentUser(user);
        renderProfile(user);
        closeEditModal();
        showToast("Profile updated and saved!");
      });
    }

    // Demo Login & Log Out
    if (useDemoBtn) {
      useDemoBtn.addEventListener("click", function () {
        var demo = getUsers()[0] || Object.assign({}, DEFAULT_DEMO_USER);
        setCurrentUser(demo);
        renderProfile(demo);
        showToast("Signed in as " + demo.fullName + ".");
      });
    }

    logoutBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        setCurrentUser(null);
        renderProfile(null);
        showToast("You have been logged out.");
      });
    });

    renderProfile(getCurrentUser());
    window.addEventListener("pageshow", function () {
      renderProfile(getCurrentUser());
    });
  }

  /* ------------------------------------------------------------------------
     Page 3: Saved Recipes (pages/saved-recipes.html)
     ------------------------------------------------------------------------ */
  function buildRecipeThumbnail(recipe) {
    var imgInfo = resolveRecipeImage(recipe);
    return (
      '<img class="recipe-thumb-img" src="' +
      escapeHTML(imgInfo.src) +
      '" alt="' +
      escapeHTML(imgInfo.alt) +
      '" loading="lazy">'
    );
  }

  function initSavedRecipesPage() {
    var grid = document.getElementById("saved-recipes-grid");
    var recommendedGrid = document.getElementById("recommended-recipes-grid");
    var emptyState = document.getElementById("saved-empty-state");
    var noMatchesState = document.getElementById("saved-no-matches");
    var searchInput = document.getElementById("saved-search-input");
    var categorySelect = document.getElementById("saved-category-select");
    var sortSelect = document.getElementById("saved-sort-select");
    var chipRow = document.getElementById("category-chip-row");
    var resultsCountEl = document.getElementById("saved-results-count");
    var headerCountBadge = document.getElementById("saved-total-badge");
    var sidebarBadge = document.getElementById("sidebar-saved-count");
    var restoreSamplesBtn = document.getElementById("restore-samples-btn");
    var resetFiltersBtn = document.getElementById("reset-filters-btn");
    var sidebarLogoutBtn = document.getElementById("saved-sidebar-logout");
    var sidebarAccountNote = document.getElementById("saved-account-status");

    // Recipe Detail Modal
    var recipeModal = document.getElementById("recipe-detail-modal");
    var modalImage = document.getElementById("modal-recipe-image");
    var modalTitle = document.getElementById("modal-recipe-title");
    var modalMeta = document.getElementById("modal-recipe-meta");
    var modalDesc = document.getElementById("modal-recipe-desc");
    var modalIngredients = document.getElementById("modal-recipe-ingredients");
    var modalSteps = document.getElementById("modal-recipe-steps");
    var closeModalBtns = document.querySelectorAll("[data-close-recipe-modal]");

    // Toast Feedback (Undo & Save Confirmation)
    var toastBanner = document.getElementById("saved-toast");
    var toastMsg = document.getElementById("saved-toast-msg");
    var toastUndoBtn = document.getElementById("saved-toast-undo");
    var toastDismissBtn = document.getElementById("saved-toast-dismiss");
    var lastRemoved = null;
    var toastTimer = null;

    var state = {
      search: "",
      category: "All",
      sort: "recent"
    };

    // Update sidebar login/logout state
    var activeUser = getCurrentUser();
    if (sidebarAccountNote) {
      sidebarAccountNote.textContent = activeUser
        ? "Signed in as " + activeUser.fullName
        : "Browsing as Guest";
    }
    if (sidebarLogoutBtn) {
      if (!activeUser) {
        sidebarLogoutBtn.textContent = "Sign In / Register";
        sidebarLogoutBtn.addEventListener("click", function () {
          window.location.href = "login.html";
        });
      } else {
        sidebarLogoutBtn.addEventListener("click", function () {
          setCurrentUser(null);
          window.location.href = "login.html?tab=login";
        });
      }
    }

    function showToast(message, undoPayload) {
      if (!toastBanner || !toastMsg) return;
      lastRemoved = undoPayload || null;
      if (toastUndoBtn) {
        toastUndoBtn.hidden = !lastRemoved;
      }
      toastMsg.textContent = message;
      toastBanner.hidden = false;
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        toastBanner.hidden = true;
        lastRemoved = null;
      }, 6500);
    }

    function showUndoToast(removedRecipe, removedIndex) {
      showToast(
        'Removed "' + removedRecipe.title + '" from Saved Recipes.',
        { recipe: removedRecipe, index: removedIndex }
      );
    }

    if (toastUndoBtn) {
      toastUndoBtn.addEventListener("click", function () {
        if (!lastRemoved) return;
        clearTimeout(toastTimer);
        var list = getSavedRecipes();
        var insertAt = Math.min(lastRemoved.index, list.length);
        list.splice(insertAt, 0, lastRemoved.recipe);
        setSavedRecipes(list);
        lastRemoved = null;
        toastBanner.hidden = true;
        renderAll();
      });
    }

    if (toastDismissBtn) {
      toastDismissBtn.addEventListener("click", function () {
        clearTimeout(toastTimer);
        toastBanner.hidden = true;
        lastRemoved = null;
      });
    }

    function openRecipeModal(recipe) {
      var imgInfo = resolveRecipeImage(recipe);
      if (modalImage) {
        modalImage.src = imgInfo.src;
        modalImage.alt = imgInfo.alt;
        modalImage.hidden = false;
      }
      modalTitle.textContent = recipe.title;
      modalMeta.textContent =
        (recipe.category || "Homemade") +
        " • " +
        (recipe.prepTime || "30 mins") +
        " • Serves " +
        (recipe.servings || 2) +
        " • By " +
        (recipe.author || "Fork & Share");
      modalDesc.textContent = recipe.description || "";

      modalIngredients.innerHTML = "";
      (recipe.ingredients || []).forEach(function (ing) {
        var li = document.createElement("li");
        li.textContent = ing;
        modalIngredients.appendChild(li);
      });

      modalSteps.innerHTML = "";
      (recipe.steps || []).forEach(function (step) {
        var li = document.createElement("li");
        li.textContent = step;
        modalSteps.appendChild(li);
      });

      recipeModal.hidden = false;
    }

    function closeRecipeModal() {
      recipeModal.hidden = true;
      if (modalImage) {
        modalImage.removeAttribute("src");
        modalImage.alt = "";
        modalImage.hidden = true;
      }
    }

    closeModalBtns.forEach(function (btn) {
      btn.addEventListener("click", closeRecipeModal);
    });

    if (recipeModal) {
      recipeModal.addEventListener("click", function (event) {
        if (event.target === recipeModal) closeRecipeModal();
      });
      document.addEventListener("keydown", function (event) {
        if (event.key === "Escape" && !recipeModal.hidden) closeRecipeModal();
      });
    }

    function syncCategoryChips(allRecipes) {
      if (!chipRow || !categorySelect) return;
      var categories = ["All"];
      allRecipes.forEach(function (r) {
        if (r.category && categories.indexOf(r.category) === -1) {
          categories.push(r.category);
        }
      });

      if (categories.indexOf(state.category) === -1) {
        state.category = "All";
      }

      // Keep dropdown and chips synced
      var currentVal = state.category;
      categorySelect.innerHTML = "";
      chipRow.innerHTML = "";

      categories.forEach(function (cat) {
        var opt = document.createElement("option");
        opt.value = cat;
        opt.textContent = cat === "All" ? "All Categories" : cat;
        categorySelect.appendChild(opt);

        var chip = document.createElement("button");
        chip.type = "button";
        chip.className = "category-chip" + (cat === currentVal ? " is-active" : "");
        chip.textContent = cat;
        chip.addEventListener("click", function () {
          state.category = cat;
          categorySelect.value = cat;
          renderAll();
        });
        chipRow.appendChild(chip);
      });

      categorySelect.value = state.category;
    }

    function getFilteredRecipes(allRecipes) {
      var query = state.search.trim().toLowerCase();
      var filtered = allRecipes.filter(function (recipe) {
        var matchesCat = state.category === "All" || recipe.category === state.category;
        if (!matchesCat) return false;
        if (!query) return true;
        var haystack = [
          recipe.title,
          recipe.category,
          recipe.description,
          recipe.author,
          (recipe.dietary || []).join(" ")
        ]
          .join(" ")
          .toLowerCase();
        return haystack.indexOf(query) !== -1;
      });

      if (state.sort === "az") {
        filtered.sort(function (a, b) {
          return a.title.localeCompare(b.title);
        });
      } else if (state.sort === "time") {
        filtered.sort(function (a, b) {
          return parseInt(a.prepTime, 10) - parseInt(b.prepTime, 10);
        });
      } else {
        filtered.sort(function (a, b) {
          return new Date(b.savedAt || 0) - new Date(a.savedAt || 0);
        });
      }

      return filtered;
    }

    function saveRecipeToCollection(recipe) {
      var all = getSavedRecipes();
      var alreadySaved = all.some(function (r) {
        return r.id === recipe.id;
      });
      if (alreadySaved) {
        showToast('"' + recipe.title + '" is already in your Saved Recipes.');
        return;
      }
      var entry = Object.assign({}, recipe, { savedAt: new Date().toISOString() });
      all.unshift(entry);
      setSavedRecipes(all);
      renderAll();
      showToast('Saved "' + recipe.title + '" to your Saved Recipes!');
    }

    function removeSavedRecipe(recipeId) {
      var all = getSavedRecipes();
      var idx = all.findIndex(function (r) {
        return r.id === recipeId;
      });
      if (idx === -1) return;
      var removed = all[idx];
      all.splice(idx, 1);
      setSavedRecipes(all);
      renderAll();
      showUndoToast(removed, idx);
    }

    function createRecipeCard(recipe, actionConfig) {
      var card = document.createElement("article");
      card.className = "recipe-card";

      var dietaryMarkup = (recipe.dietary || [])
        .slice(0, 2)
        .map(function (tag) {
          return '<span class="pill-tag">' + escapeHTML(tag) + "</span>";
        })
        .join("");

      card.innerHTML =
        '<div class="recipe-thumb">' +
        '<button type="button" class="recipe-thumb-btn" data-preview-thumb aria-label="View ' +
        escapeHTML(recipe.title) +
        ' recipe">' +
        buildRecipeThumbnail(recipe) +
        "</button>" +
        '<span class="recipe-category-badge">' +
        escapeHTML(recipe.category || "Homemade") +
        "</span>" +
        '<span class="recipe-prep-pill">' +
        escapeHTML(recipe.prepTime || "30 mins") +
        "</span>" +
        "</div>" +
        '<div class="recipe-body">' +
        '<h3 class="recipe-title">' +
        escapeHTML(recipe.title) +
        "</h3>" +
        '<p class="recipe-desc">' +
        escapeHTML(recipe.description || "") +
        "</p>" +
        '<div class="recipe-meta">' +
        "<span>By " +
        escapeHTML(recipe.author || "Fork & Share") +
        "</span>" +
        "<span>Serves " +
        escapeHTML(recipe.servings || 2) +
        "</span>" +
        "</div>" +
        (dietaryMarkup
          ? '<div class="profile-tags" style="margin-bottom:0.85rem">' + dietaryMarkup + "</div>"
          : "") +
        '<div class="recipe-actions">' +
        '<button type="button" class="btn btn-primary btn-sm" data-view-recipe="' +
        escapeHTML(recipe.id) +
        '">View Recipe</button>' +
        '<button type="button" class="btn ' +
        actionConfig.buttonClass +
        ' btn-sm" data-secondary-action' +
        (actionConfig.disabled ? " disabled" : "") +
        ">" +
        escapeHTML(actionConfig.label) +
        "</button>" +
        "</div>" +
        "</div>";

      card.querySelector("[data-preview-thumb]").addEventListener("click", function () {
        openRecipeModal(recipe);
      });
      card.querySelector("[data-view-recipe]").addEventListener("click", function () {
        openRecipeModal(recipe);
      });
      if (!actionConfig.disabled && typeof actionConfig.onClick === "function") {
        card.querySelector("[data-secondary-action]").addEventListener("click", actionConfig.onClick);
      }

      return card;
    }

    function renderRecommendations(savedRecipes) {
      if (!recommendedGrid) return;
      recommendedGrid.innerHTML = "";
      SAMPLE_SAVED_RECIPES.forEach(function (recipe) {
        var isSaved = savedRecipes.some(function (item) {
          return item.id === recipe.id;
        });
        var card = createRecipeCard(recipe, {
          label: isSaved ? "Saved ✓" : "Save Recipe",
          buttonClass: isSaved ? "btn-saved-done" : "btn-secondary",
          disabled: isSaved,
          onClick: function () {
            saveRecipeToCollection(recipe);
          }
        });
        recommendedGrid.appendChild(card);
      });
    }

    function renderAll() {
      var allRecipes = getSavedRecipes();
      syncCategoryChips(allRecipes);
      renderRecommendations(allRecipes);

      if (headerCountBadge) {
        headerCountBadge.textContent =
          allRecipes.length + (allRecipes.length === 1 ? " recipe saved" : " recipes saved");
      }
      if (sidebarBadge) {
        sidebarBadge.textContent = String(allRecipes.length);
      }

      if (allRecipes.length === 0) {
        grid.innerHTML = "";
        emptyState.hidden = false;
        noMatchesState.hidden = true;
        resultsCountEl.textContent = "0 recipes saved";
        return;
      }

      emptyState.hidden = true;
      var visible = getFilteredRecipes(allRecipes);
      resultsCountEl.textContent =
        visible.length === allRecipes.length
          ? visible.length + (visible.length === 1 ? " result found" : " results found")
          : "Showing " + visible.length + " of " + allRecipes.length + " saved recipes";

      if (visible.length === 0) {
        grid.innerHTML = "";
        noMatchesState.hidden = false;
        return;
      }

      noMatchesState.hidden = true;
      grid.innerHTML = "";

      visible.forEach(function (recipe) {
        var card = createRecipeCard(recipe, {
          label: "Remove",
          buttonClass: "btn-danger-outline",
          disabled: false,
          onClick: function () {
            removeSavedRecipe(recipe.id);
          }
        });
        grid.appendChild(card);
      });
    }

    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.search = searchInput.value;
        renderAll();
      });
    }

    if (categorySelect) {
      categorySelect.addEventListener("change", function () {
        state.category = categorySelect.value;
        renderAll();
      });
    }

    if (sortSelect) {
      sortSelect.addEventListener("change", function () {
        state.sort = sortSelect.value;
        renderAll();
      });
    }

    if (resetFiltersBtn) {
      resetFiltersBtn.addEventListener("click", function () {
        state.search = "";
        state.category = "All";
        state.sort = "recent";
        if (searchInput) searchInput.value = "";
        if (sortSelect) sortSelect.value = "recent";
        renderAll();
      });
    }

    if (restoreSamplesBtn) {
      restoreSamplesBtn.addEventListener("click", function () {
        clearTimeout(toastTimer);
        lastRemoved = null;
        if (toastBanner) toastBanner.hidden = true;
        setSavedRecipes(SAMPLE_SAVED_RECIPES.slice());
        renderAll();
      });
    }

    renderAll();
  }

  /* ------------------------------------------------------------------------
     Bootstrap Page Based on <body data-account-page="...">
     ------------------------------------------------------------------------ */
  document.addEventListener("DOMContentLoaded", function () {
    var page = document.body.getAttribute("data-account-page");
    if (page === "login") {
      initLoginPage();
    } else if (page === "profile") {
      initProfilePage();
    } else if (page === "saved-recipes") {
      initSavedRecipesPage();
    }
  });
})();
