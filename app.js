'use strict';

/* ---------- Einstellungen (hier kannst du Währung & Kategorien ändern) ---------- */
const STORAGE_KEY = 'expensetrack.v1';
const CURRENCY = 'CHF';        // z. B. 'EUR' oder 'USD'
const LOCALE = 'de-CH';        // z. B. 'de-DE'
const CATEGORIES = {
  expense: ['Wohnen', 'Lebensmittel', 'Mobilität', 'Freizeit', 'Gesundheit', 'Shopping', 'Abos', 'Sonstiges'],
  income: ['Gehalt', 'Nebenjob', 'Geschenk', 'Sonstiges']
};
const COLORS = ['#1f77b4', '#2ca089', '#e0a030', '#c8442e', '#8a5fbf', '#5b8def', '#e07aa0', '#7f8c8d'];

/* ---------- Hilfsfunktionen ---------- */
const $ = (id) => document.getElementById(id);
const money = new Intl.NumberFormat(LOCALE, { style: 'currency', currency: CURRENCY });
const today = () => new Date().toISOString().slice(0, 10);
const monthOf = (dateStr) => dateStr.slice(0, 7);

/* ---------- Daten laden & speichern (LocalStorage) ---------- */
function load() {
  try {
    const data = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (data && Array.isArray(data.tx)) return { tx: data.tx, budget: Number(data.budget) || 0 };
  } catch (e) { /* leer oder defekt: neu starten */ }
  return { tx: [], budget: 0 };
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    alert('Speichern im Browser ist nicht möglich (evtl. privater Modus oder Speicher voll).');
  }
}
let state = load();
let pieChart = null;
let barChart = null;

/* ---------- Kategorien-Auswahl ---------- */
function currentType() {
  return document.querySelector('input[name="type"]:checked').value;
}
function fillCategories() {
  const select = $('category');
  select.textContent = '';
  CATEGORIES[currentType()].forEach((name) => {
    const opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });
}

/* ---------- Berechnungen ---------- */
function txOfMonth(month) {
  return state.tx.filter((t) => monthOf(t.date) === month);
}
function sum(list, type) {
  return list.filter((t) => t.type === type).reduce((acc, t) => acc + t.amount, 0);
}
function lastMonths(month, count) {
  const [y, m] = month.split('-').map(Number);
  const result = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = new Date(y, m - 1 - i, 1);
    result.push(d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'));
  }
  return result;
}
function monthLabel(month, long) {
  const [y, m] = month.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(LOCALE, long ? { month: 'long', year: 'numeric' } : { month: 'short', year: '2-digit' });
}

/* ---------- Anzeige ---------- */
function render() {
  const month = $('month').value || today().slice(0, 7);
  const list = txOfMonth(month).sort((a, b) => b.date.localeCompare(a.date));
  const income = sum(list, 'income');
  const expense = sum(list, 'expense');
  const balance = income - expense;

  $('sumIncome').textContent = money.format(income);
  $('sumExpense').textContent = money.format(expense);
  const bal = $('sumBalance');
  bal.textContent = money.format(balance);
  bal.className = balance >= 0 ? 'income' : 'expense';

  renderBudget(month, expense);
  renderTable(list);
  renderCharts(month, list);
}

function renderBudget(month, spent) {
  const fill = $('gaugeFill');
  const budget = state.budget;
  $('budgetInput').value = budget || '';
  if (!budget) {
    $('budgetText').textContent = money.format(spent) + ' ausgegeben';
    $('budgetHint').textContent = 'Lege unten ein Monatsbudget fest, um deinen Fortschritt zu sehen.';
    fill.style.width = '0%';
    fill.className = 'gauge-fill';
    $('gauge').setAttribute('aria-valuenow', 0);
    return;
  }
  const pct = (spent / budget) * 100;
  $('budgetText').textContent = money.format(spent) + ' von ' + money.format(budget) + ' ausgegeben';
  fill.style.width = Math.min(pct, 100) + '%';
  fill.className = 'gauge-fill' + (pct >= 100 ? ' over' : pct >= 80 ? ' warn' : '');
  $('gauge').setAttribute('aria-valuenow', Math.round(Math.min(pct, 100)));
  const left = budget - spent;
  $('budgetHint').textContent = left >= 0
    ? 'Noch ' + money.format(left) + ' übrig im ' + monthLabel(month, true) + ' (' + Math.round(pct) + ' % verbraucht).'
    : 'Budget um ' + money.format(-left) + ' überschritten.';
}

function renderTable(list) {
  const body = $('txBody');
  body.textContent = '';
  list.forEach((t) => {
    const tr = document.createElement('tr');
    const cells = [
      new Date(t.date + 'T00:00:00').toLocaleDateString(LOCALE),
      t.category,
      t.note || '–'
    ];
    cells.forEach((text) => {
      const td = document.createElement('td');
      td.textContent = text;       // textContent verhindert, dass Eingaben als HTML ausgeführt werden
      tr.appendChild(td);
    });
    const amountTd = document.createElement('td');
    amountTd.className = 'num ' + t.type;
    amountTd.textContent = (t.type === 'expense' ? '− ' : '+ ') + money.format(t.amount);
    tr.appendChild(amountTd);

    const actionTd = document.createElement('td');
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'del';
    del.textContent = 'Löschen';
    del.addEventListener('click', () => removeTx(t.id));
    actionTd.appendChild(del);
    tr.appendChild(actionTd);
    body.appendChild(tr);
  });
  $('listEmpty').hidden = list.length > 0;
}

