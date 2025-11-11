// --- Formatting helpers ---
const usd = (n) => new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(n || 0);
const fmtDate = (d) => d.toLocaleDateString('en-US', { year:'numeric', month:'short', day:'numeric' });

let amortizationChart;

// --- Core math ---
const monthlyPayment = (P, i, n) => (i === 0 ? P / n : (P * i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1));

const buildSchedule = (P, annualRate, years, startDate) => {
  const i = annualRate / 12;
  const n = years * 12;
  const m = monthlyPayment(P, i, n);

  let bal = P, totalInt = 0;
  const start = startDate ? new Date(startDate) : new Date();
  const rows = [];

  for (let k = 1; k <= n; k++) {
    const interest = bal * i;
    let principal = m - interest;
    let payment = m;
    let nextBal = bal - principal;

    if (k === n) {
      principal = bal;
      payment = principal + interest;
      nextBal = 0;
    }

    rows.push({
      idx: k,
      date: fmtDate(start),
      payment, interest, principal, balance: nextBal
    });

    totalInt += interest;
    bal = nextBal;
    start.setMonth(start.getMonth() + 1);
  }

  return { m, totalInt, totalCost: P + totalInt, rows };
};

// --- Chart ---
const renderChart = (rows) => {
  const ctx = document.getElementById('amortizationChart').getContext('2d');
  const labels = rows.map(r => r.idx);
  const principal = rows.map(r => r.principal);
  const interest = rows.map(r => r.interest);
  const dates = rows.map(r => r.date);

  if (amortizationChart) amortizationChart.destroy();

  const root = getComputedStyle(document.documentElement);
  const primary = root.getPropertyValue('--primary-color').trim();
  const secondary = root.getPropertyValue('--secondary-color').trim();
  const lightText = root.getPropertyValue('--light-text').trim();
  const border = root.getPropertyValue('--border-color').trim();

  amortizationChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: 'Principal (per payment)',
          data: principal,
          borderColor: primary,
          backgroundColor: 'rgba(77,182,172,0.15)',
          fill: true,
          tension: 0.25,
          pointRadius: 0
        },
        {
          label: 'Interest (per payment)',
          data: interest,
          borderColor: secondary,
          backgroundColor: 'rgba(165,214,167,0.15)',
          fill: true,
          tension: 0.25,
          pointRadius: 0
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { labels: { color: lightText } },
        tooltip: {
          callbacks: {
            title: (items) => {
              const i = items[0].dataIndex;
              return `Payment ${labels[i]} — ${dates[i]}`;
            },
            label: (ctx) => `${ctx.dataset.label}: ${usd(ctx.parsed.y)}`
          }
        },
        decimation: { enabled: true, algorithm: 'lttb', samples: 200 }
      },
      scales: {
        x: {
          title: { display: true, text: 'Payment Number', color: lightText },
          ticks: { color: lightText, autoSkip: true, maxTicksLimit: 20 },
          grid: { color: border }
        },
        y: {
          title: { display: true, text: 'Amount per Payment ($)', color: lightText },
          ticks: { color: lightText, callback: (v) => '$' + Number(v).toLocaleString() },
          grid: { color: border }
        }
      }
    }
  });
};

// --- UI ---
const showError = (msg) => {
  const el = document.getElementById('error-message');
  el.textContent = msg;
  el.style.display = 'block';
  document.getElementById('results-kpis').style.display = 'none';
  document.getElementById('table-card').style.display = 'none';
  if (amortizationChart) amortizationChart.destroy();
};

const clearError = () => document.getElementById('error-message').style.display = 'none';

const handleCalc = (e) => {
  e.preventDefault();

  const P = parseFloat(document.getElementById('loan-amount').value);
  const r = parseFloat(document.getElementById('interest-rate').value);
  const y = parseInt(document.getElementById('loan-term').value, 10);
  const sd = document.getElementById('start-date').value;
  if (!(P > 0)) return showError('Enter a valid loan amount.');
  if (!(r >= 0)) return showError('Enter a valid annual rate (0% or more).');
  if (!(y > 0 && y <= 100)) return showError('Enter a term between 1 and 100 years.');

  const res = buildSchedule(P, r/100, y, sd ? new Date(sd) : null);
  clearError();

  // KPIs
  document.getElementById('monthly-payment-display').textContent = usd(res.m);
  document.getElementById('total-interest-display').textContent = usd(res.totalInt);
  document.getElementById('total-cost-display').textContent = usd(res.totalCost);
  document.getElementById('results-kpis').style.display = 'grid';

  // Table
  const tbody = document.querySelector('#amortization-table tbody');
  tbody.innerHTML = '';
  res.rows.forEach(row => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${row.idx}</td>
      <td>${row.date}</td>
      <td>${usd(row.payment)}</td>
      <td>${usd(row.interest)}</td>
      <td>${usd(row.principal)}</td>
      <td>${usd(row.balance)}</td>`;
    tbody.appendChild(tr);
  });
  document.getElementById('table-card').style.display = 'block';

  // Chart
  renderChart(res.rows);
};

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('amortization-form').addEventListener('submit', handleCalc);

  // Sidebar toggles (unchanged behavior)
  const hamburgerBtn = document.getElementById('hamburger-btn');
  const sidebar = document.getElementById('sidebar');
  const closeSidebarBtn = document.getElementById('close-sidebar');
  const toggleSidebar = () => sidebar.classList.toggle('open');
  hamburgerBtn.addEventListener('click', toggleSidebar);
  closeSidebarBtn.addEventListener('click', toggleSidebar);

  // Initial run
  document.getElementById('amortization-form').requestSubmit();
});
