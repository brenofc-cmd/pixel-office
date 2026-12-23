// What a permission request is about to do, shown before its buttons (chat card and inbox): the whole command,
// the file, or the tool's data. Everything goes in as text, never as HTML.
const askDetail = (() => {
  const scrolled = new Map(); // request + place + block → scroll position (lists are rebuilt while the boss reads)
  const COMMAND = ["Bash", "PowerShell"], FILE = ["Edit", "MultiEdit", "Write", "NotebookEdit"];
  // characters that hide or reorder text on screen are written out, so what is read is what runs
  // (space, line break and tab are the only invisible ones left as they are)
  const INVISIBLE = /(?![ \n\t])[\p{Default_Ignorable_Code_Point}\p{Cf}\p{Cc}\p{Co}\p{Cs}\p{Z}]/gu;
  const lines = (s) => s.replace(/\r\n/g, "\n");
  const plain = (s) => lines(s).replace(INVISIBLE, (c) => `⟨U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, "0")}⟩`);
  const value = (v) => (typeof v === "string" ? v : JSON.stringify(v, null, 2) ?? String(v));
  const fields = (list) => list.map(([k, v]) => { const s = value(v); return s.includes("\n") ? `${k}:\n${s}` : `${k}: ${s}`; }).join("\n");

  const el = (tag, cls, text) => { const x = document.createElement(tag); x.className = cls; if (text !== undefined) x.textContent = text; return x; };

  function block(host, label, text, key) {
    const shown = plain(text), pre = el("pre", "ask-code", shown);
    const hint = el("div", "ask-long", t("ui.chat.ask.long", { lines: shown.split("\n").length, chars: shown.length }));
    pre.tabIndex = 0;
    hint.hidden = true;
    pre.addEventListener("scroll", () => scrolled.set(key, pre.scrollTop));
    new ResizeObserver(() => {
      if (!pre.clientHeight) return; // not on screen
      const long = pre.scrollHeight > pre.clientHeight + 1;
      if (scrolled.has(key)) pre.scrollTop = scrolled.get(key);
      if (hint.hidden !== long) return;
      hint.hidden = !long;
      if (chatBody.contains(pre)) scrollDown(); // the notice takes a line: keep the buttons in view
    }).observe(pre);
    host.append(el("div", "ask-label", label), pre, hint);
  }

  return (ask, place) => {
    const host = el("div", "ask-detail");
    const input = ask.input && typeof ask.input === "object" ? ask.input : {};
    const main = COMMAND.includes(ask.toolName) ? "command" : FILE.includes(ask.toolName) ? (ask.toolName === "NotebookEdit" ? "notebook_path" : "file_path") : null;
    const known = main && typeof input[main] === "string";
    // in a command the description is the agent talking about it; in other tools it can be part of the data
    const said = [...new Set([ask.description, known && main === "command" ? input.description : ""].filter((s) => typeof s === "string" && s))];
    const rest = Object.entries(input).filter(([k]) => !(known && (k === main || (main === "command" && k === "description"))));
    const key = (n) => `${ask.requestId}:${place}:${n}`;
    const texts = [known ? input[main] : "", fields(rest), ...said];
    if (texts.some((s) => plain(s) !== lines(s))) host.append(el("div", "ask-warn", t("ui.chat.ask.invisible")));
    if (known) block(host, t(`ui.chat.ask.${main === "command" ? "command" : "file"}`), input[main], key("main"));
    if (rest.length) block(host, t(`ui.chat.ask.${known ? "other" : "data"}`, { tool: ask.toolName }), fields(rest), key("rest"));
    if (!known && !rest.length) host.append(el("div", "ask-label", t("ui.chat.ask.noData")));
    if (said.length) host.append(el("div", "ask-label", t("ui.chat.ask.agentSays")), el("div", "ask-said", plain(said.join("\n"))));
    return host;
  };
})();
