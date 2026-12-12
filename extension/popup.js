var $ = function (id) { return document.getElementById(id); };
var msg = function (k, subs) { return chrome.i18n.getMessage(k, subs) || k; };

document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = msg(el.dataset.i18n); });
$("profileLink").href = GOCHANCE_SITE + "/apply-profile#extension";

function show(hasKey) {
  $("setup").hidden = hasKey;
  $("main").hidden = !hasKey;
}

chrome.storage.local.get("key").then(function (s) { show(!!s.key); });

$("save").onclick = function () {
  var key = $("key").value.trim();
  if (!/^gc_[A-Za-z0-9_-]{43}$/.test(key)) {
    $("key").setCustomValidity(msg("badKey"));
    $("key").reportValidity();
    return;
  }
  chrome.storage.local.set({ key: key }).then(function () { show(true); });
};

$("forget").onclick = function () {
  chrome.storage.local.remove("key").then(function () { show(false); });
};

function result(text, cls) {
  $("result").textContent = text;
  $("result").className = cls || "";
}

$("fill").onclick = async function () {
  $("unmatched").textContent = "";
  result(msg("loading"));
  var key = (await chrome.storage.local.get("key")).key;
  var res;
  try {
    res = await fetch(GOCHANCE_SITE + "/api/extension/profile", { headers: { Authorization: "Bearer " + key } });
  } catch (e) {
    return result(msg("network"), "err");
  }
  if (res.status === 401) {
    await chrome.storage.local.remove("key");
    show(false);
    return result(msg("keyRevoked"), "err");
  }
  if (res.status === 402) return result(msg("needPro"), "err");
  if (!res.ok) return result(msg("network"), "err");
  var profile = (await res.json()).profile;

  var tab = (await chrome.tabs.query({ active: true, currentWindow: true }))[0];
  var runs;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id, allFrames: true }, files: ["match.js", "fill.js"] });
    runs = await chrome.scripting.executeScript({
      target: { tabId: tab.id, allFrames: true },
      func: function (p) { return globalThis.GoChanceFill(p); },
      args: [profile],
    });
  } catch (e) {
    return result(msg("cantFill"), "err");
  }
  var filled = 0;
  var unmatched = [];
  runs.forEach(function (r) {
    if (!r.result) return;
    filled += r.result.filled;
    unmatched = unmatched.concat(r.result.unmatched);
  });
  result(msg("filled", [String(filled)]), filled ? "ok" : "");
  if (unmatched.length) {
    var head = document.createElement("p");
    head.className = "note";
    head.textContent = msg("notFilled");
    $("unmatched").before(head);
    unmatched.slice(0, 15).forEach(function (u) {
      var li = document.createElement("li");
      li.textContent = u;
      $("unmatched").append(li);
    });
  }
};
