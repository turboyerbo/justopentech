// Counts each browser once, then fills in the counter on pages that have one.
(function(){
  var KEY = "jo-visit-counted", seen = false;
  try { seen = localStorage.getItem(KEY) === "1"; } catch (e) {}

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

  count().catch(function(){}).then(show).catch(function(){});
})();
