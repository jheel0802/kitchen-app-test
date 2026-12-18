// Kitchen app: connects the page to the data functions in this folder.
import {
  emptyData, addRecipe, updateRecipe, deleteRecipe, parseIngredients, formatIngredient,
} from './recipes.js';
import { loadData, saveData } from './storage.js';
import { addPantryItem, updatePantryItem, removePantryItem, formatAmount, round } from './pantry.js';
import { searchAll } from './search.js';
import { exportData, importData } from './backup.js';
import { getKey, setKey, clearKey, describeKey } from './settings.js';
import { runAssistant } from './assistant.js';
import { applyProposal, describeProposal } from './tools.js';
import { lookupFood } from './lookup.js';
import { shrinkPhoto } from './photo.js';
import { escapeHtml as h } from './html.js';

let data = loadData();
let openRecipeId = null;
let editingRecipeId = null;
let editingPantryId = null;
let query = '';
let proposals = [];

const $ = (selector) => document.querySelector(selector);
const field = (form, name) => form.elements.namedItem(name);

function save(next) {
  data = next;
  saveData(data);
  render();
}

function showMessage(text, kind = 'info') {
  const box = $('#message');
  box.textContent = text;
  box.className = kind;
  box.hidden = !text;
}

// Sections

function showView(name) {
  for (const panel of document.querySelectorAll('[data-view-panel]')) {
    panel.hidden = panel.dataset.viewPanel !== name;
  }
  for (const button of document.querySelectorAll('[data-view]')) {
    if (button.dataset.view === name) button.setAttribute('aria-current', 'page');
    else button.removeAttribute('aria-current');
  }
  showMessage('');
}

$('nav').addEventListener('click', (event) => {
  const button = event.target.closest('[data-view]');
  if (button) showView(button.dataset.view);
});

// Recipes

function visibleRecipes() {
  if (query.trim()) return searchAll(data, query).recipes;
  return data.recipes;
}

function renderRecipes() {
  const list = $('#recipe-list');
  const recipes = visibleRecipes();
  if (recipes.length === 0) {
    list.innerHTML = `<li class="empty">${data.recipes.length ? 'No matches.' : 'No recipes yet. Add your first one.'}</li>`;
  } else {
    list.innerHTML = recipes.map((recipe) => `
      <li>
        <button type="button" class="link" data-action="open-recipe" data-id="${h(recipe.id)}">${h(recipe.title)}</button>
        <span class="muted">${h(recipe.servings)} servings</span>
      </li>`).join('');
  }

  const recipe = data.recipes.find((entry) => entry.id === openRecipeId);
  const detail = $('#recipe-detail');
  detail.hidden = !recipe;
  if (!recipe) return;
  const ingredients = recipe.ingredients.map((ingredient) => `<li>${h(formatIngredient(ingredient))}</li>`).join('');
  detail.innerHTML = `
    <h3>${h(recipe.title)}</h3>
    <p class="muted">${h(recipe.servings)} servings</p>
    <ul>${ingredients || '<li class="muted">No ingredients yet</li>'}</ul>
    ${recipe.steps ? `<p class="steps">${h(recipe.steps)}</p>` : ''}
    <div class="form-actions">
      <button type="button" data-action="edit-recipe" data-id="${h(recipe.id)}">Edit</button>
      <button type="button" class="danger" data-action="delete-recipe" data-id="${h(recipe.id)}">Delete</button>
      <button type="button" class="secondary" data-action="close-recipe">Close</button>
    </div>`;
}

function openRecipeForm(recipe) {
  const form = $('#recipe-form');
  editingRecipeId = recipe?.id ?? null;
  openRecipeId = null;
  $('#recipe-form-title').textContent = recipe ? 'Edit recipe' : 'Add recipe';
  field(form, 'title').value = recipe?.title ?? '';
  field(form, 'servings').value = recipe?.servings ?? 2;
  field(form, 'ingredients').value = recipe ? recipe.ingredients.map(formatIngredient).join('\n') : '';
  field(form, 'steps').value = recipe?.steps ?? '';
  form.hidden = false;
  render();
  field(form, 'title').focus();
}

function closeRecipeForm() {
  const form = $('#recipe-form');
  form.hidden = true;
  form.reset();
  editingRecipeId = null;
}

$('#add-recipe').addEventListener('click', () => openRecipeForm(null));

$('#recipe-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const input = {
    title: field(form, 'title').value,
    servings: field(form, 'servings').value,
    ingredients: parseIngredients(field(form, 'ingredients').value),
    steps: field(form, 'steps').value,
  };
  const result = editingRecipeId ? updateRecipe(data, editingRecipeId, input) : addRecipe(data, input);
  if (!result.ok) {
    showMessage(result.errors.join(' '), 'error');
    return;
  }
  closeRecipeForm();
  openRecipeId = result.id;
  save(result.data);
  showMessage('Recipe saved.');
});

$('#view-recipes').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  const recipe = data.recipes.find((entry) => entry.id === id);
  if (action === 'open-recipe') {
    closeRecipeForm();
    openRecipeId = id;
    render();
  } else if (action === 'close-recipe') {
    openRecipeId = null;
    render();
  } else if (action === 'edit-recipe' && recipe) {
    openRecipeForm(recipe);
  } else if (action === 'delete-recipe' && recipe) {
    if (!confirm(`Delete "${recipe.title}"? This can't be undone.`)) return;
    openRecipeId = null;
    save(deleteRecipe(data, id));
    showMessage('Recipe deleted.');
  } else if (action === 'cancel-recipe') {
    closeRecipeForm();
    render();
    showMessage('');
  }
});

// Pantry

function visiblePantry() {
  if (query.trim()) return searchAll(data, query).pantry;
  return data.pantry;
}

