(() => {
  const form = document.querySelector("#wings-visibility-form");
  const search = form?.querySelector("#wings-visibility-search");
  if (!search) return;

  const selectedOnly = form.querySelector("#wings-visibility-selected");
  const count = form.querySelector("#wings-visibility-count");
  const empty = form.querySelector("#wings-visibility-no-results");
  const format = new Intl.NumberFormat("fa");
  const normalize = (text) => text.normalize("NFKC").toLowerCase()
    .replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/\u200c/g, "").trim();
  const rows = [...form.querySelectorAll(".wings-visibility-charm")].map((row) => ({
    row,
    text: normalize(row.textContent),
    box: row.querySelector("input"),
  }));

  function refresh() {
    const term = normalize(search.value);
    let selected = 0;
    let visible = 0;
    for (const { row, text, box } of rows) {
      if (box.checked) selected += 1;
      row.hidden = !text.includes(term) || (selectedOnly.checked && !box.checked);
      if (!row.hidden) visible += 1;
    }
    count.textContent = `${format.format(selected)} چارم انتخاب شده`;
    empty.hidden = visible > 0;
  }

  search.closest(".wings-visibility-search").hidden = false;
  search.addEventListener("input", refresh);
  form.addEventListener("change", refresh);
  refresh();
})();
