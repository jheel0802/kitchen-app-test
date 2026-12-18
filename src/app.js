// Connects the page to the store. All rules live in the store.
import { createStore } from './store.js';
import { mountItemList } from './item-list.js';
import { createAssistant, createSettings, DEFAULT_MODEL } from './assistant.js';
import { createScanner, applyScan, shrinkPhoto, rowStatus } from './scan.js';

const store = createStore(window.localStorage);

// Tabs
const tabs = document.querySelectorAll('[data-tab]');
function showTab(name) {
  for (const tab of tabs) tab.setAttribute('aria-selected', String(tab.dataset.tab === name));
  for (const panel of document.querySelectorAll('.tab-panel')) panel.hidden = panel.id !== name;
}
for (const tab of tabs) tab.addEventListener('click', () => showTab(tab.dataset.tab));

const pantryList = mountItemList(document.getElementById('pantry-list'), store.pantry, { label: 'pantry' });
const shoppingList = mountItemList(document.getElementById('shopping-list'), store.shopping, {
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

// Search: while the box has text, the results replace the current tab.
// The matching rules live in store.search; this only shows them.
const searchInput = document.getElementById('search-input');
const searchPanel = document.getElementById('search-results');
const searchGroups = document.getElementById('search-groups');
const searchEmpty = document.getElementById('search-empty');
const tabBar = document.querySelector('.tabs');
let currentTab = 'recipes';

function leaveSearch(tab) {
  currentTab = tab;
  searchInput.value = '';
  showSearch();
}

// submitted: the user pressed Enter/Search, so show results even for an empty box.
function showSearch(submitted = false) {
  const query = searchInput.value;
  const searching = submitted || query.trim() !== '';
  searchPanel.hidden = !searching;
  tabBar.hidden = searching;
  if (!searching) {
    showTab(currentTab);
    return;
  }
  for (const panel of document.querySelectorAll('.tab-panel')) panel.hidden = true;

  const result = store.search(query);
  const groups = [
    { heading: 'Recipes', tab: 'recipes', items: result.recipes, label: (r) => r.title,
      open: (r) => { leaveSearch('recipes'); startEdit(r); } },
    { heading: 'Pantry', tab: 'pantry', items: result.pantry, label: (i) => i.quantity ? `${i.name} · ${i.quantity}` : i.name,
      open: () => leaveSearch('pantry') },
    { heading: 'Shopping', tab: 'shopping', items: result.shopping, label: (i) => i.quantity ? `${i.name} · ${i.quantity}` : i.name,
      open: () => leaveSearch('shopping') },
  ];
  searchGroups.replaceChildren(...groups.filter((g) => g.items.length).map((g) => {
    const wrap = document.createElement('div');
    const h = document.createElement('h3');
    h.textContent = g.heading;
    const ul = document.createElement('ul');
    ul.className = 'list';
    ul.append(...g.items.map((item) => {
      const li = document.createElement('li');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'result';
      button.textContent = g.label(item);
      button.addEventListener('click', () => g.open(item));
      li.append(button);
      return li;
    }));
    wrap.append(h, ul);
    return wrap;
  }));
  searchEmpty.textContent = result.message ?? '';
  searchEmpty.hidden = !result.message;
}

for (const tab of tabs) tab.addEventListener('click', () => { currentTab = tab.dataset.tab; });
searchInput.addEventListener('input', () => showSearch());
document.getElementById('search-form').addEventListener('submit', (event) => {
  event.preventDefault();
  showSearch(true);
});

// Backup: export to a file, import from one. The checks live in store.importData.
const backupMessage = document.getElementById('backup-message');
const importFile = document.getElementById('import-file');

function showBackupMessage(message, isError = false) {
  backupMessage.textContent = message ?? '';
  backupMessage.className = isError ? 'error' : 'muted';
  backupMessage.hidden = !message;
}

// Saves text as a file. Used by backup export and the shopping list download.
async function saveFile(name, text, type, title) {
  const blob = new Blob([text], { type });
  const file = new File([blob], name, { type });

  // In an iPhone home-screen app a download link can do nothing, so prefer the share sheet.
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return; // the user closed the share sheet
    }
  }
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

document.getElementById('export-button').addEventListener('click', async () => {
  showBackupMessage('');
  const name = `kitchen-backup-${new Date().toISOString().slice(0, 10)}.json`;
  await saveFile(name, store.exportData(), 'application/json', 'Kitchen backup');
});

document.getElementById('import-button').addEventListener('click', () => {
  showBackupMessage('');
  importFile.click();
});

importFile.addEventListener('change', async () => {
  const file = importFile.files?.[0];
  importFile.value = ''; // lets the same file be picked again
  if (!file) return;
  let text;
  try {
    text = await file.text();
  } catch {
    showBackupMessage("That file couldn't be read. Nothing was changed.", true);
    return;
  }
  const result = store.importData(text, (msg) => window.confirm(msg));
  if (!result.ok) {
    if (!result.cancelled) showBackupMessage(result.error, true);
    return;
  }
  leaveSearch(currentTab);
  resetForm();
  render();
  pantryList.render();
  shoppingList.render();
  showBackupMessage('Backup imported.');
});

// Works offline (requirements.md §6): the service worker keeps a copy of the app.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}

// Share the shopping list (requirements.md §8). The text comes from store.shoppingText.
const shareMessage = document.getElementById('shopping-share-message');

function showShareMessage(message, isError = false) {
  shareMessage.textContent = message ?? '';
  shareMessage.className = isError ? 'error' : 'muted';
  shareMessage.hidden = !message;
}

async function copyText(text) {
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through to the older way
    }
  }
  const box = document.createElement('textarea');
  box.value = text;
  box.setAttribute('readonly', '');
  box.style.position = 'fixed';
  box.style.opacity = '0';
  document.body.append(box);
  box.select();
  let copied = false;
  try {
    copied = document.execCommand('copy');
  } catch {
    copied = false;
  }
  box.remove();
  return copied;
}

