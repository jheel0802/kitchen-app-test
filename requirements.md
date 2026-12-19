# Kitchen App: Requirements

A web app hosted on GitHub Pages and opened from an icon on the phone's home screen. It works on both iPhone (Safari) and Android (Chrome). All data is stored in the browser only. There are no accounts and no server.

## Rules for all features
- **No duplicates.** No two recipes can have the same title, and no list can hold two items with the same name. Names are compared ignoring upper and lower case, so "rice" and "Rice" count as the same. This applies both when adding and when editing.
- **No empty names.** A recipe title or an item name cannot be empty or only spaces.
- **Every delete asks first.** Deleting a recipe or an item shows a prompt such as "Delete Pancakes?". Nothing is deleted unless the user confirms. There is no undo.

## 1. Recipes (add, edit, delete)
Each recipe has a **title (required)** and optional **ingredients, steps, servings and notes**. Recipes have no photo field.
- **Should work:** Add a recipe titled "Pancakes" with only the title filled in. Edit it to add steps. Delete it and confirm the prompt. Each change still holds after closing and reopening the app.
- **Wrong input:** Save a recipe with an empty title, or a title of only spaces. The app refuses to save and says a title is needed.
- **Wrong input:** Add a recipe titled "pancakes" while "Pancakes" already exists, or rename another recipe to "Pancakes". The app refuses and says a recipe with that title already exists.
- **Wrong input:** Delete a recipe and cancel the prompt. The recipe stays.
- **Wrong input:** Save a recipe with servings "lots", "0" or "-3". The app refuses to save and says servings must be a number above 0. Servings can be left empty, and a number like "4" or "1.5" is accepted.

## 2. Pantry list (add, edit, delete)
Each item has a **name (required)** and an optional **quantity**.
- **Should work:** Add "Rice, 2 kg". It appears on the pantry list. Edit it to "Rice, 1 kg". Add "Salt" with no quantity. Delete "Salt" and confirm the prompt. Each change still holds after reopening the app.
- **Wrong input:** Add an item with an empty name, or a name of only spaces. The app refuses to add it and says a name is needed.
- **Wrong input:** Add "rice" while "Rice" is already on the list. The app does not add a duplicate. It offers to update the quantity of the existing "Rice" instead.
- **Wrong input:** Rename another pantry item to "Rice" while "Rice" exists. The app refuses and says an item with that name already exists.

## 3. Shopping list (add, edit, delete)
Each item has a **name (required)** and an optional **quantity**.
- **Should work:** Add "Milk, 1 L". It appears on the shopping list. Edit it to "Milk, 2 L". Delete it and confirm the prompt. Each change still holds after reopening the app.
- **Wrong input:** Add an item with an empty name, or a name of only spaces. The app refuses to add it and says a name is needed.
- **Wrong input:** Add "milk" while "Milk" is already on the list. The app does not add a duplicate. It offers to update the quantity of the existing "Milk" instead.
- **Wrong input:** Rename another shopping item to "Milk" while "Milk" exists. The app refuses and says an item with that name already exists.

## 4. Search
Search looks at **recipe titles** and at **item names** on the pantry and shopping lists. It ignores upper and lower case and matches part of a name.
- **Should work:** Search "RICE". It finds the recipe "Fried Rice" and the pantry item "Rice".
- **Wrong input:** Search a word that appears only in a recipe's steps or notes. That recipe does not appear, and the app shows "No results found".
- **Wrong input:** Search with an empty box. The app shows "No results found".

## 5. Backup (export and import)
Export saves all recipes, pantry items and shopping items to one file. Import **replaces** all data in the app with the file's contents.
- **Should work:** Export, delete a recipe, then import the file and confirm the prompt "This will replace all your data. Continue?". The app's data matches the backup exactly, and the deleted recipe is back.
- **Wrong input:** Import a file and cancel the prompt. Nothing changes.
- **Wrong input:** Import a file that is not a valid backup, such as a photo or a corrupted file. The app shows an error, and the current data stays unchanged.

## 6. Works offline
Once the app has been opened online at least once, every feature works with no connection, on both iPhone and Android. A new version published to GitHub Pages installs automatically the next time the phone is online.
- **Should work:** Turn on airplane mode, open the app from the home screen, add a recipe, and close the app. Reopen it, still offline, and the recipe is there.
- **Wrong input:** Open the app offline after a new version has been published. The current version keeps working with no error and no data loss, and the update installs on the next online visit.

