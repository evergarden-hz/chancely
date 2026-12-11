/*
 * GoChance extension: which profile value belongs in a form field.
 * Pure functions over a plain field description, so they can be tested without a browser
 * (tests/extension.test.ts). Loaded into the page before fill.js.
 */
(function (g) {
  // Field types the extension never types into.
  var FILLABLE_TYPES = ["", "text", "email", "tel", "search", "url", "number"];
  // Passwords, payment and one-time codes: skipped by name too, not only by type.
  var SENSITIVE = /(passw|parol|пароль|card|cvv|cvc|\bcsc\b|iban|\bpin\b|secret|one ?time|\botp\b|\bssn\b|security code)/;
  // Questions about someone else (parent, teacher...) are not the applicant's data.
  var OTHER_PERSON = /(parent|mother|father|guardian|teacher|counsel|recommend|referee|emergency|sibling|родител|мать|матер|отец|отца|опекун|учител|ota-ona|otasi|onasi|o'qituvchi)/;

  var AUTOCOMPLETE = {
    "given-name": "first_name",
    "family-name": "last_name",
    name: "full_name",
    email: "email",
    tel: "phone",
    "tel-national": "phone",
    "address-level2": "city",
    "country-name": "country",
    country: "country_code",
  };

  // Order matters: the first rule that matches wins.
  var RULES = [
    ["full_name", / full ?name | фио | имя и фамилия | ism familiya | to'?liq ism |^ (your ?name|name|applicant name|student name) $/],
    // Not in the profile: listed as "not filled" instead of getting the country or phone.
    ["phone_code", / country code | dial code | phone code /],
    ["email", / e ?mail | почта | эл почт| pochta /],
    ["phone", / phone | mobile | tel | telephone | telefon | телефон /],
    ["first_name", / first ?name | given ?name | fore ?name | fname | имя | ism /],
    ["last_name", / last ?name | family ?name | sur ?name | lname | фамилия | familiya /],
    ["school", / school | maktab | школа | школы | lyceum | лицей | litsey /],
    ["gpa", / gpa | grade average | average grade | средний балл | o ?rtacha ball /],
    ["test_ielts", / ielts /],
    ["test_toefl", / toefl /],
    ["test_duolingo", / duolingo /],
    ["test_sat", / sat /],
    ["test_act", / act score | act composite /],
    ["test_topik", / topik /],
    ["test_jlpt", / jlpt /],
    ["test_hsk", / hsk /],
    ["test_yos", / yos /],
    ["test_dtm", / dtm /],
    ["city", / city | town | город | shahar /],
    ["country", / citizenship | nationality | country | гражданство | страна | fuqarolik | davlat /],
  ];

  /** Lower case, camelCase and punctuation split into words, padded with spaces. */
  function normalize(s) {
    if (!s) return "";
    var t = String(s)
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .toLowerCase()
      .replace(/[ʻʼ‘’`]/g, "'")
      .replace(/[^a-zа-яё0-9']+/g, " ")
      .trim();
    return t ? " " + t + " " : "";
  }

  /** d: {tag, type, name, id, autocomplete, label, placeholder, aria, disabled, readOnly, hidden} */
  function skip(d) {
    var type = (d.type || "").toLowerCase();
    if (d.disabled || d.readOnly || d.hidden) return true;
    if (d.tag === "input" && FILLABLE_TYPES.indexOf(type) < 0) return true;
    var ac = (d.autocomplete || "").toLowerCase();
    if (/(^|\s)(cc-|new-password|current-password|one-time-code)/.test(ac)) return true;
    var hay = normalize([d.name, d.id, d.label, d.placeholder, d.aria].join(" "));
    return SENSITIVE.test(hay);
  }

  function keyFor(d) {
    var all = normalize([d.label, d.aria, d.placeholder, d.name, d.id].join(" "));
    if (OTHER_PERSON.test(all)) return null;
    var ac = (d.autocomplete || "").toLowerCase().split(/\s+/).pop();
    if (ac && AUTOCOMPLETE[ac]) return AUTOCOMPLETE[ac];
    // The visible label is the most reliable, then aria, placeholder, then the code name.
    var sources = [d.label, d.aria, d.placeholder, [d.name, d.id].join(" ")];
    for (var i = 0; i < sources.length; i++) {
      var s = normalize(sources[i]);
      if (!s) continue;
      for (var j = 0; j < RULES.length; j++) if (RULES[j][1].test(s)) return RULES[j][0];
    }
    return null;
  }

  /** The option of a <select> that matches a value (by text or value, ignoring case). */
  function optionIndex(options, value) {
    var v = String(value).trim().toLowerCase();
    for (var i = 0; i < options.length; i++) {
      var o = options[i];
      if (String(o.value).trim().toLowerCase() === v || String(o.text).trim().toLowerCase() === v) return i;
    }
    return -1;
  }

  g.GoChanceMatch = { normalize: normalize, skip: skip, keyFor: keyFor, optionIndex: optionIndex };
})(globalThis);
