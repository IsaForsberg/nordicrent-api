/* NordicRent client. Teach: fetch sends HTTP requests; no SQL or database access happens in the browser. */
'use strict';

// Shared state is for the screen only. The API remains the source of truth after refresh.
const API = '/api/equipment';
let inventory = [];
let editingId = null;
let toastTimer;
const byId = (id) => document.getElementById(id);
const rowsElement = byId('equipment-rows');
const dialog = byId('equipment-dialog');
const form = byId('equipment-form');

// Teach: always inspect response.ok. fetch() resolves even for 400, 404 and 500.
// Teach: some successful responses (DELETE 204) have no response body at all.
async function request(url, options = {}) {
  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...(options.headers || {}) }
    });
  } catch (_networkError) {
    throw new Error('Cannot reach the API. Check that the server is running.');
  }
  const raw = await response.text();
  let data = null;
  if (raw) {
    try { data = JSON.parse(raw); } catch { throw new Error('The API returned invalid JSON.'); }
  }
  if (!response.ok) {
    // Prefer the structured API v2 error shape; provide a safe fallback for legacy endpoints.
    throw new Error(data?.error?.message || data?.message || `Request failed (HTTP ${response.status})`);
  }
  return data;
}

// Teach: normalizing data at the UI boundary is easier than changing the old MySQL schema.
// Students may map SQL column names to this contract in their backend adapter.
function normalize(record) {
  return {
    id: Number(record.id), name: String(record.name || ''),
    category: String(record.category || 'Unassigned'),
    depot: String(record.depot || 'Main depot'),
    dailyRate: Number(record.dailyRate ?? 0),
    status: record.status === 'unavailable' ? 'unavailable' : 'available'
  };
}

function showToast(message, isError = false) {
  const toast = byId('toast');
  toast.textContent = message; // textContent prevents HTML/script injection.
  toast.classList.toggle('error', isError);
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4000);
}

// Teach: rendering does not mutate inventory, it only reads it and paints DOM elements.
function td(text, className = '') {
  const el = document.createElement('td');
  el.textContent = String(text);
  if (className) el.className = className;
  return el;
}
function render() {
  const term = byId('search').value.trim().toLowerCase();
  const status = byId('status-filter').value;
  const visible = inventory.filter((item) =>
    `${item.name} ${item.category} ${item.depot}`.toLowerCase().includes(term) &&
    (status === 'all' || item.status === status));

  byId('total-stat').textContent = inventory.length;
  byId('available-stat').textContent = inventory.filter((item) => item.status === 'available').length;
  byId('unavailable-stat').textContent = inventory.filter((item) => item.status !== 'available').length;
  byId('result-count').textContent = `Showing ${visible.length} of ${inventory.length} items`;
  byId('empty-state').hidden = visible.length !== 0;
  rowsElement.replaceChildren();

  for (const item of visible) {
    const tr = document.createElement('tr');
    const equipment = document.createElement('td');
    const title = document.createElement('strong'); title.textContent = item.name;
    const ref = document.createElement('span'); ref.textContent = `Item #${item.id}`;
    equipment.append(title, ref); tr.append(equipment);
    tr.append(td(item.category), td(item.depot), td(new Intl.NumberFormat('sv-SE', { style:'currency', currency:'SEK', maximumFractionDigits: 2 }).format(item.dailyRate)));
    const stateCell = document.createElement('td');
    const state = document.createElement('span'); state.className = `badge-status ${item.status}`;
    state.textContent = item.status === 'available' ? 'Available' : 'Unavailable';
    stateCell.append(state); tr.append(stateCell);
    const actionCell = document.createElement('td'); actionCell.className = 'right';
    const actionWrap = document.createElement('div'); actionWrap.className = 'row-actions';
    const edit = document.createElement('button'); edit.className = 'icon-btn'; edit.type = 'button'; edit.textContent = 'Edit'; edit.setAttribute('aria-label', `Edit ${item.name}`);
    edit.addEventListener('click', () => openEditor(item));
    const remove = document.createElement('button'); remove.className = 'icon-btn danger'; remove.type = 'button'; remove.textContent = 'Delete'; remove.setAttribute('aria-label', `Delete ${item.name}`);
    remove.addEventListener('click', () => deleteItem(item));
    actionWrap.append(edit, remove); actionCell.append(actionWrap); tr.append(actionCell);
    rowsElement.append(tr);
  }
}