## 7. Move bought items to the pantry
Each shopping item has a **Bought** button. It moves the item from the shopping list to the pantry list, keeping its name and quantity. No prompt is needed when nothing is overwritten, because nothing is lost.
- **Should work:** Add "Milk, 1 L" to the shopping list and tap Bought. "Milk" leaves the shopping list and the pantry list shows "Milk, 1 L". This still holds after reopening the app.
- **Should work:** Tap Bought on "Salt" with no quantity while "Salt, 500 g" is in the pantry. "Salt" leaves the shopping list and the pantry keeps "Salt, 500 g". There is no prompt.
- **Wrong input:** Tap Bought on "milk, 1 L" while "Milk, 2 L" is in the pantry. The app does not add a duplicate. It asks "Milk is already in the pantry (2 L). Change its quantity to 1 L?". If confirmed, the pantry shows "Milk, 1 L" and "milk" leaves the shopping list.
- **Wrong input:** Same as above, but cancel the prompt. Nothing changes on either list.

## 8. Share the shopping list (download or copy)
The shopping list has a **Download** button that saves it as a text file and a **Copy** button that puts the same text on the clipboard, ready to paste into a message or a notes app. The text starts with the line "Shopping list", then has one line per item in the order shown, written as "- Milk, 1 L", or "- Salt" when there is no quantity. Neither button changes the list, and both work offline.
- **Should work:** With "Milk, 1 L" and "Salt" on the shopping list, tap Download. A file named like `shopping-list-2026-12-18.txt` is saved, containing "Shopping list", "- Milk, 1 L" and "- Salt" on separate lines. The shopping list is unchanged.
- **Should work:** With the same list, tap Copy. The app says "Copied", and pasting gives the same text as the file.
- **Wrong input:** Tap Download or Copy while the shopping list is empty. Nothing is saved or copied, and the app says the shopping list is empty.
- **Wrong input:** Tap Copy when the browser does not allow clipboard access. The app says it couldn't copy and suggests Download instead. The list is unchanged.

