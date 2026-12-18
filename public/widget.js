(function () {
  var base = new URL(document.currentScript.src).origin;
  var f = document.createElement("iframe");
  f.src = base + "/embed";
  f.style.cssText = "position:fixed;right:16px;bottom:76px;width:380px;max-width:calc(100vw - 32px);" +
    "height:560px;max-height:calc(100vh - 100px);border:0;border-radius:12px;" +
    "box-shadow:0 8px 30px rgba(0,0,0,.25);z-index:2147483647;display:none";
  var b = document.createElement("button");
  b.textContent = "Cotiza con nuestro asistente";
  b.style.cssText = "position:fixed;right:16px;bottom:16px;padding:12px 18px;border:0;border-radius:999px;" +
    "background:#111;color:#fff;font:600 14px sans-serif;cursor:pointer;z-index:2147483647";
  b.onclick = function () { f.style.display = f.style.display === "none" ? "block" : "none"; };
  document.body.appendChild(f); document.body.appendChild(b);
})();