document.getElementById('shopping-download').addEventListener('click', async () => {
  const result = store.shoppingText();
  if (!result.ok) return showShareMessage(result.error, true);
  showShareMessage('');
  await saveFile(result.fileName, result.text, 'text/plain', 'Shopping list');
});

document.getElementById('shopping-copy').addEventListener('click', async () => {
  const result = store.shoppingText();
  if (!result.ok) return showShareMessage(result.error, true);
  if (await copyText(result.text)) showShareMessage('Copied');
  else showShareMessage("Couldn't copy the list. Try Download instead.", true);
});

// AI assistant (requirements.md §9). Gemini picks the tools; the math and the
// approval rules live in assistant.js. The key stays in this browser's storage.
const settings = createSettings(window.localStorage);
const assistant = createAssistant({ store, settings });
const chatForm = document.getElementById('chat-form');
const chatLog = document.getElementById('chat-log');
const chatError = document.getElementById('chat-error');
const chatSend = document.getElementById('chat-send');
const approval = document.getElementById('approval');
const approvalList = document.getElementById('approval-list');
let proposal = null;

function showChatError(message) {
  chatError.textContent = message ?? '';
  chatError.hidden = !message;
}

function addChat(who, text) {
  const li = document.createElement('li');
  li.className = who;
  li.textContent = text;
  chatLog.append(li);
  li.scrollIntoView({ block: 'nearest' });
  return li;
}

function showApproval(next) {
  proposal = next;
  approval.hidden = !next;
  chatSend.disabled = Boolean(next);
  approvalList.replaceChildren(...(next?.changes ?? []).map((c) => {
    const li = document.createElement('li');
    li.textContent = `${c.name}: ${c.from} → ${c.to}`;
    return li;
  }));
  if (next) approval.scrollIntoView({ block: 'nearest' });
}

chatForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (proposal) return; // approve or cancel first
  const message = chatForm.elements.message.value.trim();
  showChatError('');
  if (!message) return showChatError('Type what you cooked first.');
  addChat('user', message);
  chatForm.elements.message.value = '';
  chatSend.disabled = true;
  const waiting = addChat('assistant muted', 'Thinking…');
  let turn;
  try {
    turn = await assistant.send(message);
  } catch {
    turn = { error: 'Something went wrong. Nothing was changed. Try again.' };
  } finally {
    waiting.remove();
    chatSend.disabled = false;
  }
  if (turn.error) {
    showChatError(turn.error);
    return;
  }
  if (turn.reply) addChat('assistant', turn.reply);
  showApproval(turn.proposal);
});

document.getElementById('approval-approve').addEventListener('click', () => {
  const result = assistant.approve(proposal);
  showApproval(null);
  if (!result.ok) return showChatError(result.error);
  pantryList.render();
  addChat('assistant muted', 'Pantry updated.');
});

document.getElementById('approval-cancel').addEventListener('click', () => {
  assistant.cancel(proposal);
  showApproval(null);
  addChat('assistant muted', 'Cancelled. Nothing was changed.');
});

document.getElementById('chat-clear').addEventListener('click', () => {
  assistant.reset();
  showApproval(null);
  showChatError('');
  chatLog.replaceChildren();
});

// Scan the pantry from a photo (requirements.md §10). The photo is shrunk here,
// sent once to Gemini and dropped; the approval rules live in scan.js.
const scanner = createScanner({ store, settings });
const scanButton = document.getElementById('scan-button');
const scanFile = document.getElementById('scan-file');
const scanStatus = document.getElementById('scan-status');
const scanError = document.getElementById('scan-error');
const scanApproval = document.getElementById('scan-approval');
const scanList = document.getElementById('scan-list');
const scanApprovalError = document.getElementById('scan-approval-error');
let scanRows = null;

function showScanMessage(box, message) {
  box.textContent = message ?? '';
  box.hidden = !message;
}

