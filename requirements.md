# Kitchen app requirements

## Goal

Keep my recipes and what's in my pantry in one place on my phone, so I can see what I can cook and what I'm running low on.

## Who uses it

Just me, on my phone and laptop. No accounts and no sharing.

## Must-haves

Each must-have has one check that should work and one with wrong input.

### 1. Add a recipe
A recipe has a title, a number of servings, ingredients (amount, unit, name) and steps.
- Works: I save "Pesto pasta", 2 servings, "200 g pasta" and "2 tbsp pesto". It shows in my recipe list with both ingredients.
- Wrong input: I save a recipe with no title. I see "Add a title." and nothing is saved.
- Wrong input: servings of 0, 2.5 or "abc" are refused with "Servings must be a whole number from 1 to 100."

### 2. Edit and delete a recipe
- Works: I change Pesto pasta to 4 servings and save. The recipe shows 4 servings.
- Wrong input: I clear the title while editing and save. The recipe stays as it was.
- Delete asks me to confirm first, and removes only that recipe.

### 3. Pantry list
Each item has a name, an amount and an optional unit.
- Works: I add "pasta", 500, "g". It shows as "pasta 500 g".
- Wrong input: an amount of "abc" or -5 shows "Amount must be a number, 0 or more." and nothing is saved.
- Adding pasta in g again adds to the amount I already have.

### 4. Search
One search box finds recipes (by title or ingredient) and pantry items.
- Works: typing "pes" shows Pesto pasta. Capital letters don't matter.
- Wrong input: a search with no match shows "No matches."

### 5. Backup: export and import
- Works: I export a backup file, delete all data, import the file, and everything comes back.
- Wrong input: importing a damaged file, or a file from another app, shows an error and my data doesn't change.

### 6. Works offline and keeps my data
- Works: I reload the page or reopen the app and my recipes and pantry are still there.
- Works: with wifi off, the app opens and everything above still works.

### 7. Assistant (Gemini)
I tell the assistant what happened in plain words, and it proposes pantry changes for me to approve.
- Works: "I just cooked the pesto pasta for 2" finds the recipe, works out what was used, and shows the pantry changes on an approval screen. Nothing changes until I press Approve.
- Wrong input: "I cooked the lasagne" when there's no lasagne recipe says there's no such recipe and changes nothing.
- Wrong input: "I cooked the pesto pasta" without a number asks how many servings, instead of guessing.
- Wrong input: with no key in Settings, it tells me to add one. With wifi off, it says it needs the internet.
- The key is kept in this browser only. It is never in a file, a backup or on GitHub.
- Works: "How much sugar is in Nutella?" looks the food up in Open Food Facts. The app's own code calls Open Food Facts, not Gemini.
- Works: a photo of a pantry shelf ends in one proposal for each food item, each marked as a guess to check. Nothing changes until I approve it.
- Wrong input: a photo with no food in it says so and changes nothing.
- The photo is made smaller before it's sent, and it's never saved in the app or in a backup.

## Not doing

- Logins or accounts
- Sharing recipes with other people
- Email or notifications
- Syncing between devices
- Payments
- AI changes without my approval

## Later

- Shopping list from what's running low
- Photos for recipes
- Nutrition for each recipe
- Dark mode
