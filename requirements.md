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

## Later
- Search recipe ingredients too, so searching "eggs" finds recipes that use eggs.
