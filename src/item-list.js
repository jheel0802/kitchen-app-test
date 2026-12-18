// A name + quantity list screen (pantry now, shopping later).
// The rules come from the collection; this only shows them.

// action (optional): an extra button per item, e.g. { label: 'Bought', run(item) }.
// run returns a result like the collection's; its error is shown unless cancelled.
export function mountItemList(section, collection, { label, action }) {
  section.innerHTML = `
    <form class="item-form" novalidate>
      <input type="hidden" name="id">
      <label>Name <input name="name" autocomplete="off"></label>
      <label>Quantity <input name="quantity" autocomplete="off" placeholder="e.g. 2 kg"></label>
      <p class="error" role="alert" hidden></p>
      <div class="actions">
        <button type="submit">Add item</button>
        <button type="button" class="cancel-edit" hidden>Cancel edit</button>
      </div>
    </form>
    <ul class="list"></ul>
    <p class="muted empty">Nothing on the ${label} list yet.</p>`;

  const form = section.querySelector('form');
  const errorBox = section.querySelector('.error');
  const saveButton = section.querySelector('button[type="submit"]');
  const cancelButton = section.querySelector('.cancel-edit');
  const list = section.querySelector('.list');
  const empty = section.querySelector('.empty');

  const showError = (message) => {
    errorBox.textContent = message ?? '';
    errorBox.hidden = !message;
  };

  const resetForm = () => {
    form.reset();
    form.elements.id.value = '';
    saveButton.textContent = 'Add item';
    cancelButton.hidden = true;
    showError('');
  };

  const startEdit = (item) => {
    form.elements.id.value = item.id;
    form.elements.name.value = item.name;
    form.elements.quantity.value = item.quantity ?? '';
    saveButton.textContent = 'Save changes';
    cancelButton.hidden = false;
    showError('');
    form.elements.name.focus();
  };

  const render = () => {
    const items = collection.list();
    list.replaceChildren(...items.map((item) => {
      const li = document.createElement('li');
      const text = document.createElement('div');
      const name = document.createElement('strong');
      name.textContent = item.name;
      text.append(name);
      if (item.quantity) {
        const qty = document.createElement('span');
        qty.className = 'muted';
        qty.textContent = ` · ${item.quantity}`;
        text.append(qty);
      }

      const edit = document.createElement('button');
      edit.type = 'button';
      edit.textContent = 'Edit';
      edit.addEventListener('click', () => startEdit(item));

      const del = document.createElement('button');
      del.type = 'button';
      del.className = 'danger';
      del.textContent = 'Delete';
      del.addEventListener('click', () => {
        const result = collection.remove(item.id, (msg) => window.confirm(msg));
        if (result.ok && form.elements.id.value === item.id) resetForm();
        render();
      });

      const buttons = document.createElement('div');
      buttons.className = 'actions';
      if (action) {
        const extra = document.createElement('button');
        extra.type = 'button';
        extra.textContent = action.label;
        extra.addEventListener('click', () => {
          const result = action.run(item);
          if (result.ok && form.elements.id.value === item.id) resetForm();
          if (!result.ok && !result.cancelled) showError(result.error);
          render();
        });
        buttons.append(extra);
      }
      buttons.append(edit, del);
      li.append(text, buttons);
      return li;
    }));
    empty.hidden = items.length > 0;
  };

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const data = { name: form.elements.name.value, quantity: form.elements.quantity.value };
    const id = form.elements.id.value;
    let result = id ? collection.update(id, data) : collection.add(data);

    // Adding a name that's already listed: offer to update that item's quantity.
    if (!result.ok && !id && result.existing) {
      const { existing } = result;
      const quantity = data.quantity.trim();
      if (!quantity) {
        showError(result.error);
        return;
      }
      const current = existing.quantity ? ` (${existing.quantity})` : '';
      const ask = `${existing.name} is already on the ${label} list${current}. Change its quantity to ${quantity}?`;
      if (!window.confirm(ask)) {
        showError(result.error);
        return;
      }
      result = collection.update(existing.id, { quantity });
    }

    if (!result.ok) {
      showError(result.error);
      return;
    }
    resetForm();
    render();
  });

  cancelButton.addEventListener('click', resetForm);
  render();
  return { render };
}
