(function () {
  "use strict";
  var S = window.SITE || {};
  var missing = [];
  var MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function $(id) { return document.getElementById(id); }
  function num(n, d) { return Number(n).toLocaleString("en-US", { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 }); }
  function mlabel(m, short) { var p = String(m).split("-"); return MON[Number(p[1]) - 1] + (short ? " " + p[0].slice(2) : " " + p[0]); }
  function fail(file, e) {
    missing.push(file + " (" + (e && e.message ? e.message : e) + ")");
    var box = $("err"); box.hidden = false;
    box.textContent = "Could not load: " + missing.join("; ") + ". Copy the notebook output files into docs/data and open the page through a web server.";
  }
  function text(file) {
    return fetch("data/" + file).then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.text(); })
      .catch(function (e) { fail(file, e); return null; });
  }
  function csv(file) {
    return text(file).then(function (t) { return t == null ? null : Papa.parse(t, { header: true, dynamicTyping: true, skipEmptyLines: true }).data; });
  }

  // header links
  (function () {
    var links = $("links");
    if (S.name) $("brand").textContent = S.name + ", data analysis project";
    [["Notebook", S.notebook], ["GitHub", S.github]].forEach(function (p) {
      if (!p[1]) return; var a = el("a", "", p[0]); a.href = p[1]; links.append(a);
    });
  })();

  // accent colors
  var ACCENTS = [["Lime", "#D4F04A", "#D4F04A"], ["Coral", "#FF8A6B", "#FF8A6B"], ["Sky", "#6CC4FF", "#6CC4FF"], ["Amber", "#FFC857", "#FFC857"]];
  (function () {
    var box = $("sws"), btns = [];
    function set(i) {
      var c = ACCENTS[i];
      document.documentElement.style.setProperty("--hot", c[1]);
      document.documentElement.style.setProperty("--hot-text", c[2]);
      btns.forEach(function (b, j) { b.setAttribute("aria-pressed", j === i ? "true" : "false"); });
      try { localStorage.setItem("accent", String(i)); } catch (e) {}
    }
    ACCENTS.forEach(function (c, i) {
      var b = el("button"); b.type = "button"; b.style.background = c[1];
      b.setAttribute("aria-label", c[0] + " accent"); b.addEventListener("click", function () { set(i); });
      btns.push(b); box.append(b);
    });
    var start = 0;
    try { var s = parseInt(localStorage.getItem("accent"), 10); if (s >= 0 && s < ACCENTS.length) start = s; } catch (e) {}
    set(start);
  })();

  function csvq(v) { return '"' + String(v).replace(/"/g, '""') + '"'; }
  function download(rows) {
    var head = ["customer_id", "segment", "orders", "total_spent_gbp", "days_since_last_order", "R", "F", "M"];
    var lines = [head.join(",")];
    rows.forEach(function (c) { lines.push([c.id, c.segment, c.frequency, c.monetary.toFixed(2), c.recency, c.R, c.F, c.M].map(csvq).join(",")); });
    var blob = new Blob([lines.join("\n")], { type: "text/csv" });
    var a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "customer-list.csv";
    document.body.append(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }

  var DEFS = {
    "Champions": "bought recently and often",
    "Loyal": "bought fairly recently and fairly often",
    "New / Promising": "bought recently, but only a few times",
    "At risk": "bought often, but not recently",
    "Hibernating": "bought rarely and not recently",
    "Needs attention": "the rest, in between"
  };

  Promise.all([
    text("findings_2.txt"), csv("site_rfm_customers.csv"), csv("site_segment_summary.csv"),
    csv("site_monthly_sales.csv"), csv("site_cohort_retention.csv"), csv("site_top_countries.csv")
  ]).then(function (r) {
    var findings = r[0], rfm = r[1], segs = r[2], monthly = r[3], coh = r[4], geo = r[5];
    var lines = findings ? findings.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean) : [];
    var numbered = lines.filter(function (l) { return /^\d+\.\s/.test(l); }).map(function (l) { return l.replace(/^\d+\.\s*/, ""); });
    function tagged(p) { var l = lines.filter(function (x) { return x.indexOf(p) === 0; })[0]; return l ? l.slice(p.length).trim() : ""; }
    var segMap = {}; (segs || []).forEach(function (s) { segMap[s.segment] = s; });

    $("seg-text").textContent = [numbered[1], numbered[2], numbered[3]].filter(Boolean).join(" ");
    $("coh-text").textContent = [numbered[4], numbered[5]].filter(Boolean).join(" ");
    $("geo-text").textContent = numbered[0] || "";
    $("limit-text").textContent = tagged("Limit:") ? "Limit: " + tagged("Limit:") : "";

    // ---------- customer list ----------
    var cust = (rfm || []).map(function (c) {
      return { id: Math.round(c.customer_id), segment: c.segment, frequency: c.frequency, monetary: c.monetary, recency: c.recency, R: c.R, F: c.F, M: c.M };
    });
    var st = { seg: segMap["At risk"] ? "At risk" : "All", sort: "monetary", size: 8, min: 1 };
    var selSeg = $("c-seg");
    ["All"].concat((segs || []).map(function (s) { return s.segment; })).forEach(function (n) {
      var o = el("option", "", n === "All" ? "All segments" : n); o.value = n; selSeg.append(o);
    });
    selSeg.value = st.seg;

    function filtered() {
      return cust.filter(function (c) { return (st.seg === "All" || c.segment === st.seg) && c.frequency >= st.min; });
    }
    function sorter(a, b) {
      if (st.sort === "monetary") return b.monetary - a.monetary;
      if (st.sort === "frequency") return b.frequency - a.frequency;
      if (st.sort === "recency_desc") return b.recency - a.recency;
      return a.recency - b.recency;
    }
    function renderList() {
      if (!cust.length) return;
      var rows = filtered().sort(sorter), top = rows.slice(0, st.size), tb = $("rows"); tb.replaceChildren();
      top.forEach(function (c) {
        var tr = el("tr"), th = el("th", "", String(c.id)); th.scope = "row"; tr.append(th);
        tr.append(el("td", "", c.segment), el("td", "r", num(c.frequency)), el("td", "r", "GBP " + num(c.monetary)),
                  el("td", "r", num(c.recency) + " days ago"), el("td", "r", c.R + "-" + c.F + "-" + c.M));
        tb.append(tr);
      });
      $("o-min").textContent = String(st.min);
      var seg = segMap[st.seg];
      if (!rows.length) {
        $("hero-title").textContent = "No customers match.";
        $("hero-text").textContent = "Lower the minimum number of orders or choose another segment.";
      } else if (st.seg === "At risk") {
        $("hero-title").textContent = num(rows.length) + " customers who bought often have gone quiet.";
      } else if (st.seg === "Champions") {
        $("hero-title").textContent = num(rows.length) + " customers keep coming back.";
      } else if (st.seg === "All") {
        $("hero-title").textContent = num(rows.length) + " customers with a purchase history.";
      } else {
        $("hero-title").textContent = num(rows.length) + " customers in the " + st.seg + " group.";
      }
      if (rows.length) {
        var t = "";
        if (seg) t = "The " + st.seg + " segment is " + seg.customers_pct + "% of customers and " + seg.revenue_pct + "% of revenue. On average they placed " + Number(seg.avg_orders).toFixed(1) + " orders and last bought " + num(seg.avg_recency_days) + " days before the end of the data. ";
        else t = "All segments together. ";
        if (st.min > 1) t += "Counting only customers with at least " + st.min + " orders. ";
        $("hero-text").textContent = t + "Sort the list or change the segment to explore.";
      }
      var e = $("rows-empty"); e.hidden = top.length > 0; e.textContent = top.length ? "" : "No customers match these settings.";
      $("rows-note").textContent = rows.length > top.length ? "Showing " + top.length + " of " + num(rows.length) + " customers. The CSV download has all of them." : "";
      $("c-dl").disabled = !rows.length;
      // recommendation uses the At risk group
      var ar = segMap["At risk"];
      $("rec-text").textContent = ar
        ? "Contact the " + num(ar.customers) + " 'At risk' customers first. They placed about " + Number(ar.avg_orders).toFixed(0) + " orders each and have been silent for around " + num(ar.avg_recency_days) + " days. Send a win-back offer to half of them and compare against the other half before sending it to everyone."
        : "See the notebook for the recommendation.";
    }
    selSeg.addEventListener("change", function () { st.seg = selSeg.value; renderList(); renderSegs(); });
    $("c-sort").addEventListener("change", function (e) { st.sort = e.target.value; renderList(); });
    $("c-size").addEventListener("change", function (e) { st.size = Number(e.target.value); renderList(); });
    $("c-min").addEventListener("input", function (e) { st.min = Number(e.target.value); renderList(); });
    $("c-dl").addEventListener("click", function () { download(filtered().sort(sorter)); });

    // ---------- segments ----------
    function renderSegs() {
      if (!segs) return;
      var box = $("segs"); box.replaceChildren();
      var max = Math.max(10, Math.ceil(Math.max.apply(null, segs.map(function (s) { return Math.max(s.customers_pct, s.revenue_pct); })) / 10) * 10);
      segs.forEach(function (s) {
        var row = el("div", "segrow"), btn = el("button", "segbtn", s.segment); btn.type = "button";
        btn.setAttribute("aria-pressed", st.seg === s.segment ? "true" : "false");
        btn.addEventListener("click", function () { st.seg = s.segment; selSeg.value = s.segment; renderList(); renderSegs(); });
        var bars = el("div", "segbars");
        [[s.customers_pct, "var(--lo)"], [s.revenue_pct, "var(--hot)"]].forEach(function (p) {
          var line = el("div", "sb"), track = el("div", "btrack"), f = el("div", "bfill");
          f.style.width = (p[0] / max * 100) + "%"; f.style.background = p[1]; track.append(f);
          line.append(track, el("span", "", Number(p[0]).toFixed(1) + "%")); bars.append(line);
        });
        row.append(btn, bars); box.append(row);
      });
      var d = $("seg-def"); d.replaceChildren();
      d.append(document.createTextNode("Segments come from recency, frequency and spend scores (1 to 5, 5 is best). "));
      d.append(document.createTextNode(segs.map(function (s) { return s.segment + ": " + (DEFS[s.segment] || ""); }).join(". ") + "."));
    }

    // ---------- monthly chart ----------
    var NS = "http://www.w3.org/2000/svg";
    function sv(tag, attrs) { var e = document.createElementNS(NS, tag); Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); }); return e; }
    var mst = { metric: "revenue", range: "all", idx: 0 };
    function fmtAxis(v) { if (mst.metric === "revenue") return v >= 1e6 ? (v / 1e6).toFixed(1) + "M" : Math.round(v / 1e3) + "k"; return num(v); }
    function renderMonthly() {
      if (!monthly || !monthly.length) return;
      var rows = mst.range === "12" ? monthly.slice(-12) : monthly.slice();
      var vals = rows.map(function (m) { return m[mst.metric]; });
      var vmax = Math.max.apply(null, vals), vmin = Math.min.apply(null, vals);
      var p = Math.pow(10, Math.floor(Math.log10(vmax))), step = p / 2, top = Math.ceil(vmax / step) * step;
      var W = 720, H = 300, L = 58, R = 16, T = 14, B = 38, pw = W - L - R, ph = H - T - B;
      var X = function (i) { return L + (rows.length === 1 ? pw / 2 : i / (rows.length - 1) * pw); };
      var Y = function (v) { return T + ph - v / top * ph; };
      var box = $("chart"); box.replaceChildren();
      var svg = sv("svg", { viewBox: "0 0 " + W + " " + H, "class": "chart", role: "img", tabindex: "0",
        "aria-label": "Line chart of " + mst.metric + " by month. Use the arrow keys to move between months." });
      for (var k = 0; k <= 4; k++) {
        var yv = top / 4 * k;
        svg.append(sv("line", { x1: L, x2: W - R, y1: Y(yv), y2: Y(yv), "class": "ax" }));
        var tx = sv("text", { x: L - 8, y: Y(yv) + 4, "text-anchor": "end" }); tx.textContent = fmtAxis(yv); svg.append(tx);
      }
      var every = Math.ceil(rows.length / 8);
      rows.forEach(function (m, i) {
        if (i % every !== 0) return;
        var t = sv("text", { x: X(i), y: H - 12, "text-anchor": "middle" }); t.textContent = mlabel(m.month, true); svg.append(t);
      });
      svg.append(sv("polyline", { "class": "ln", points: rows.map(function (m, i) { return X(i) + "," + Y(m[mst.metric]); }).join(" ") }));
      var guide = sv("line", { "class": "gd", y1: T, y2: T + ph }), dot = sv("circle", { "class": "dot", r: 6 });
      svg.append(guide, dot); box.append(svg);
      function show(i) {
        i = Math.max(0, Math.min(rows.length - 1, i)); mst.idx = i;
        guide.setAttribute("x1", X(i)); guide.setAttribute("x2", X(i)); dot.setAttribute("cx", X(i)); dot.setAttribute("cy", Y(rows[i][mst.metric]));
        var m = rows[i], rd = $("m-read"); rd.replaceChildren();
        var unit = mst.metric === "revenue" ? "GBP " : "";
        rd.append(el("b", "", mlabel(m.month) + ": " + unit + num(m[mst.metric])));
        var tail = " " + { revenue: "revenue", orders: "orders", customers: "active customers" }[mst.metric];
        if (mst.metric === "revenue" && m.revenue_mom_pct != null) tail += ", " + (m.revenue_mom_pct >= 0 ? "up " : "down ") + Math.abs(m.revenue_mom_pct).toFixed(1) + "% on the month before";
        rd.append(document.createTextNode(tail));
      }
      var peak = vals.indexOf(vmax);
      show(peak);
      svg.addEventListener("pointermove", function (e) {
        var b = svg.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W;
        show(Math.round((x - L) / pw * (rows.length - 1)));
      });
      svg.addEventListener("keydown", function (e) {
        if (e.key === "ArrowLeft") { e.preventDefault(); show(mst.idx - 1); }
        if (e.key === "ArrowRight") { e.preventDefault(); show(mst.idx + 1); }
      });
      var all = monthly.map(function (m) { return m[mst.metric]; });
      var hi = all.indexOf(Math.max.apply(null, all)), lo = all.indexOf(Math.min.apply(null, all));
      var u = mst.metric === "revenue" ? "GBP " : "", nm = { revenue: "revenue", orders: "orders", customers: "active customers" }[mst.metric];
      $("month-text").textContent = "Across all months, the highest month for " + nm + " is " + mlabel(monthly[hi].month) + " (" + u + num(all[hi]) + ") and the lowest is " + mlabel(monthly[lo].month) + " (" + u + num(all[lo]) + ").";
    }
    $("m-metric").addEventListener("change", function (e) { mst.metric = e.target.value; renderMonthly(); });
    $("m-range").addEventListener("change", function (e) { mst.range = e.target.value; renderMonthly(); });

    // ---------- cohort heat map ----------
    var hst = { cols: 12, first: false };
    function renderHeat() {
      if (!coh || !coh.length) return;
      var tbl = $("heat"); tbl.replaceChildren();
      var thead = el("thead"), hr = el("tr"); hr.append(el("th", "", "First purchase")); hr.firstChild.scope = "col";
      for (var c = 0; c <= hst.cols; c++) { var th = el("th", "", c === 0 ? "Start" : "+" + c + " mo"); th.scope = "col"; hr.append(th); }
      thead.append(hr); tbl.append(thead);
      var tb = el("tbody");
      function cell(v) {
        var td = el("td", "", v == null ? "" : Math.round(v) + "%");
        if (v != null) td.style.background = "color-mix(in srgb, var(--hot) " + (4 + v * 0.26).toFixed(0) + "%, var(--panel))";
        return td;
      }
      coh.forEach(function (row, i) {
        var tr = el("tr"), th = el("th", "", mlabel(row.cohort_month) + (i === 0 ? " *" : "")); th.scope = "row"; tr.append(th);
        for (var c = 0; c <= hst.cols; c++) tr.append(cell(row[String(c)]));
        tb.append(tr);
      });
      var avg = el("tr", "avg"), ath = el("th", "", "Average"); ath.scope = "row"; avg.append(ath);
      var used = coh.slice(hst.first ? 0 : 1);
      for (var c2 = 0; c2 <= hst.cols; c2++) {
        var vs = used.map(function (r) { return r[String(c2)]; }).filter(function (v) { return v != null; });
        avg.append(cell(vs.length ? vs.reduce(function (a, b) { return a + b; }, 0) / vs.length : null));
      }
      tb.append(avg); tbl.append(tb);
      $("heat-note").textContent = "* The first cohort also contains customers who were already buying before the data starts, so its numbers are not comparable. The average " + (hst.first ? "includes" : "leaves out") + " that row.";
    }
    $("h-cols").addEventListener("change", function (e) { hst.cols = Number(e.target.value); renderHeat(); });
    $("h-first").addEventListener("change", function (e) { hst.first = e.target.checked; renderHeat(); });

    // ---------- countries ----------
    if (geo) {
      var gb = $("geo"), gmax = Math.max.apply(null, geo.map(function (g) { return g.revenue_share_pct; }));
      geo.forEach(function (g, i) {
        var row = el("div", "brow"); row.append(el("div", "blabel", g.country));
        var track = el("div", "btrack"), f = el("div", "bfill" + (i === 0 ? " hi" : ""));
        f.style.width = (g.revenue_share_pct / gmax * 100) + "%"; track.append(f);
        row.append(track, el("div", "bval", Number(g.revenue_share_pct).toFixed(1))); gb.append(row);
      });
    }

    renderList(); renderSegs(); renderMonthly(); renderHeat();
  });
})();
