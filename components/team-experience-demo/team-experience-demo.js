/**
 * Team Experience Demo — record → analyze → plan → practice
 * Mount: [data-team-experience-demo] with slots [data-ted-slot]
 */
(function (global) {
  "use strict";

  var GREEN = "#4fa000";
  var ORANGE = "#E8873A";
  var BLUE = "#3A7BD5";
  var PHYSICAL_AXES = [
    "走力",
    "ジャンプ力",
    "敏捷性",
    "持久力",
    "柔軟性",
    "上半身筋力",
    "下半身筋力",
  ];
  /* ジャンプ力(index1)・下半身筋力(index6)を弱く */
  var PHYSICAL_VALUES = [4.1, 2.0, 3.6, 3.5, 3.2, 4.0, 2.1];

  var VIDEOS = {
    care: {
      src: "/assets/demo-videos/worlds-greatest-stretch.mp4",
      title: "ワールドグレイテストストレッチ",
      caption: "届いたメニューのうち、1種目だけ紹介しています。",
    },
    physical: {
      src: "/assets/demo-videos/drop-jump.mp4",
      title: "ドロップジャンプ",
      caption: "届いたメニューのうち、1種目だけ紹介しています。",
    },
  };

  var PRACTICE_RISK_LINE = 7;

  function seededNoise(seed) {
    var x = Math.sin(seed * 12.9898) * 43758.5453;
    return x - Math.floor(x);
  }

  function buildSeries(base, amp, seed, days) {
    var out = [];
    var i;
    for (i = 0; i < days; i += 1) {
      var n = seededNoise(seed + i * 1.7);
      var v = base + (n - 0.5) * amp * 2 + Math.sin(i / 3.1 + seed) * amp * 0.3;
      out.push(Math.max(1, Math.min(10, Math.round(v * 10) / 10)));
    }
    return out;
  }

  /** 右半分から endBase 方向へ寄せる（体調悪化の見た目用） */
  function buildWorseningSeries(startBase, endBase, amp, seed, days) {
    var out = [];
    var i;
    for (i = 0; i < days; i += 1) {
      var t = days <= 1 ? 1 : i / (days - 1);
      var blend = t < 0.45 ? 0 : (t - 0.45) / 0.55;
      var base = startBase + (endBase - startBase) * blend;
      var n = seededNoise(seed + i * 1.7);
      var v = base + (n - 0.5) * amp * (1 - blend * 0.35);
      out.push(Math.max(1, Math.min(10, Math.round(v * 10) / 10)));
    }
    return out;
  }

  function dayLabels(n) {
    var out = [];
    var now = new Date();
    var i;
    for (i = n - 1; i >= 0; i -= 1) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
      out.push(d.getMonth() + 1 + "/" + d.getDate());
    }
    return out;
  }

  function createEl(tag, attrs, children) {
    var node = document.createElement(tag);
    var key;
    if (attrs) {
      for (key in attrs) {
        if (!Object.prototype.hasOwnProperty.call(attrs, key)) continue;
        if (key === "className") node.className = attrs[key];
        else if (attrs[key] === false || attrs[key] == null) continue;
        else node.setAttribute(key, String(attrs[key]));
      }
    }
    if (typeof children === "string") node.textContent = children;
    else if (Array.isArray(children)) {
      children.forEach(function (child) {
        if (child) node.appendChild(child);
      });
    } else if (children) node.appendChild(children);
    return node;
  }

  function scrollToEl(el) {
    if (!el) return;
    var top = el.getBoundingClientRect().top + window.pageYOffset - 72;
    window.scrollTo({ top: top, behavior: "smooth" });
  }

  function drawRiskLine(ctx, pad, plotW, y, label) {
    ctx.save();
    ctx.strokeStyle = "#ef4444";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(pad.l + plotW, y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#ef4444";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText(label, pad.l + plotW - 2, y - 3);
    ctx.restore();
  }

  function drawLineChart(canvas, labels, seriesList, riskY) {
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var cssW = canvas.clientWidth || 320;
    var cssH = canvas.clientHeight || 240;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    var pad = { t: 18, r: 12, b: 28, l: 28 };
    var plotW = cssW - pad.l - pad.r;
    var plotH = cssH - pad.t - pad.b;
    var minY = 1;
    var maxY = 10;
    var n = labels.length;

    function xAt(i) {
      return n <= 1 ? pad.l : pad.l + (plotW * i) / (n - 1);
    }
    function yAt(v) {
      return pad.t + plotH * (1 - (v - minY) / (maxY - minY));
    }

    var g;
    for (g = 2; g <= 10; g += 2) {
      var gy = yAt(g);
      ctx.strokeStyle = "#e2e6e0";
      ctx.beginPath();
      ctx.moveTo(pad.l, gy);
      ctx.lineTo(pad.l + plotW, gy);
      ctx.stroke();
      ctx.fillStyle = "#8a928a";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(String(g), pad.l - 6, gy);
    }

    if (typeof riskY === "number") {
      drawRiskLine(ctx, pad, plotW, yAt(riskY), "怪我リスク水準");
    }

    ctx.fillStyle = "#8a928a";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    labels.forEach(function (lab, i) {
      if (i % 2 !== 0 && i !== n - 1) return;
      ctx.fillText(lab, xAt(i), pad.t + plotH + 8);
    });

    seriesList.forEach(function (series) {
      ctx.beginPath();
      ctx.strokeStyle = series.color;
      ctx.lineWidth = 2;
      series.data.forEach(function (v, i) {
        var x = xAt(i);
        var y = yAt(v);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.stroke();
      series.data.forEach(function (v, i) {
        ctx.beginPath();
        ctx.fillStyle = series.color;
        ctx.arc(xAt(i), yAt(v), i === n - 1 ? 3.5 : 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
    });
  }

  function drawComboChart(canvas, labels, bars, line, riskY) {
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var cssW = canvas.clientWidth || 320;
    var cssH = canvas.clientHeight || 240;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    var pad = { t: 18, r: 12, b: 28, l: 32 };
    var plotW = cssW - pad.l - pad.r;
    var plotH = cssH - pad.t - pad.b;
    var n = labels.length;
    var maxBar = 120;

    function barX(i) {
      return pad.l + (plotW / n) * i + (plotW / n) * 0.18;
    }
    function barW() {
      return (plotW / n) * 0.64;
    }
    function yBar(v) {
      return pad.t + plotH * (1 - v / maxBar);
    }
    function yLine(v) {
      return pad.t + plotH * (1 - (v - 1) / 9);
    }

    [0, 40, 80, 120].forEach(function (v) {
      var gy = yBar(v);
      ctx.strokeStyle = "#e2e6e0";
      ctx.beginPath();
      ctx.moveTo(pad.l, gy);
      ctx.lineTo(pad.l + plotW, gy);
      ctx.stroke();
      ctx.fillStyle = "#8a928a";
      ctx.font = "10px sans-serif";
      ctx.textAlign = "right";
      ctx.textBaseline = "middle";
      ctx.fillText(String(v), pad.l - 6, gy);
    });

    bars.forEach(function (v, i) {
      ctx.fillStyle = "rgba(79, 160, 0, 0.35)";
      ctx.fillRect(barX(i), yBar(v), barW(), pad.t + plotH - yBar(v));
    });

    if (typeof riskY === "number") {
      drawRiskLine(ctx, pad, plotW, yLine(riskY), "怪我リスク水準");
    }

    ctx.beginPath();
    ctx.strokeStyle = ORANGE;
    ctx.lineWidth = 2;
    line.forEach(function (v, i) {
      var x = barX(i) + barW() / 2;
      var y = yLine(v);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
    line.forEach(function (v, i) {
      ctx.beginPath();
      ctx.fillStyle = ORANGE;
      ctx.arc(barX(i) + barW() / 2, yLine(v), i === n - 1 ? 3.5 : 2.4, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#8a928a";
    ctx.font = "10px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    labels.forEach(function (lab, i) {
      if (i % 2 !== 0 && i !== n - 1) return;
      ctx.fillText(lab, barX(i) + barW() / 2, pad.t + plotH + 8);
    });
  }

  function drawRadar(canvas, values) {
    var ctx = canvas.getContext("2d");
    var dpr = window.devicePixelRatio || 1;
    var cssW = canvas.clientWidth || 320;
    var cssH = canvas.clientHeight || 240;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);

    var cx = cssW / 2;
    var cy = cssH / 2 + 4;
    var radius = Math.min(cssW, cssH) * 0.3;
    var n = PHYSICAL_AXES.length;
    var maxV = 5;

    function ang(i) {
      return -Math.PI / 2 + (Math.PI * 2 * i) / n;
    }
    function pt(i, v) {
      var a = ang(i);
      var rr = radius * (v / maxV);
      return { x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr };
    }

    var r;
    for (r = 1; r <= 5; r += 1) {
      ctx.beginPath();
      PHYSICAL_AXES.forEach(function (_, i) {
        var p = pt(i, r);
        if (i === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.closePath();
      ctx.strokeStyle = "#d8ddd6";
      ctx.stroke();
    }

    ctx.beginPath();
    values.forEach(function (v, i) {
      var p = pt(i, v);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    });
    ctx.closePath();
    ctx.fillStyle = "rgba(79, 160, 0, 0.28)";
    ctx.fill();
    ctx.strokeStyle = GREEN;
    ctx.lineWidth = 2;
    ctx.stroke();

    values.forEach(function (v, i) {
      var p = pt(i, v);
      ctx.beginPath();
      ctx.fillStyle = GREEN;
      ctx.arc(p.x, p.y, 3, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = "#8a928a";
    ctx.font = "10px sans-serif";
    ctx.textBaseline = "middle";
    PHYSICAL_AXES.forEach(function (lab, i) {
      var a = ang(i);
      var lx = cx + Math.cos(a) * (radius + 18);
      var ly = cy + Math.sin(a) * (radius + 18);
      if (Math.cos(a) > 0.35) ctx.textAlign = "left";
      else if (Math.cos(a) < -0.35) ctx.textAlign = "right";
      else ctx.textAlign = "center";
      ctx.fillText(lab, lx, ly);
    });
  }

  function makeFixedRows(pairs) {
    var list = createEl("ul", { className: "team-experience-demo__rows" });
    pairs.forEach(function (pair) {
      list.appendChild(
        createEl("li", null, [
          document.createTextNode(pair[0]),
          createEl("span", null, pair[1]),
        ])
      );
    });
    return list;
  }

  function makeLegend(items) {
    var list = createEl("ul", { className: "team-experience-demo__legend" });
    items.forEach(function (item) {
      list.appendChild(
        createEl("li", null, [
          createEl("span", { className: "team-experience-demo__swatch", style: "background:" + item[0] }),
          document.createTextNode(item[1]),
        ])
      );
    });
    return list;
  }

  function makeChartBlock(id, legendItems) {
    var block = createEl("div", {
      className: "team-experience-demo__chart-block is-hidden",
      "data-ted-chart": id,
    });
    if (legendItems) block.appendChild(makeLegend(legendItems));
    var wrap = createEl("div", { className: "team-experience-demo__chart-wrap" });
    var canvas = createEl("canvas", { "aria-label": "分析グラフ" });
    wrap.appendChild(canvas);
    block.appendChild(wrap);
    return { block: block, canvas: canvas };
  }

  function render(root) {
    var slotRecord = root.querySelector('[data-ted-slot="record"]');
    var slotAnalyze = root.querySelector('[data-ted-slot="analyze"]');
    var slotPlan = root.querySelector('[data-ted-slot="plan"]');
    var slotPractice = root.querySelector('[data-ted-slot="practice"]');
    if (!slotRecord || !slotAnalyze || !slotPlan || !slotPractice) return;

    var state = {
      tab: "morning",
      submitted: false,
      route: null,
      drawn: { morning: false, practice: false, physical: false },
    };

    var FIXED = {
      morning: { mood: 2, fatigue: 9, sleep: 3, appetite: 3 },
      practice: { minutes: 95, hardness: 9 },
      physical: PHYSICAL_VALUES.slice(),
    };

    var labels14 = dayLabels(14);
    /* 右半分から悪化 → 最終日は固定の悪い値 */
    var morningFatigue = buildWorseningSeries(5.2, 8.2, 0.9, 11, 13).concat([FIXED.morning.fatigue]);
    var morningSleep = buildWorseningSeries(6.8, 3.4, 0.8, 29, 13).concat([FIXED.morning.sleep]);
    var morningMood = buildWorseningSeries(6.5, 2.8, 0.85, 47, 13).concat([FIXED.morning.mood]);
    var practiceMinutes = buildWorseningSeries(55, 90, 8, 63, 13).map(function (v) {
      return Math.round(v);
    });
    practiceMinutes.push(FIXED.practice.minutes);
    var practiceHardness = buildWorseningSeries(4.2, 8.0, 0.7, 71, 13).concat([FIXED.practice.hardness]);

    /* ---- Record ---- */
    var recordPanel = createEl("div", { className: "team-experience-demo__panel" });
    recordPanel.appendChild(
      createEl(
        "p",
        { className: "team-experience-demo__note" },
        "デモ用の固定データです。本番では自分で数値を動かせます。"
      )
    );

    var tabs = createEl("div", { className: "team-experience-demo__tabs", role: "tablist" });
    var tabDefs = [
      { id: "morning", label: "朝の体調管理" },
      { id: "practice", label: "練習後の振り返り" },
      { id: "physical", label: "フィジカルテスト" },
    ];
    var tabButtons = {};
    var forms = {};

    tabDefs.forEach(function (def) {
      var btn = createEl(
        "button",
        {
          type: "button",
          className: "team-experience-demo__tab",
          role: "tab",
          "aria-selected": def.id === state.tab ? "true" : "false",
        },
        def.label
      );
      btn.addEventListener("click", function () {
        setTab(def.id);
      });
      tabButtons[def.id] = btn;
      tabs.appendChild(btn);
    });
    recordPanel.appendChild(tabs);

    var morningForm = createEl("div", { className: "team-experience-demo__form" });
    morningForm.appendChild(
      createEl("div", { className: "team-experience-demo__risk" }, "例）調子が悪く、怪我リスクが高めの状態")
    );
    morningForm.appendChild(
      makeFixedRows([
        ["気分（1=悪い〜10=良い）", String(FIXED.morning.mood)],
        ["疲労度（1=軽い〜10=強い）", String(FIXED.morning.fatigue)],
        ["睡眠の質", String(FIXED.morning.sleep)],
        ["食欲", String(FIXED.morning.appetite)],
      ])
    );
    forms.morning = morningForm;

    var practiceForm = createEl("div", { className: "team-experience-demo__form is-hidden" });
    practiceForm.appendChild(
      createEl("div", { className: "team-experience-demo__risk" }, "例）練習がきつく、回復が追いついていない状態")
    );
    practiceForm.appendChild(
      makeFixedRows([
        ["練習時間（分）", String(FIXED.practice.minutes)],
        ["主観的きつさ", String(FIXED.practice.hardness)],
      ])
    );
    forms.practice = practiceForm;

    var physicalForm = createEl("div", { className: "team-experience-demo__form is-hidden" });
    physicalForm.appendChild(
      createEl("div", { className: "team-experience-demo__risk" }, "例）ジャンプ力・下半身筋力が弱い結果")
    );
    physicalForm.appendChild(
      makeFixedRows(
        PHYSICAL_AXES.map(function (lab, idx) {
          return [lab, String(FIXED.physical[idx])];
        })
      )
    );
    forms.physical = physicalForm;

    recordPanel.appendChild(morningForm);
    recordPanel.appendChild(practiceForm);
    recordPanel.appendChild(physicalForm);

    var submitBtn = createEl("button", { type: "button", className: "team-experience-demo__submit" }, "記録する");
    submitBtn.addEventListener("click", onSubmit);
    recordPanel.appendChild(submitBtn);

    slotRecord.innerHTML = "";
    slotRecord.appendChild(recordPanel);

    /* ---- Analyze ---- */
    var analyzePanel = createEl("div", { className: "team-experience-demo__panel" });
    analyzePanel.appendChild(
      createEl("p", { className: "team-experience-demo__note" }, "「記録する」を押すと、グラフが表示されます。")
    );

    var empty = createEl(
      "div",
      { className: "team-experience-demo__chart-empty" },
      "まだグラフはありません。上で「記録する」を押してください。"
    );
    var morningChart = makeChartBlock("morning", [
      [ORANGE, "疲労度"],
      [BLUE, "睡眠"],
      [GREEN, "気分"],
    ]);
    var practiceChart = makeChartBlock("practice", [
      ["rgba(79,160,0,0.45)", "練習時間"],
      [ORANGE, "主観的きつさ"],
      ["#ef4444", "怪我リスク水準"],
    ]);
    var physicalChart = makeChartBlock("physical", null);
    var riskAlert = createEl("div", { className: "team-experience-demo__risk-alert is-hidden" });
    var analyzeCopy = createEl("p", { className: "team-experience-demo__analyze-copy is-hidden" });

    analyzePanel.appendChild(empty);
    analyzePanel.appendChild(morningChart.block);
    analyzePanel.appendChild(practiceChart.block);
    analyzePanel.appendChild(physicalChart.block);
    analyzePanel.appendChild(riskAlert);
    analyzePanel.appendChild(analyzeCopy);
    slotAnalyze.innerHTML = "";
    slotAnalyze.appendChild(analyzePanel);

    /* ---- Plan ---- */
    var planPanel = createEl("div", { className: "team-experience-demo__panel" });
    var planEmpty = createEl(
      "div",
      { className: "team-experience-demo__plan-empty" },
      "分析のあとに、専用メニューが届きます。"
    );
    var menuShell = createEl("div", { className: "team-experience-demo__menu", "aria-live": "polite" });
    var folderTitle = createEl("p", { className: "team-experience-demo__folder-title" }, "あなた専用メニュー");
    var folderIcon = createEl("div", { className: "team-experience-demo__folder-icon", "aria-hidden": "true" });
    folderIcon.appendChild(createEl("span", { className: "team-experience-demo__folder-tab" }));
    folderIcon.appendChild(createEl("span", { className: "team-experience-demo__folder-body" }));
    var openBtn = createEl("button", { type: "button", className: "team-experience-demo__open-btn", disabled: "disabled" }, "開いてみる");
    openBtn.addEventListener("click", onOpenMenu);
    menuShell.appendChild(folderTitle);
    menuShell.appendChild(folderIcon);
    menuShell.appendChild(openBtn);
    planPanel.appendChild(planEmpty);
    planPanel.appendChild(menuShell);
    slotPlan.innerHTML = "";
    slotPlan.appendChild(planPanel);

    /* ---- Practice ---- */
    var practicePanel = createEl("div", { className: "team-experience-demo__panel" });
    practicePanel.appendChild(
      createEl("p", { className: "team-experience-demo__note" }, "メニューを開くと、実践動画が見られます。")
    );
    var videoTitle = createEl("p", { className: "team-experience-demo__video-title" }, "メニュー動画");
    var videoCaption = createEl("p", { className: "team-experience-demo__video-caption" }, "「開いてみる」のあとに再生できます。");
    var videoBtn = createEl("button", {
      type: "button",
      className: "team-experience-demo__video-frame",
      "aria-label": "動画を再生",
      disabled: "disabled",
    });
    videoBtn.appendChild(createEl("span", { className: "team-experience-demo__play", "aria-hidden": "true" }));
    videoBtn.addEventListener("click", function () {
      var meta = state.route === "physical" ? VIDEOS.physical : VIDEOS.care;
      if (!meta || videoBtn.querySelector("video")) return;
      var video = document.createElement("video");
      video.setAttribute("controls", "controls");
      video.setAttribute("playsinline", "playsinline");
      video.preload = "metadata";
      video.src = meta.src;
      videoBtn.appendChild(video);
      videoBtn.classList.add("is-playing");
      video.play();
    });
    practicePanel.appendChild(videoBtn);
    practicePanel.appendChild(videoTitle);
    practicePanel.appendChild(videoCaption);
    slotPractice.innerHTML = "";
    slotPractice.appendChild(practicePanel);

    root.classList.add("is-ready");

    function resetAfterTabChange() {
      state.submitted = false;
      state.route = null;
      submitBtn.disabled = false;
      submitBtn.textContent = "記録する";
      empty.classList.remove("is-hidden");
      morningChart.block.classList.add("is-hidden");
      practiceChart.block.classList.add("is-hidden");
      physicalChart.block.classList.add("is-hidden");
      riskAlert.classList.add("is-hidden");
      analyzeCopy.classList.add("is-hidden");
      planEmpty.classList.remove("is-hidden");
      menuShell.classList.remove("is-in");
      folderTitle.textContent = "あなた専用メニュー";
      openBtn.disabled = true;
      openBtn.textContent = "開いてみる";
      videoTitle.textContent = "メニュー動画";
      videoCaption.textContent = "「開いてみる」のあとに再生できます。";
      videoBtn.disabled = true;
      videoBtn.classList.remove("is-playing");
      var oldVideo = videoBtn.querySelector("video");
      if (oldVideo) oldVideo.remove();
      videoBtn.removeAttribute("data-video-src");
    }

    function setTab(id) {
      if (state.tab === id) return;
      state.tab = id;
      tabDefs.forEach(function (def) {
        tabButtons[def.id].setAttribute("aria-selected", def.id === id ? "true" : "false");
        if (def.id === id) forms[def.id].classList.remove("is-hidden");
        else forms[def.id].classList.add("is-hidden");
      });
      resetAfterTabChange();
    }

    function routeFromTab(tab) {
      return tab === "physical" ? "physical" : "care";
    }

    function paintChart(kind) {
      if (kind === "morning") {
        drawLineChart(morningChart.canvas, labels14, [
          { color: ORANGE, data: morningFatigue },
          { color: BLUE, data: morningSleep },
          { color: GREEN, data: morningMood },
        ]);
      } else if (kind === "practice") {
        drawComboChart(
          practiceChart.canvas,
          labels14,
          practiceMinutes,
          practiceHardness,
          PRACTICE_RISK_LINE
        );
      } else {
        drawRadar(physicalChart.canvas, FIXED.physical);
      }
      state.drawn[kind] = true;
    }

    function showChart(kind) {
      empty.classList.add("is-hidden");
      morningChart.block.classList.add("is-hidden");
      practiceChart.block.classList.add("is-hidden");
      physicalChart.block.classList.add("is-hidden");
      var active =
        kind === "morning" ? morningChart.block : kind === "practice" ? practiceChart.block : physicalChart.block;
      active.classList.remove("is-hidden");
      requestAnimationFrame(function () {
        paintChart(kind);
      });
    }

    function showRiskAlert(kind) {
      if (kind === "practice") {
        riskAlert.textContent = "アラート：主観的きつさが怪我リスク水準を超えています";
        riskAlert.classList.remove("is-hidden");
      } else {
        riskAlert.classList.add("is-hidden");
      }
    }

    function revealMenu() {
      planEmpty.classList.add("is-hidden");
      folderTitle.textContent = "あなた専用メニュー";
      openBtn.disabled = false;
      openBtn.textContent = "開いてみる";
      menuShell.classList.remove("is-in");
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          menuShell.classList.add("is-in");
        });
      });
    }

    function onSubmit() {
      if (state.submitted) return;
      state.submitted = true;
      state.route = routeFromTab(state.tab);
      submitBtn.disabled = true;
      submitBtn.textContent = "記録しました";

      if (state.tab === "morning") {
        analyzeCopy.textContent = "疲労度・睡眠・気分の数値が悪い状態です。";
      } else if (state.tab === "practice") {
        analyzeCopy.textContent = "主観的きつさの数値が悪い状態です。";
      } else {
        analyzeCopy.textContent = "ジャンプ力・下半身筋力の数値が弱い状態です。";
      }
      analyzeCopy.classList.remove("is-hidden");
      showChart(state.tab);
      showRiskAlert(state.tab);
      revealMenu();

      requestAnimationFrame(function () {
        scrollToEl(slotAnalyze.closest("li") || slotAnalyze);
      });
    }

    function onOpenMenu() {
      if (!state.submitted || !state.route) return;
      openBtn.disabled = true;
      openBtn.textContent = "メニューを開きました";
      var meta = state.route === "physical" ? VIDEOS.physical : VIDEOS.care;
      videoTitle.textContent = meta.title;
      videoCaption.textContent = meta.caption;
      videoBtn.disabled = false;
      videoBtn.setAttribute("data-video-src", meta.src);
      requestAnimationFrame(function () {
        scrollToEl(slotPractice.closest("li") || slotPractice);
      });
    }

    var resizeTimer = null;
    window.addEventListener("resize", function () {
      if (!state.submitted) return;
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        paintChart(state.tab);
      }, 120);
    });

    setTab("morning");
  }

  function mount(root) {
    if (!root || root.getAttribute("data-ted-mounted") === "1") return;

    function start() {
      if (root.getAttribute("data-ted-mounted") === "1") return;
      root.setAttribute("data-ted-mounted", "1");
      try {
        render(root);
      } catch (err) {
        root.removeAttribute("data-ted-mounted");
        root.classList.remove("is-ready");
        if (typeof console !== "undefined" && console.warn) {
          console.warn("[TeamExperienceDemo] render failed", err);
        }
      }
    }

    if (!("IntersectionObserver" in window)) {
      start();
      return;
    }
    var obs = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            obs.disconnect();
            start();
          }
        });
      },
      { rootMargin: "180px 0px", threshold: 0.05 }
    );
    obs.observe(root);
  }

  function autoMount() {
    Array.prototype.forEach.call(document.querySelectorAll("[data-team-experience-demo]"), mount);
  }

  global.TeamExperienceDemo = { mount: mount, autoMount: autoMount };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoMount);
  } else {
    autoMount();
  }
})(typeof window !== "undefined" ? window : this);
