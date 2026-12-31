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

  function show(){
    var btn = document.getElementById("visits"), list = document.getElementById("visitCountries");
    if (!btn || !list) return;
    return fetch("/api/visits").then(function(r){ if (!r.ok) throw 0; return r.json(); }).then(function(d){
      if (!d.visitors) return;
      btn.textContent = d.visitors.toLocaleString("en-CA");
      btn.setAttribute("aria-label", "Visitors: " + btn.textContent + ". Show countries");
      d.countries.forEach(function(name){
        var li = document.createElement("li"); li.textContent = name; list.appendChild(li);
      });
      btn.hidden = false;
      function toggle(open){ list.hidden = !open; btn.setAttribute("aria-expanded", String(open)); }
      btn.addEventListener("click", function(e){ e.stopPropagation(); if (d.countries.length) toggle(list.hidden); });
      document.addEventListener("click", function(e){ if (!list.contains(e.target)) toggle(false); });
      document.addEventListener("keydown", function(e){ if (e.key === "Escape") toggle(false); });
    });
  }

  count().catch(function(){}).then(show).catch(function(){});
})();
