// Counts each browser once, then fills in the counter on pages that have one.
(function(){
  var KEY = "jo-visit-counted", seen = false;
  try { seen = localStorage.getItem(KEY) === "1"; } catch (e) {}

  // Private owner link: #me=... skips this device, #home=... also skips this internet connection
  function owner(){
    var m = /^#(me|home)=([\w-]+)$/.exec(location.hash);
    if (!m) return Promise.resolve();
    history.replaceState(null, "", location.pathname);
    return fetch("/api/visits", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ owner: m[2], home: m[1] === "home", counted: seen }) }).then(function(r){
      if (r.ok) { seen = true; try { localStorage.setItem(KEY, "1"); } catch (e) {} }
      var note = document.createElement("div");
      note.setAttribute("role", "status");
      note.textContent = !r.ok ? "That link did not work." : m[1] === "home" ? "Done. This device and this internet connection will not be counted." : "Done. This device will not be counted.";
      note.style.cssText = "position:fixed;left:50%;top:24px;transform:translateX(-50%);background:#fff;color:#002FA7;padding:14px 20px;font:700 15px Arial,sans-serif;z-index:999;box-shadow:0 8px 32px rgba(0,0,0,.3)";
      document.body.appendChild(note);
      setTimeout(function(){ note.remove(); }, 8000);
    });
  }

  function count(){
    if (seen || navigator.webdriver) return Promise.resolve();
    return fetch("/api/visits", { method: "POST" }).then(function(r){
      if (r.ok) { try { localStorage.setItem(KEY, "1"); } catch (e) {} }
    });
  }

  function pad(n){ return String(n).padStart(6, "0"); }

  function show(){
    var box = document.getElementById("visitBox");
    if (!box) return;
    var btn = document.getElementById("visits"), panel = document.getElementById("visitPanel"), list = document.getElementById("visitCountries");
    return fetch("/api/visits").then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(function(d){
      if (!d.visitors) return;
      btn.textContent = pad(d.visitors);
      btn.setAttribute("aria-label", "Visitors: " + d.visitors + ". Show visitors by country");
      var names = window.Intl && Intl.DisplayNames ? new Intl.DisplayNames(["en"], { type: "region" }) : null;
      d.countries.forEach(function(c){
        var li = document.createElement("li"), img = document.createElement("img");
        img.src = "/Images/flags/" + c.code.toLowerCase() + ".svg";
        img.width = 24; img.height = 18;
        img.alt = names ? names.of(c.code) : c.code; // for screen readers only
        li.appendChild(img); li.appendChild(document.createTextNode(pad(c.visitors)));
        list.appendChild(li);
      });
      box.hidden = false;

      // hover with a mouse, tap on a phone, Enter on a keyboard
      var pointer = "";
      function open(on){ panel.hidden = !on; btn.setAttribute("aria-expanded", String(on)); }
      box.addEventListener("pointerenter", function(e){ if (e.pointerType === "mouse") open(true); });
      box.addEventListener("pointerleave", function(e){ if (e.pointerType === "mouse") open(false); });
      btn.addEventListener("pointerdown", function(e){ pointer = e.pointerType; });
      btn.addEventListener("click", function(){ open(pointer === "mouse" ? true : panel.hidden); pointer = ""; });
      document.addEventListener("click", function(e){ if (!box.contains(e.target)) open(false); });
      document.addEventListener("keydown", function(e){ if (e.key === "Escape") open(false); });
    });
  }

  owner().catch(function(){}).then(count).catch(function(){}).then(show).catch(function(){});
})();