function renderPantry() {
  const list = $('#pantry-list');
  const items = visiblePantry();
  if (items.length === 0) {
    list.innerHTML = `<li class="empty">${data.pantry.length ? 'No matches.' : 'Your pantry list is empty.'}</li>`;
    return;
  }
  list.innerHTML = items.map((item) => `
    <li>
      <span>${h(item.name)}</span>
      <span class="amount">${h(formatAmount(item))}</span>
      <span class="actions">
        <button type="button" class="secondary" data-action="edit-pantry" data-id="${h(item.id)}">Edit</button>
        <button type="button" class="danger" data-action="remove-pantry" data-id="${h(item.id)}">Remove</button>
      </span>
    </li>`).join('');
}

function resetPantryForm() {
  const form = $('#pantry-form');
  form.reset();
  editingPantryId = null;
  $('#pantry-save').textContent = 'Add';
  form.querySelector('[data-action="cancel-pantry"]').hidden = true;
}

$('#pantry-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const input = { name: field(form, 'name').value, amount: field(form, 'amount').value, unit: field(form, 'unit').value };
  const editing = Boolean(editingPantryId);
  const result = editing ? updatePantryItem(data, editingPantryId, input) : addPantryItem(data, input);
  if (!result.ok) {
    showMessage(result.errors.join(' '), 'error');
    return;
  }
  resetPantryForm();
  save(result.data);
  showMessage(editing ? 'Item updated.' : 'Added to the pantry.');
  field(form, 'name').focus();
});

$('#view-pantry').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const { action, id } = button.dataset;
  const item = data.pantry.find((entry) => entry.id === id);
  if (action === 'edit-pantry' && item) {
    const form = $('#pantry-form');
    editingPantryId = id;
    field(form, 'name').value = item.name;
    field(form, 'amount').value = round(item.amount);
    field(form, 'unit').value = item.unit;
    $('#pantry-save').textContent = 'Save';
    form.querySelector('[data-action="cancel-pantry"]').hidden = false;
    field(form, 'amount').focus();
  } else if (action === 'remove-pantry' && item) {
    if (!confirm(`Remove ${item.name} from the pantry?`)) return;
    if (editingPantryId === id) resetPantryForm();
    save(removePantryItem(data, id));
    showMessage('Item removed.');
  } else if (action === 'cancel-pantry') {
    resetPantryForm();
  }
});

// Search

$('#search').addEventListener('input', (event) => {
  query = event.target.value;
  render();
});

// Backup

$('#export').addEventListener('click', () => {
  const blob = new Blob([exportData(data)], { type: 'application/json' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `kitchen-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  showMessage('Backup saved to your downloads.');
});

$('#import').addEventListener('change', async (event) => {
  const file = event.target.files[0];
  if (!file) return;
  const text = await file.text();
  event.target.value = '';
  const result = importData(text);
  if (!result.ok) {
    showMessage(result.error, 'error');
    return;
  }
  const { recipes, pantry } = result.data;
  if (!confirm(`Replace everything in the app with this backup (${recipes.length} recipes, ${pantry.length} pantry items)?`)) return;
  openRecipeId = null;
  save(result.data);
  showMessage('Backup imported.');
});

$('#clear-all').addEventListener('click', () => {
  if (!confirm('Delete all recipes and pantry items? Export a backup first if you might want them back.')) return;
  openRecipeId = null;
  save(emptyData());
  showMessage('All data deleted.');
});

// Settings

function renderKeyStatus() {
  $('#key-status').textContent = describeKey(getKey());
}

$('#key-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const input = field(event.currentTarget, 'key');
  const result = setKey(input.value);
  input.value = '';
  if (result.ok) showMessage('Key saved in this browser.');
  else showMessage(result.error, 'error');
  renderKeyStatus();
});

$('#remove-key').addEventListener('click', () => {
  clearKey();
  renderKeyStatus();
  showMessage('Key removed.');
});

// Assistant

function renderProposals() {
  $('#proposals').innerHTML = proposals.map((proposal, index) => `
    <div class="card proposal">
      <h3>Check before anything changes: ${h(proposal.summary)}</h3>
      <ul>${describeProposal(proposal).map((line) => `<li>${h(line)}</li>`).join('')}</ul>
      <div class="form-actions">
        <button type="button" data-action="approve" data-index="${index}">Approve</button>
        <button type="button" class="secondary" data-action="reject" data-index="${index}">Don't change</button>
      </div>
    </div>`).join('');
}

$('#assistant-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const button = form.querySelector('button[type="submit"]');
  const answer = $('#assistant-answer');
  button.disabled = true;
  answer.hidden = false;
  answer.textContent = 'Thinking...';
  try {
    const picked = field(form, 'photo').files[0];
    const photo = picked ? await shrinkPhoto(picked) : null;
    if (picked && !photo) {
      answer.textContent = "That photo couldn't be read. Try another one.";
      return;
    }
    const result = await runAssistant({
      text: field(form, 'text').value,
      photo,
      key: getKey(),
      data,
      online: navigator.onLine,
      lookupFood,
    });
    answer.textContent = result.text;
    proposals = result.proposals;
    renderProposals();
    field(form, 'photo').value = '';
  } finally {
    button.disabled = false;
  }
});

$('#proposals').addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (!button) return;
  const index = Number(button.dataset.index);
  const proposal = proposals[index];
  if (!proposal) return;
  proposals = proposals.filter((_, i) => i !== index);
  if (button.dataset.action === 'approve') {
    save(applyProposal(data, proposal));
    showMessage('Pantry updated.');
  } else {
    showMessage('Nothing was changed.');
  }
  renderProposals();
});

function render() {
  renderRecipes();
  renderPantry();
}

renderKeyStatus();
render();

// Saves the app's files so it opens without internet.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