## 9. AI assistant
An **Assistant** chat where the user can say what they cooked, such as "I made Pancakes", and Gemini works out what to take out of the pantry. Gemini only reads the recipe and asks the user questions; **the app does all the math**. Gemini can use two tools:
- **get_recipe(title)**: the app returns the recipe's title, servings and ingredients, or says there is no recipe with that title.
- **propose_pantry_use(items, recipe_title, servings_cooked)**: Gemini sends each ingredient used as name, amount and unit, and the recipe title when servings differ. The app matches names to the pantry (ignoring upper and lower case), scales by servings cooked, subtracts, and returns what it could not work out (not in the pantry, no amount, or units that don't match) so Gemini can ask the user.

The app shows every change on an **approval screen**, such as "Eggs: 6 → 4", and nothing is saved until the user taps Approve. Cancel changes nothing. The Gemini key (and the model to use) is entered in **Settings**, kept only in this browser, never written to a file, and never included in a backup. Without a key, or offline, the Assistant says it needs one and the rest of the app works as before.
- **Should work:** With "Pancakes" using "2 eggs, 200 g flour" and the pantry holding "Eggs, 6" and "Flour, 1 kg", say "I made pancakes". The approval screen shows "Eggs: 6 → 4" and "Flour: 1 kg → 800 g". Tap Approve, and the pantry shows "Eggs, 4" and "Flour, 800 g", still there after reopening the app.
- **Wrong input:** Say "I made pancakes" when the recipe's ingredients give no amount for flour. The app does not guess or change anything. Gemini asks how much flour was used, and the approval screen appears only after the user answers.

## 10. Scan the pantry from a photo
The Pantry tab has a **Scan pantry** button. The user takes a photo of a shelf or fridge, or picks one from the phone, and Gemini lists the food it sees. It uses the same Gemini key and model as the Assistant (from **Settings**).
- **The photo is shrunk before it is sent** (longest side at most 1024 pixels, as a JPEG) and **never saved**: not in the app's storage, not in a backup, not in the offline copy. It is sent only to Gemini, along with the key in a request header.
- **Gemini proposes each food item** it sees with a name, an amount and a unit ("g", "kg", "mL", "L", or none for a count). Every amount is an **estimate**, and the approval screen marks it as one, such as "≈ 1 L (estimate)". Saved quantities are plain, such as "1 L", so the Assistant can still subtract from them.
- **Every item is shown on an approval screen**, ticked to start with. Each row says whether the item is new or already in the pantry, such as "In the pantry: 2 kg". The user can untick items and edit the name and quantity of each one. **Nothing changes until the user taps Approve.** Cancel changes nothing.
- On Approve, each ticked item that is not in the pantry is added. A ticked item already in the pantry (names compared ignoring upper and lower case) has its quantity **replaced** by the scanned one, since the photo shows what is there now. If Gemini can't tell an amount, the quantity is left empty for the user to fill in, and an item already in the pantry keeps its quantity. Unticked items are left out.
- The shared rules apply: a ticked item needs a name, and two ticked items cannot have the same name. The whole list is checked before anything is saved, so one bad row saves nothing.
- **Should work:** With "Rice, 2 kg" in the pantry, scan a photo showing milk, eggs and rice. The approval screen shows "Milk ≈ 1 L (new)", "Eggs ≈ 6 (new)" and "Rice ≈ 1 kg (in the pantry: 2 kg)", all ticked and marked as estimates. Nothing in the pantry has changed yet. Tap Approve, and the pantry shows "Rice, 1 kg", "Milk, 1 L" and "Eggs, 6", still there after reopening the app. The photo is not stored anywhere.
- **Should work:** On the same screen, untick Eggs, change Milk's quantity to "2 L", and tap Approve. The pantry gets "Milk, 2 L" and "Rice, 1 kg", and no eggs.
- **Wrong input:** Tap Cancel on the approval screen. Nothing changes.
- **Wrong input:** Clear the name of a ticked item, or give two ticked items the same name (such as "Milk" and "milk"), and tap Approve. The app refuses, says why, and saves nothing. The screen stays open to fix it.
- **Wrong input:** Rename a new item to "rice" while "Rice" is in the pantry. On Approve, Rice's quantity is replaced; no duplicate is added.
- **Should work:** Scan a photo of a full cupboard that takes Gemini more than 45 seconds. The app keeps waiting, up to 90 seconds, and says it is still looking after a while. The Assistant keeps its own 45 second limit.
- To answer faster, a scan asks Gemini to think less. If the model in Settings doesn't accept that, the scan asks again without it, so any model still works.
- **Wrong input:** Gemini takes longer than 90 seconds. The app stops waiting, says Gemini took too long, and changes nothing.
- **Wrong input:** Scan with no key, or offline. The app says it needs a key in Settings, or an internet connection, and changes nothing. The rest of the app works as before.
- **Wrong input:** Scan a photo with no food in it, or Gemini gives an answer the app can't read. The app says so and changes nothing.
- **Wrong input:** The pantry changes (say on another tab) between showing the screen and tapping Approve, so an item's quantity is no longer what was shown. Nothing is saved and the app asks to scan again.

## 11. Screens
The app has six tabs: **Recipes, Pantry, Shopping, Assistant, Settings and Backup**. Settings holds the Gemini key and model. Backup holds Export and Import. Each shows only when its tab is picked, like the others, and the tab bar scrolls sideways if it does not fit the screen.

## Bugs
Found with the Playwright checklist run at phone size (390×844) on 2026-12-18. Screenshots are in `bug-screenshots/`.

### Bug 1: Two open tabs lose each other's changes
- **Did:** Opened the app in two tabs. Added "Made in tab A" in the first tab, then "Made in tab B" in the second.
- **Expected:** Both recipes are saved. A change made in one tab is never wiped by a change made in another.
- **Got:** Only "Made in tab B" was kept. Each tab saves its own old copy of the whole list, so the last tab to save wipes the other's changes. This affects recipes, pantry and shopping.

### Bug 2: Scan overwrites a pantry change made in another tab
- **Did:** With "Rice, 2 kg" in the pantry, scanned a photo showing rice. While the approval screen was open, changed Rice to 5 kg in a second tab, then tapped Approve in the first tab.
- **Expected:** Nothing is saved, and the app asks to scan again (§10).
- **Got:** No message. Rice became 1 kg, and the 5 kg change was lost.

### Bug 3: Long words push the page wider than the phone screen
- **Did:** Added a pantry item named "Supercalifragilisticexpialidociousflourmixture", and a recipe with a long web link in its notes.
- **Expected:** Long text wraps to fit the screen, and every button stays on screen.
- **Got:** The page scrolls sideways (526 px wide on a 390 px screen for the pantry name). The item's Edit and Delete buttons are pushed off the screen. A 500-character title made the page 3,210 px wide.

### Bug 4: Servings accepts text that is not a number
- **Did:** Saved a recipe with servings "lots", and another with servings "-3".
- **Expected:** The app refuses and says servings must be a number above 0 (§1).
- **Got:** Both were saved with no message. The Assistant then can't scale that recipe by servings cooked.

## Later
- Search recipe ingredients too, so searching "eggs" finds recipes that use eggs.
