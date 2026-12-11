/*
 * GoChance extension: fills the empty fields of the current page with the applicant profile.
 * Never presses a button, never submits, never touches password or payment fields.
 */
(function (g) {
  var M = g.GoChanceMatch;

  function text(el) {
    return el ? (el.textContent || "").replace(/\s+/g, " ").trim().slice(0, 120) : "";
  }

  function labelOf(el) {
    if (el.labels && el.labels.length) return text(el.labels[0]);
    var by = el.getAttribute("aria-labelledby");
    if (by) return by.split(/\s+/).map(function (id) { return text(document.getElementById(id)); }).join(" ").trim();
    var wrap = el.closest("label");
    if (wrap) return text(wrap);
    // Google Forms and similar: the question title sits in the same list item.
    var item = el.closest("[role=listitem], fieldset, .form-group, .field");
    var head = item && item.querySelector("[role=heading], legend, label, .label");
    return text(head);
  }

  function describe(el) {
    var r = el.getBoundingClientRect();
    return {
      tag: el.tagName.toLowerCase(),
      type: el.getAttribute("type") || "",
      name: el.getAttribute("name") || "",
      id: el.id || "",
      autocomplete: el.getAttribute("autocomplete") || "",
      label: labelOf(el),
      placeholder: el.getAttribute("placeholder") || "",
      aria: el.getAttribute("aria-label") || "",
      disabled: el.disabled,
      readOnly: el.readOnly,
      hidden: r.width === 0 && r.height === 0,
    };
  }

  // Through the native setter, so React/Vue forms see the change.
  function setValue(el, value) {
    var proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : el instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, value);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }

  g.GoChanceFill = function (profile) {
    var filled = 0;
    var unmatched = [];
    var fields = document.querySelectorAll("input, textarea, select");
    for (var i = 0; i < fields.length; i++) {
      var el = fields[i];
      var d = describe(el);
      if (M.skip(d)) continue;
      var key = M.keyFor(d);
      var value = key ? profile[key] : null;
      var empty = el.tagName === "SELECT" ? el.selectedIndex <= 0 : !el.value;
      if (!empty) continue; // never overwrite what is already there
      if (value == null || value === "") {
        if (d.label || d.placeholder || d.aria) unmatched.push(d.label || d.aria || d.placeholder);
        continue;
      }
      if (el.tagName === "SELECT") {
        var idx = M.optionIndex(el.options, value);
        if (idx < 0) {
          unmatched.push(d.label || d.aria || d.name);
          continue;
        }
        setValue(el, el.options[idx].value);
      } else {
        setValue(el, value);
      }
      el.style.outline = "2px solid #16a34a";
      el.style.outlineOffset = "1px";
      filled++;
    }
    return { filled: filled, unmatched: unmatched.filter(function (x, k, a) { return x && a.indexOf(x) === k; }).slice(0, 20) };
  };
})(globalThis);
