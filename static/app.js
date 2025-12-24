// ===== 画質を上げる（ギザギザ防止） =====
Chart.defaults.devicePixelRatio = Math.max(window.devicePixelRatio || 1, 2);

let pieChart = null;

/* 小数1桁表示 */
function fmt1(x) {
  return (Math.round(x * 10) / 10).toFixed(1);
}

/* 入力値取得 */
function getPayload() {
  return {
    machine: document.getElementById("machine").value,
    total_games: document.getElementById("total_games").value,
    big_count: document.getElementById("big_count").value,
    reg_count: document.getElementById("reg_count").value,
  };
}

/* デバイス幅でラベル表示を調整 */
function pieLabelFontSize(chart) {
  const w = chart?.width || window.innerWidth;
  if (w <= 360) return 11;
  if (w <= 420) return 12;
  if (w <= 520) return 14;
  return 16;
}

/* 計算 */
async function calc() {
  const payload = getPayload();

  const res = await fetch("/api/calc", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  const data = await res.json();

  if (!data.ok || !data.ready) {
    document.getElementById("resultArea").style.display = "none";
    return;
  }

  /* ===== 表示 ===== */
  document.getElementById("resultArea").style.display = "block";
  document.getElementById("mostSetting").textContent = `設定${data.most_likely_setting}`;
  document.getElementById("mostPercent").textContent = fmt1(data.most_likely_percent);
  document.getElementById("expectedSetting").textContent = fmt1(data.expected_setting);


  /* ===== 設定割合 ===== */
  const keys = Object.keys(data.result).map(Number).sort((a, b) => a - b);
  const labels = keys.map(k => `設定${k}`);
  const values = keys.map(k => data.result[String(k)]);

  /* ===== 最大の扇形 ===== */
  let maxIdx = 0;
  for (let i = 1; i < values.length; i++) {
    if (values[i] > values[maxIdx]) maxIdx = i;
  }
  const maxSetting = keys[maxIdx];

  /* ===== 円グラフ ===== */
  const pieCtx = document.getElementById("pieChart");

  const pieDataset = {
    data: values,
    backgroundColor: [
  "#334155",
  "#475569",
  "#64748b",
  "#60a5fa",
  "#3b82f6",
  "#2563eb"
],


    borderWidth: 0,
    offset: (ctx) => (ctx.dataIndex === maxIdx ? 18 : 0),
  };

  const pieOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: false,
    layout: { padding: 0 },
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: { label: (ctx) => `${ctx.label}: ${ctx.parsed.toFixed(1)}%` }
      },
      datalabels: {
        color: "#ffffff",
        textStrokeColor: "transparent",
        textStrokeWidth: 0,
        font: (ctx) => {
          const size = pieLabelFontSize(ctx.chart);
          return { weight: "800", size };
        },
        formatter: (value, ctx) => {
          const label = ctx.chart.data.labels[ctx.dataIndex];
          return `${label}\n${value.toFixed(1)}%`;
        },
        display: (ctx) => (ctx.dataset.data[ctx.dataIndex] >= 10),
        clamp: true,
      }
    }
  };

  if (!pieChart) {
    pieChart = new Chart(pieCtx, {
      type: "pie",
      data: { labels, datasets: [pieDataset] },
      options: pieOptions,
      plugins: [ChartDataLabels]
    });
  } else {
    pieChart.data.labels = labels;
    pieChart.data.datasets[0].data = values;
    pieChart.data.datasets[0].offset = (ctx) => (ctx.dataIndex === maxIdx ? 18 : 0);
    pieChart.options.plugins.datalabels.font = (ctx) => {
      const size = pieLabelFontSize(ctx.chart);
      return { weight: "800", size };
    };
    pieChart.update();
  }

  /* ===== 円グラフ下の設定一覧 ===== */
  const ul = document.getElementById("listArea");
  ul.innerHTML = "";

  keys.forEach(k => {
    const p = data.result[String(k)];
    const li = document.createElement("li");
    li.textContent = `設定${k}：${fmt1(p)}%`;

    if (p < 0.1) li.classList.add("zero");
    if (k === maxSetting) li.classList.add("high");

    ul.appendChild(li);
  });
}

/* ===== 入力イベント（リアルタイム + デバウンス） ===== */
let timer = null;

function scheduleCalc() {
  clearTimeout(timer);
  timer = setTimeout(() => {
    calc().catch(console.error);
  }, 200);
}

["machine", "total_games", "big_count", "reg_count"].forEach(id => {
  const el = document.getElementById(id);
  el.addEventListener("input", scheduleCalc);
  el.addEventListener("change", scheduleCalc);
});

// 初回
scheduleCalc();