function scanNote(row) {
  const status = rowStatus(store, row.name);
  const amount = row.quantity === row.guess
    ? (row.guess ? `≈ ${row.guess} (estimate)` : 'amount unknown')
    : 'your amount';
  return `${amount} · ${status.text}`;
}

function scanRowElement(row, index) {
  const li = document.createElement('li');
  const tick = document.createElement('label');
  tick.className = 'tick';
  const box = document.createElement('input');
  box.type = 'checkbox';
  box.checked = row.include;
  box.setAttribute('aria-label', `Include item ${index + 1}`);
  tick.append(box);

  const fields = document.createElement('div');
  fields.className = 'fields';
  const name = document.createElement('input');
  name.value = row.name;
  name.autocomplete = 'off';
  name.setAttribute('aria-label', `Name of item ${index + 1}`);
  const quantity = document.createElement('input');
  quantity.value = row.quantity;
  quantity.autocomplete = 'off';
  quantity.placeholder = 'e.g. 2 kg';
  quantity.setAttribute('aria-label', `Quantity of item ${index + 1}`);
  fields.append(name, quantity);

  const note = document.createElement('p');
  note.className = 'note';
  const refresh = () => {
    note.textContent = scanNote(row);
    li.classList.toggle('off', !row.include);
    showScanMessage(scanApprovalError, '');
  };
  box.addEventListener('change', () => { row.include = box.checked; refresh(); });
  name.addEventListener('input', () => { row.name = name.value; refresh(); });
  quantity.addEventListener('input', () => { row.quantity = quantity.value; refresh(); });
  refresh();

  li.append(tick, fields, note);
  return li;
}

function showScanApproval(rows) {
  scanRows = rows ? rows.map((r) => ({ ...r, guess: r.quantity })) : null;
  scanApproval.hidden = !scanRows;
  scanButton.disabled = Boolean(scanRows);
  showScanMessage(scanApprovalError, '');
  scanList.replaceChildren(...(scanRows ?? []).map(scanRowElement));
  if (scanRows) scanApproval.scrollIntoView({ block: 'nearest' });
}

scanButton.addEventListener('click', () => {
  if (scanRows) return; // approve or cancel first
  showScanMessage(scanError, '');
  showScanMessage(scanStatus, '');
  scanFile.click();
});

scanFile.addEventListener('change', async () => {
  const file = scanFile.files?.[0];
  scanFile.value = ''; // lets the same photo be picked again, and lets go of it
  if (!file) return;
  scanButton.disabled = true;
  showScanMessage(scanStatus, 'Looking at the photo…');
  const slow = setTimeout(() => showScanMessage(scanStatus, 'Still looking… a full shelf can take up to a minute.'), 20000);
  let result;
  try {
    let photo;
    try {
      photo = await shrinkPhoto(file);
    } catch {
      result = { error: "That photo couldn't be opened. Try another one." };
    }
    if (photo) result = await scanner.scan(photo);
  } catch {
    result = { error: 'Something went wrong. Nothing was changed. Try again.' };
  } finally {
    clearTimeout(slow);
    showScanMessage(scanStatus, '');
    scanButton.disabled = false;
  }
  if (result.error) return showScanMessage(scanError, result.error);
  showScanApproval(result.rows);
});

document.getElementById('scan-approve').addEventListener('click', () => {
  if (!scanRows) return;
  const result = applyScan(store, scanRows);
  if (!result.ok) return showScanMessage(scanApprovalError, result.error); // stays open to fix
  showScanApproval(null);
  pantryList.render();
  showScanMessage(scanStatus, 'Pantry updated.');
});

document.getElementById('scan-cancel').addEventListener('click', () => {
  showScanApproval(null);
  showScanMessage(scanStatus, 'Cancelled. Nothing was changed.');
});

// Settings: the Gemini key and model, saved in this browser only.
const settingsForm = document.getElementById('settings-form');
const settingsMessage = document.getElementById('settings-message');

function showSettings(message = '') {
  settingsForm.elements.key.value = '';
  settingsForm.elements.key.placeholder = settings.getKey() ? 'A key is saved' : 'Paste your key';
  settingsForm.elements.model.value = settings.getModel();
  settingsForm.elements.model.placeholder = DEFAULT_MODEL;
  document.getElementById('settings-remove-key').hidden = !settings.getKey();
  settingsMessage.textContent = message;
  settingsMessage.className = 'muted';
  settingsMessage.hidden = !message;
}

settingsForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const key = settingsForm.elements.key.value.trim();
  if (key) settings.setKey(key);
  settings.setModel(settingsForm.elements.model.value);
  showSettings('Settings saved in this browser.');
});

document.getElementById('settings-remove-key').addEventListener('click', () => {
  if (!window.confirm('Remove the Gemini key from this browser?')) return;
  settings.clearKey();
  showSettings('Key removed.');
});

showSettings();
