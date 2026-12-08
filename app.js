// Sürücülük imtahanı – məşq tətbiqi (B kateqoriyası).
// Hər şey bu kompüterdə/telefonda saxlanılır (localStorage), heç yerə göndərilmir.
(function () {
  "use strict";

  var EXAM_SIZE = 30;        // imtahanda sual sayı
  var EXAM_PASS = 25;        // keçmək üçün düzgün cavab
  var EXAM_MINUTES = 30;     // imtahan vaxtı
  var STORE = "surucu-b-v1";

  var ALL = window.QUESTIONS || [];
  var byId = {};
  ALL.forEach(function (q) { byId[q.id] = q; });
  var app = document.getElementById("app");

  // ---------- Saxlanılan nəticələr ----------
  // stats[id] = { seen, right, wrong, last: true/false }
  function load() {
    try { return JSON.parse(localStorage.getItem(STORE)) || { stats: {}, exams: [] }; }
    catch (e) { return { stats: {}, exams: [] }; }
  }
  var db = load();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(db)); } catch (e) { /* bəzi tətbiqlərdə yaddaş bağlıdır */ } }

  // Öz təsdiq pəncərəmiz (bəzi telefon tətbiqləri brauzerin təsdiq pəncərəsini göstərmir)
  function ask(msg, onYes) {
    var box = document.createElement("div");
    box.className = "dlg";
    box.innerHTML = '<div class="card"><p>' + esc(msg) + '</p><button class="big primary" data-a="yes">Bəli</button><button class="big" data-a="no">Xeyr</button></div>';
    document.body.appendChild(box);
    box.onclick = function (ev) {
      var a = ev.target.getAttribute && ev.target.getAttribute("data-a");
      if (!a && ev.target !== box) return;
      box.remove();
      if (a === "yes") onYes();
    };
  }
  function record(q, ok) {
    var s = db.stats[q.id] || (db.stats[q.id] = { seen: 0, right: 0, wrong: 0, last: null });
    s.seen++; ok ? s.right++ : s.wrong++; s.last = ok;
    save();
  }
  // Səhvlərim: son cavabı səhv olan suallar
  function mistakes() { return ALL.filter(function (q) { var s = db.stats[q.id]; return s && s.last === false; }); }

  // ---------- Köməkçilər ----------
  function esc(t) { return String(t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function shuffle(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function topics() {
    var m = {};
    ALL.forEach(function (q) { (m[q.topic] = m[q.topic] || []).push(q); });
    return Object.keys(m).sort(function (a, b) { return m[b].length - m[a].length; }).map(function (k) { return { name: k, list: m[k] }; });
  }
  function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }

  // ---------- Ana səhifə ----------
  function home() {
    stopTimer();
    var seen = ALL.filter(function (q) { return db.stats[q.id]; }).length;
    var lastRight = ALL.filter(function (q) { var s = db.stats[q.id]; return s && s.last; }).length;
    var mis = mistakes().length;
    var exams = db.exams.slice(-5).reverse();
    app.innerHTML =
      '<header class="top"><h1>Sürücülük imtahanı</h1><p class="sub">B kateqoriyası · məşq</p></header>' +
      '<section class="card stats">' +
        stat(ALL.length, "sual") + stat(seen, "baxılıb") + stat(pct(lastRight, ALL.length) + "%", "bilirəm") +
      '</section>' +
      '<button class="big primary" data-go="exam">İmtahan (' + EXAM_SIZE + ' sual, ' + EXAM_MINUTES + ' dəq)</button>' +
      '<button class="big" data-go="random">Qarışıq məşq</button>' +
      '<button class="big" data-go="topics">Mövzular üzrə</button>' +
      '<button class="big" data-go="mistakes"' + (mis ? "" : " disabled") + '>Səhvlərim (' + mis + ')</button>' +
      '<button class="big" data-go="all">Bütün suallar sıra ilə</button>' +
      (exams.length ? '<section class="card"><h2>Son imtahanlar</h2>' + exams.map(function (e) {
        return '<div class="row"><span>' + esc(e.date) + '</span><b class="' + (e.pass ? "ok" : "bad") + '">' + e.right + '/' + e.total + (e.pass ? " · keçdi" : " · keçmədi") + '</b></div>';
      }).join("") + '</section>' : "") +
      '<p class="note">İmtahan qaydası: ' + EXAM_SIZE + ' sualdan ən azı ' + EXAM_PASS + ' düzgün cavab.</p>' +
      '<button class="link" data-go="reset">Nəticələri sıfırla</button>';
    on("exam", function () { startExam(); });
    on("random", function () { practice(shuffle(ALL), "Qarışıq məşq"); });
    on("topics", topicList);
    on("mistakes", function () { practice(shuffle(mistakes()), "Səhvlərim"); });
    on("all", function () { practice(ALL.slice(), "Bütün suallar"); });
    on("reset", function () { ask("Bütün nəticələr silinsin?", function () { db = { stats: {}, exams: [] }; save(); home(); }); });
  }
  function stat(n, label) { return '<div><b>' + n + '</b><span>' + label + '</span></div>'; }
  function on(go, fn) { var b = app.querySelector('[data-go="' + go + '"]'); if (b) b.onclick = fn; }

  function topicList() {
    app.innerHTML = '<header class="top"><button class="back" data-go="home">‹ Geri</button><h1>Mövzular</h1></header>' +
      topics().map(function (t, i) {
        var right = t.list.filter(function (q) { var s = db.stats[q.id]; return s && s.last; }).length;
        return '<button class="big topic" data-go="t' + i + '"><span>' + esc(t.name) + '</span><small>' + right + '/' + t.list.length + '</small></button>';
      }).join("");
    on("home", home);
    topics().forEach(function (t, i) { on("t" + i, function () { practice(shuffle(t.list), t.name); }); });
  }

  // ---------- Məşq: hər cavabdan sonra düzgün/səhv göstərilir ----------
  function practice(list, title) {
    if (!list.length) return home();
    var i = 0, right = 0;
    function show() {
      if (i >= list.length) return done();
      var q = list[i];
      renderQ(q, title, (i + 1) + " / " + list.length, function (pick) {
        var ok = pick === q.correct; if (ok) right++;
        record(q, ok);
        mark(q, pick);
        var next = app.querySelector(".next"); next.hidden = false; next.focus();
        next.onclick = function () { i++; show(); };
      });
    }
    function done() {
      app.innerHTML = '<header class="top"><h1>' + esc(title) + '</h1></header>' +
        '<section class="card result"><b>' + right + ' / ' + list.length + '</b><span>düzgün cavab</span></section>' +
        '<button class="big primary" data-go="again">Yenidən</button><button class="big" data-go="home">Ana səhifə</button>';
      on("again", function () { practice(shuffle(list), title); });
      on("home", home);
    }
    show();
  }

  // ---------- İmtahan: nəticə sonda göstərilir ----------
  var timer = null;
  function stopTimer() { if (timer) { clearInterval(timer); timer = null; } }
  function startExam() {
    var list = shuffle(ALL).slice(0, EXAM_SIZE);
    var picks = [], i = 0;
    var end = Date.now() + EXAM_MINUTES * 60000;
    stopTimer();
    timer = setInterval(function () {
      var left = Math.max(0, end - Date.now());
      var el = app.querySelector(".clock");
      if (el) el.textContent = Math.floor(left / 60000) + ":" + ("0" + Math.floor(left / 1000) % 60).slice(-2);
      if (!left) finish();
    }, 500);
    function show() {
      if (i >= list.length) return finish();
      renderQ(list[i], "İmtahan", (i + 1) + " / " + list.length, function (pick) {
        picks[i] = pick; i++; show();
      }, true);
    }
    function finish() {
      stopTimer();
      var right = 0;
      list.forEach(function (q, k) { var ok = picks[k] === q.correct; if (ok) right++; if (picks[k] !== undefined) record(q, ok); });
      var pass = right >= Math.min(EXAM_PASS, list.length) && list.length >= EXAM_SIZE;
      var d = new Date();
      db.exams.push({ date: d.toLocaleDateString("az") + " " + d.toTimeString().slice(0, 5), right: right, total: list.length, pass: pass });
      save();
      app.innerHTML = '<header class="top"><h1>İmtahan nəticəsi</h1></header>' +
        '<section class="card result ' + (pass ? "ok" : "bad") + '"><b>' + right + ' / ' + list.length + '</b><span>' + (pass ? "Keçdiniz!" : "Keçmədiniz") + '</span></section>' +
        '<h2>Səhv cavablar</h2>' +
        (list.map(function (q, k) {
          if (picks[k] === q.correct) return "";
          return '<div class="card review"><p>' + esc(q.q) + '</p>' +
            (picks[k] === undefined ? '<p class="bad">Cavab verilməyib</p>' : '<p class="bad">Sizin cavab: ' + esc(q.answers[picks[k]]) + '</p>') +
            '<p class="ok">Düzgün: ' + esc(q.answers[q.correct]) + '</p></div>';
        }).join("") || '<p class="note">Səhv yoxdur 👏</p>') +
        '<button class="big primary" data-go="exam">Yeni imtahan</button><button class="big" data-go="home">Ana səhifə</button>';
      on("exam", startExam); on("home", home);
      window.scrollTo(0, 0);
    }
    show();
  }

  // ---------- Bir sualın ekranı ----------
  function renderQ(q, title, counter, onPick, exam) {
    app.innerHTML =
      '<header class="top qhead"><button class="back" data-go="home">‹</button><span>' + esc(title) + '</span><span>' + counter + '</span>' +
        (exam ? '<span class="clock"></span>' : "") + '</header>' +
      (q.img ? '<img class="qimg" src="' + esc(q.img) + '" alt="">' : "") +
      '<p class="qno">Sual № ' + esc(q.id) + ' · ' + esc(q.topic) + '</p>' +
      '<p class="q">' + esc(q.q) + '</p>' +
      '<div class="answers">' + q.answers.map(function (a, k) {
        return '<button class="ans" data-k="' + k + '"><i>' + (k + 1) + '</i>' + esc(a) + '</button>';
      }).join("") + '</div>' +
      '<button class="big primary next" hidden>Növbəti ›</button>';
    on("home", function () { if (!exam) home(); else ask("İmtahanı dayandırmaq istəyirsiniz?", home); });
    var used = false;
    Array.prototype.forEach.call(app.querySelectorAll(".ans"), function (b) {
      b.onclick = function () { if (used) return; used = true; onPick(+b.dataset.k); };
    });
    window.scrollTo(0, 0);
  }
  function mark(q, pick) {
    Array.prototype.forEach.call(app.querySelectorAll(".ans"), function (b) {
      var k = +b.dataset.k;
      b.disabled = true;
      if (k === q.correct) b.classList.add("right");
      else if (k === pick) b.classList.add("wrong");
    });
  }

  home();
})();
