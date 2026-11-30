"use strict";
const el = id => document.getElementById(id);
let filters = {}, offset = 0, historyVersion = 0, patchVersion = 0, selected;

async function api(route, args = {}) {
  const res = await fetch(`${route}?${new URLSearchParams(args)}`);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
function span(text, cls) {
  const s = document.createElement("span");
  s.className = cls;
  s.textContent = text;
  return s;
}
function clearPatch() {
  el("diff").replaceChildren();
  el("details").hidden = true;
  el("details").open = false;
  el("intro").textContent = "";
  el("reader").scrollTop = el("reader").scrollLeft = 0;
}
async function showPatch(args, row, heading) {
  const version = ++patchVersion;
  selected?.removeAttribute("aria-current");
  selected = row;
  selected?.setAttribute("aria-current", "true");
  el("heading").textContent = heading;
  clearPatch();
  el("status").textContent = "Loading patch...";
  try {
    const data = await api("patch", args);
    if (version !== patchVersion) return;
    const fragment = document.createDocumentFragment();
    // Group adjacent lines to avoid a DOM node for every line of a large patch.
    const groups = [];
    const start = data.text.search(/^diff --git /m);
    if (start > 0) {
      el("intro").textContent = data.text.slice(0, start).trimEnd();
      el("details").hidden = false;
    }
    for (const line of data.text.slice(Math.max(start, 0)).split("\n")) {
      const cls = line.startsWith("diff --git ") ? "file" :
        ({"+": "add", "-": "del", "@": "hunk"})[line[0]] || "";
      if (groups.at(-1)?.cls === cls) groups.at(-1).lines.push(line);
      else groups.push({cls, lines: [line]});
    }
    for (const g of groups) fragment.append(span(g.lines.join("\n") + "\n", g.cls));
    el("diff").append(fragment);
    el("status").textContent = data.truncated ? "Preview limited to the first 1 MiB." :
      data.text ? "" : "No file changes.";
  } catch (e) { if (version === patchVersion) el("status").textContent = e.message; }
}
async function load(reset) {
  const version = ++historyVersion;
  if (reset) {
    filters = {scope: el("mode").value, q: el("query").value, first: el("first").checked ? "1" : "0"};
    const comparing = el("mode").value === "compare";
    for (const label of document.querySelectorAll(".compare")) label.hidden = !comparing;
    if (comparing) Object.assign(filters, {base: el("base").value, tip: el("tip").value});
    el("combined").hidden = !comparing;
    offset = 0;
    ++patchVersion;
    el("list").replaceChildren();
    clearPatch();
    el("heading").textContent = "Commit details";
    el("status").textContent = "Select a commit to inspect its patch.";
    if (comparing) combined();
  }
  el("more").hidden = true;
  el("count").textContent = "Loading...";
  try {
    const data = await api("history", {...filters, offset});
    if (version !== historyVersion) return;
    const fragment = document.createDocumentFragment();
    for (const [graph, oid, subject, author, date, refs] of data.rows) {
      const r = document.createElement(oid ? "button" : "div");
      r.className = oid ? "commit" : "edge";
      r.append(span(graph, "graph"));
      if (oid) {
        const content = span(subject || "(no subject)", "summary");
        r.append(content, span([refs, author, date, oid.slice(0, 9)].filter(Boolean).join(" · "), "meta"));
        r.title = subject;
        r.onclick = () => showPatch({oid}, r, `${subject || "(no subject)"} · ${oid.slice(0, 9)}`);
        offset++;
      }
      fragment.append(r);
    }
    el("list").append(fragment);
    el("count").textContent = offset ? `${offset} shown` : "No matching commits";
    el("more").hidden = !data.more;
    if (reset && !filters.base) el("list").querySelector("button")?.click();
  } catch (e) {
    if (version === historyVersion) {
      el("count").textContent = e.message;
      el("more").hidden = reset;
    }
  }
}
function combined() {
  showPatch({base: filters.base, tip: filters.tip}, null, "Changes since branch point");
}
el("combined").onclick = combined;
el("wrap").onclick = () => {
  el("wrap").setAttribute("aria-pressed", String(el("reader").classList.toggle("wrapped")));
};
el("focus").onclick = () => {
  const active = document.body.classList.toggle("focused");
  el("focus").setAttribute("aria-pressed", String(active));
  el("focus").textContent = active ? "Show history" : "Focus diff";
};
document.addEventListener("keydown", e => {
  if (e.key === "Escape" && document.body.classList.contains("focused")) {
    el("focus").click();
    el("focus").focus();
  }
});
el("filters").onsubmit = e => { e.preventDefault(); load(true); };
for (const id of ["mode", "base", "tip", "first"]) el(id).onchange = () => load(true);
el("more").onclick = () => load(false);
el("list").onkeydown = e => {
  if (!["ArrowDown", "ArrowUp"].includes(e.key)) return;
  const rows = [...el("list").querySelectorAll("button")];
  const next = rows[rows.indexOf(e.target) + (e.key === "ArrowDown" ? 1 : -1)];
  if (next) { e.preventDefault(); next.focus(); next.click(); }
};
(async () => {
  try {
    const info = await api("info");
    el("repo").textContent = info.repo;
    for (const ref of info.branches) {
      for (const id of ["base", "tip"]) el(id).add(new Option(ref.replace(/^refs\/(heads|remotes)\//, ""), ref));
    }
    el("mode").querySelector('[value="compare"]').disabled = info.branches.length < 2;
    const base = info.branches.find(ref => /^refs\/heads\/(main|master)$/.test(ref));
    if (base) el("base").value = base;
    const tip = info.branches.find(ref => ref !== el("base").value);
    if (tip) el("tip").value = tip;
    await load(true);
  } catch (e) { el("status").textContent = e.message; }
})();
