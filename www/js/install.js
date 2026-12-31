// "Install App" popup (লোগো + Install বাটন)। Player App ও Admin Panel — দুটোতেই একই ফাইল।
// Android Chrome/Edge/Desktop-এ beforeinstallprompt আসলে; iPhone Safari-তে নির্দেশ দেখায়।
// APK (Capacitor) বা আগে থেকেই Install করা অ্যাপে দেখায় না।
// Install করার সময় ব্রাউজার যে নাম ও আইকন দেখায় ও ইনস্টল-পরে হোম স্ক্রিনে বসায়, তা এই manifest থেকে আসে।
// তাই App Name ও Install আইকনের (https) লিংক থেকেই manifest বানানো হয়।
export function setManifest(name, icon, scope) {
  try {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return;
    const abs = u => new URL(u, location.href).href;
    const ic = /^https:\/\/[^\s]+$/.test(icon || "") ? icon : "";
    const n = String(name || "").trim().slice(0, 45) || "App";
    const key = n + "|" + ic;
    if (link.dataset.mf === key) return;
    link.dataset.mf = key;
    const src192 = ic || abs("icon-192.png"), src512 = ic || abs("icon-512.png");
    const m = {
      name: n, short_name: n.slice(0, 12), start_url: abs("./"), scope: abs("./"), display: "standalone",
      background_color: "#000000", theme_color: "#000000",
      icons: [
        { src: src192, sizes: "192x192", type: "image/png", purpose: "any" },
        { src: src512, sizes: "512x512", type: "image/png", purpose: "any" }
      ]
    };
    const old = link.href;
    link.href = URL.createObjectURL(new Blob([JSON.stringify(m)], { type: "application/manifest+json" }));
    if (old && old.startsWith("blob:")) URL.revokeObjectURL(old);
    if (ic) { document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(l => { l.href = ic; }); }
  } catch {}
}
export function initInstall(scope, getTxt) {
  const KEY = "thbd-ins-" + scope;
  let deferred = null, box = null;
  const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true || !!window.Capacitor || /; wv\)/.test(navigator.userAgent || "");
  const recently = () => false;   // প্রতিবার অ্যাপ খুললেই দেখায় (LATER শুধু এই খোলায় বন্ধ করে)
  let dismissed = false;
  const later = () => { dismissed = true; try { localStorage.setItem(KEY, String(Date.now())); } catch {} };
  try { if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("sw.js").catch(() => {}); } catch {}
  function close() { if (box) { box.remove(); box = null; } }
  function show(ios) {
    if (box || dismissed || standalone() || recently()) return;
    const t = getTxt();
    if (t.on === false) return;
    const st = document.createElement("style");
    st.textContent = ".ins-ov{position:fixed;inset:0;z-index:99999;background:rgba(0,0,0,.7);display:flex;align-items:center;justify-content:center;padding:18px}.ins-box{width:100%;max-width:340px;background:var(--card,#0b0b12);color:var(--fg,#fff);border:1px solid var(--soft,#333);border-radius:14px;padding:20px;text-align:center}.ins-box img{width:72px;height:72px;border-radius:16px}.ins-box h3{margin:10px 0 6px;font-size:18px}.ins-box p{margin:0 0 14px;font-size:13px;line-height:1.5}.ins-row{display:flex;gap:10px}.ins-row button{flex:1;padding:12px;border-radius:8px;font-weight:bold;border:1px solid var(--soft,#333);background:transparent;color:var(--fg,#fff)}.ins-row button.go{background:var(--btn,#00e5ff);color:var(--btn-fg,#000);border-color:transparent}";
    box = document.createElement("div");
    box.className = "ins-ov";
    box.innerHTML = `<div class="ins-box" role="dialog" aria-modal="true"><img alt=""><h3></h3><p></p><div class="ins-row"><button type="button" class="lt"></button>${ios ? "" : '<button type="button" class="go"></button>'}</div></div>`;
    box.prepend(st);
    const im = box.querySelector("img");
    im.onerror = () => { im.onerror = null; im.src = "icon-192.png"; };
    im.referrerPolicy = "no-referrer";
    im.src = /^https:\/\//.test(t.icon || "") ? t.icon : "icon-192.png";
    box.querySelector("h3").textContent = t.title;
    box.querySelector("p").textContent = ios ? t.ios : t.text;
    box.querySelector(".lt").textContent = ios ? "OK" : t.later;
    box.querySelector(".lt").onclick = () => { later(); close(); };
    const go = box.querySelector(".go");
    if (go) {
      go.textContent = t.btn;
      go.onclick = async () => {
        if (!deferred) { box.querySelector("p").textContent = t.manual || t.ios; go.hidden = true; return; }
        deferred.prompt();
        try { await deferred.userChoice; } catch {}
        deferred = null; later(); close();
      };
    }
    document.body.appendChild(box);
  }
  window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); deferred = e; setTimeout(() => show(false), 1500); });
  window.addEventListener("appinstalled", () => { later(); close(); });
  const ua = navigator.userAgent || "";
  // ব্রাউজার beforeinstallprompt না পাঠালেও popup দেখায় (Install চাপলে ব্রাউজার মেনুর নির্দেশ দেখায়)
  setTimeout(() => { if (!deferred && !/iPad|iPhone|iPod/.test(ua)) show(false); }, 3500);
  if (/iPad|iPhone|iPod/.test(ua) && !standalone()) setTimeout(() => show(true), 2500);
}