function renderCharts(month, list) {
  if (typeof Chart === 'undefined') return;   // z. B. wenn offline

  // Kreisdiagramm: Ausgaben nach Kategorie
  const byCat = {};
  list.filter((t) => t.type === 'expense').forEach((t) => {
    byCat[t.category] = (byCat[t.category] || 0) + t.amount;
  });
  const labels = Object.keys(byCat);
  $('pieEmpty').hidden = labels.length > 0;
  if (pieChart) pieChart.destroy();
  pieChart = new Chart($('pieChart'), {
    type: 'doughnut',
    data: { labels, datasets: [{ data: labels.map((l) => byCat[l]), backgroundColor: COLORS, borderWidth: 0 }] },
    options: {
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom' },
        tooltip: { callbacks: { label: (c) => ' ' + c.label + ': ' + money.format(c.parsed) } }
      }
    }
  });

  // Balkendiagramm: Einnahmen vs. Ausgaben der letzten 6 Monate
  const months = lastMonths(month, 6);
  if (barChart) barChart.destroy();
  barChart = new Chart($('barChart'), {
    type: 'bar',
    data: {
      labels: months.map((m) => monthLabel(m, false)),
      datasets: [
        { label: 'Einnahmen', data: months.map((m) => sum(txOfMonth(m), 'income')), backgroundColor: '#2ca089' },
        { label: 'Ausgaben', data: months.map((m) => sum(txOfMonth(m), 'expense')), backgroundColor: '#c8442e' }
      ]
    },
    options: {
      maintainAspectRatio: false,
      scales: { y: { beginAtZero: true } },
      plugins: {
        legend: { position: 'bottom' },
        tooltip: { callbacks: { label: (c) => ' ' + c.dataset.label + ': ' + money.format(c.parsed.y) } }
      }
    }
  });
}

/* ---------- Aktionen ---------- */
function addTx(e) {
  e.preventDefault();
  const amount = Math.round(parseFloat($('amount').value) * 100) / 100;
  const date = $('date').value;
  if (!Number.isFinite(amount) || amount <= 0 || !date) return;
  state.tx.push({
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    type: currentType(),
    amount,
    category: $('category').value,
    date,
    note: $('note').value.trim()
  });
  save();
  $('amount').value = '';
  $('note').value = '';
  $('month').value = monthOf(date);   // springt zum Monat der neuen Buchung
  render();
}

function removeTx(id) {
  if (!confirm('Diese Buchung wirklich löschen?')) return;
  state.tx = state.tx.filter((t) => t.id !== id);
  save();
  render();
}

function saveBudget(e) {
  e.preventDefault();
  const value = parseFloat($('budgetInput').value);
  state.budget = Number.isFinite(value) && value > 0 ? value : 0;
  save();
  render();
}

function loadDemo() {
  const month = $('month').value;
  const samples = [
    ['income', 3800, 'Gehalt', '01', 'Lohn'],
    ['expense', 1250, 'Wohnen', '02', 'Miete'],
    ['expense', 86.4, 'Lebensmittel', '05', 'Wocheneinkauf'],
    ['expense', 54, 'Mobilität', '07', 'Monatsabo ÖV'],
    ['expense', 39.9, 'Abos', '09', 'Streaming'],
    ['expense', 120, 'Freizeit', '12', 'Konzert'],
    ['expense', 73.2, 'Lebensmittel', '14', 'Einkauf'],
    ['expense', 210, 'Shopping', '18', 'Kleidung']
  ];
  samples.forEach(([type, amount, category, day, note]) => {
    state.tx.push({ id: 'demo' + Math.random().toString(36).slice(2, 8), type, amount, category, date: month + '-' + day, note });
  });
  if (!state.budget) state.budget = 2200;
  save();
  render();
}

/* ---------- CSV-Export ---------- */
function csvCell(value) {
  let s = String(value);
  if (/^[=+\-@]/.test(s)) s = "'" + s;          // schützt vor Formel-Ausführung in Excel
  return '"' + s.replace(/"/g, '""') + '"';
}
function exportCsv(list, filename) {
  const header = ['Datum', 'Art', 'Kategorie', 'Beschreibung', 'Betrag (' + CURRENCY + ')'];
  const rows = list
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((t) => [
      t.date,
      t.type === 'income' ? 'Einnahme' : 'Ausgabe',
      t.category,
      t.note,
      (t.type === 'income' ? '' : '-') + t.amount.toFixed(2).replace('.', ',')
    ].map(csvCell).join(';'));
  // BOM + Semikolon, damit Excel Umlaute und Spalten korrekt anzeigt
  const csv = '\uFEFF' + [header.map(csvCell).join(';')].concat(rows).join('\r\n');
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---------- Start ---------- */
function init() {
  $('month').value = today().slice(0, 7);
  $('date').value = today();
  fillCategories();
  document.querySelectorAll('input[name="type"]').forEach((r) => r.addEventListener('change', fillCategories));
  $('txForm').addEventListener('submit', addTx);
  $('budgetForm').addEventListener('submit', saveBudget);
  $('month').addEventListener('change', render);
  $('demoBtn').addEventListener('click', loadDemo);
  $('exportMonth').addEventListener('click', () => {
    const m = $('month').value;
    exportCsv(txOfMonth(m), 'expensetrack-' + m + '.csv');
  });
  $('exportAll').addEventListener('click', () => exportCsv(state.tx, 'expensetrack-alle.csv'));
  render();
}
init();