async function loadInventory() {
  try {
    const data = await request(API);
    // The contract is an array of items; this tells students what their GET must return.
    if (!Array.isArray(data)) throw new Error('GET /api/equipment must return a JSON array.');
    inventory = data.map(normalize);
    const health = byId('health-status'); health.classList.remove('offline'); health.textContent = 'API connected';
    render();
  } catch (error) {
    const health = byId('health-status'); health.classList.add('offline'); health.textContent = 'API unavailable';
    showToast(error.message, true);
    byId('result-count').textContent = 'Connection failed';
  }
}
// NordicRent change: category and depot are dropdowns filled from
// GET /api/categories and GET /api/depots, so only names the API knows can be chosen.
function fillSelect(select, records) {
  select.length = 1; // keep the first "Choose …" option
  for (const record of records) {
    const option = document.createElement('option');
    option.value = record.name;
    option.textContent = record.name; // textContent prevents HTML/script injection.
    select.append(option);
  }
}
async function loadOptions() {
  try {
    const [categories, depots] = await Promise.all([request('/api/categories'), request('/api/depots')]);
    fillSelect(byId('category'), categories);
    fillSelect(byId('depot'), depots);
  } catch (error) {
    showToast(`Could not load categories and depots: ${error.message}`, true);
  }
}
function openEditor(item = null) {
  editingId = item ? item.id : null;
  form.reset(); byId('form-error').hidden = true;
  byId('dialog-title').textContent = item ? 'Edit equipment' : 'Add equipment';
  byId('save-btn').textContent = item ? 'Save changes' : 'Create equipment';
  if (item) for (const key of ['name', 'category', 'depot', 'dailyRate', 'status']) form.elements[key].value = item[key];
  dialog.showModal(); byId('name').focus();
}
async function submitForm(event) {
  event.preventDefault();
  const input = {
    name: form.elements.name.value.trim(), category: form.elements.category.value.trim(),
    depot: form.elements.depot.value.trim(), dailyRate: Number(form.elements.dailyRate.value),
    status: form.elements.status.value
  };
  // UX checks are helpful, but the backend MUST independently validate everything.
  if (input.name.length < 2 || input.category.length < 2 || input.depot.length < 2 || !Number.isFinite(input.dailyRate) || input.dailyRate <= 0) {
    byId('form-error').textContent = 'Enter a valid name, category, depot and a daily rate above zero.';
    byId('form-error').hidden = false; return;
  }
  const save = byId('save-btn'); save.disabled = true;
  try {
    const modifying = editingId !== null;
    const url = modifying ? `${API}/${editingId}` : API;
    await request(url, { method: modifying ? 'PUT' : 'POST', body: JSON.stringify(input) });
    dialog.close(); await loadInventory();
    showToast(modifying ? 'Equipment updated.' : 'Equipment created.');
  } catch (error) {
    byId('form-error').textContent = error.message; byId('form-error').hidden = false;
  } finally { save.disabled = false; }
}
async function deleteItem(item) {
  if (!window.confirm(`Delete "${item.name}"? A booked item may be protected by your API.`)) return;
  try {
    await request(`${API}/${item.id}`, { method: 'DELETE' });
    await loadInventory(); showToast('Equipment removed.');
  } catch (error) { showToast(error.message, true); }
}

// The handlers are registered only after the DOM is ready because the script uses defer.
byId('add-btn').addEventListener('click', () => openEditor());
byId('refresh-btn').addEventListener('click', loadOptions);
byId('refresh-btn').addEventListener('click', loadInventory);
byId('search').addEventListener('input', render);
byId('status-filter').addEventListener('change', render);
byId('close-dialog').addEventListener('click', () => dialog.close());
byId('cancel-dialog').addEventListener('click', () => dialog.close());
form.addEventListener('submit', submitForm);
loadOptions();
loadInventory();
