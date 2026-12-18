// Connects the page to the store. All rules live in the store.
import { createStore } from './store.js';
import { mountItemList } from './item-list.js';

const store = createStore(window.localStorage);

// Tabs
const tabs = document.querySelectorAll('[data-tab]');
function showTab(name) {
  for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.tab === name));
  for (const panel of document.querySelectorAll('.tab-panel')) panel.hidden = panel.id !== name;
}
for (const tab of tabs) tab.addEventListener('click', () => showTab(tab.dataset.tab));

const pantryList = mountItemList(document.getElementById('pantry-list'), store.pantry, { label: 'pantry' });
mountItemList(document.getElementById('shopping-list'), store.shopping, {
  label: 'shopping',
  action: {
    label: 'Bought',
    run(item) {
      const result = store.moveToPantry(item.id, (msg) => window.confirm(msg));
      pantryList.render();
      return result;
    },
  },
});

const form = document.getElementById('recipe-form');
const errorBox = document.getElementById('recipe-error');
const saveButton = document.getElementById('recipe-save');
const cancelButton = document.getElementById('recipe-cancel');
const list = document.getElementById('recipe-list');
const empty = document.getElementById('recipe-empty');
const FIELDS = ['title', 'ingredients', 'steps', 'servings', 'notes'];

function showError(message) {
  errorBox.textContent = message ?? '';
  errorBox.hidden = !message;
}

function resetForm() {
  form.reset();
  form.elements.id.value = '';
  saveButton.textContent = 'Add recipe';
  cancelButton.hidden = true;
  showError('');
}

function startEdit(recipe) {
  form.elements.id.value = recipe.id;
  for (const f of FIELDS) form.elements[f].value = recipe[f] ?? '';
  saveButton.textContent = 'Save changes';
  cancelButton.hidden = false;
  showError('');
  form.elements.title.focus();
}

function render() {
  const recipes = store.recipes.list();
  list.replaceChildren(...recipes.map((recipe) => {
    const li = document.createElement('li');
    const text = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = recipe.title;
    text.append(title);
    if (recipe.servings) {
      const meta = document.createElement('span');
      meta.className = 'muted';
      meta.textContent = ` · serves ${recipe.servings}`;
      text.append(meta);
    }
    for (const f of ['ingredients', 'steps', 'notes']) {
      if (!recipe[f]) continue;
      const p = document.createElement('p');
      p.className = 'detail';
      p.textContent = recipe[f];
      text.append(p);
    }

    const edit = document.createElement('button');
    edit.type = 'button';
    edit.textContent = 'Edit';
    edit.addEventListener('click', () => startEdit(recipe));

    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'danger';
    del.textContent = 'Delete';
    del.addEventListener('click', () => {
      const result = store.recipes.remove(recipe.id, (msg) => window.confirm(msg));
      if (result.ok && form.elements.id.value === recipe.id) resetForm();
      render();
    });

    const buttons = document.createElement('div');
    buttons.className = 'actions';
    buttons.append(edit, del);
    li.append(text, buttons);
    return li;
  }));
  empty.hidden = recipes.length > 0;
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  const data = Object.fromEntries(FIELDS.map((f) => [f, form.elements[f].value]));
  const id = form.elements.id.value;
  const result = id ? store.recipes.update(id, data) : store.recipes.add(data);
  if (!result.ok) {
    showError(result.error);
    return;
  }
  resetForm();
  render();
});

cancelButton.addEventListener('click', resetForm);

render();
