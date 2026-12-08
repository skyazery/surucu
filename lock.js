// Şifrəli məlumatı açır (data.enc), sonra tətbiqi işə salır.
// Format: openssl enc -aes-256-cbc -pbkdf2 -md sha256 (gzip edilmiş JSON).
(function () {
  "use strict";
  var ITER = 200000;
  var PW_KEY = "surucu-pw";
  var box = document.getElementById("lock");
  var form = document.getElementById("lockform");
  var input = document.getElementById("pw");
  var msg = document.getElementById("lockmsg");

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  function show(text) { msg.textContent = text || ""; }

  async function decrypt(pw) {
    var buf = new Uint8Array(await (await fetch("data.enc")).arrayBuffer());
    var head = new TextDecoder().decode(buf.slice(0, 8));
    if (head !== "Salted__") throw new Error("format");
    var salt = buf.slice(8, 16), body = buf.slice(16);
    var base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
    var bits = new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", salt: salt, iterations: ITER, hash: "SHA-256" }, base, 384));
    var key = await crypto.subtle.importKey("raw", bits.slice(0, 32), "AES-CBC", false, ["decrypt"]);
    var plain = await crypto.subtle.decrypt({ name: "AES-CBC", iv: bits.slice(32, 48) }, key, body);
    var text = await new Response(new Blob([plain]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
    return JSON.parse(text);
  }

  function start(questions) {
    window.QUESTIONS = questions;
    box.remove();
    var s = document.createElement("script");
    s.src = "app.js";
    document.body.appendChild(s);
  }

  async function tryOpen(pw, remember) {
    show("Açılır…");
    try {
      var q = await decrypt(pw);
      if (remember) { try { localStorage.setItem(PW_KEY, pw); } catch (e) {} }
      start(q);
    } catch (e) {
      if (!navigator.onLine && String(e).indexOf("fetch") >= 0) show("İnternet yoxdur. İlk dəfə internetlə açın.");
      else show("Şifrə səhvdir.");
      box.hidden = false;
      input.focus();
    }
  }

  form.onsubmit = function (ev) {
    ev.preventDefault();
    var pw = input.value.trim();
    if (pw) tryOpen(pw, true);
  };

  var saved = null;
  try { saved = localStorage.getItem(PW_KEY); } catch (e) {}
  if (saved) { box.hidden = true; tryOpen(saved, false); }
})();
