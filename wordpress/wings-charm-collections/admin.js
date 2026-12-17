(() => {
  const form = document.getElementById("wings-charm-collection");
  const config = document.getElementById("wings-charm-catalogue");
  if (!form || !config) return;

  const { products, limit } = JSON.parse(config.textContent);
  const catalogue = new Map(products.map((product) => [product.id, product]));
  const search = document.getElementById("wings-charm-search");
  const select = document.getElementById("wings-charm-product");
  const add = document.getElementById("wings-add-charm");
  const list = document.getElementById("wings-selected-charms");
  const count = document.getElementById("wings-charm-count");
  const value = form.elements.namedItem("products");
  const selected = value.value.split(",").map(Number).filter((id) => catalogue.has(id));
  const number = new Intl.NumberFormat("fa-IR");

  function normalize(text) {
    return text.toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\s\u200c]+/g, " ").trim();
  }

  function updateOptions() {
    const query = normalize(search.value);
    const options = products.filter(({ id, name, sku }) =>
      !selected.includes(id) && normalize(`${name} ${sku}`).includes(query),
    );
    select.replaceChildren(...options.map(({ id, name, sku }) =>
      new Option(sku ? `${name} (${sku})` : name, id),
    ));
    if (!options.length) select.add(new Option("چارمی پیدا نشد", ""));
    select.disabled = !options.length;
    add.disabled = !options.length || selected.length >= limit;
  }

  function action(label, charm, onClick, disabled = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "button";
    button.textContent = label;
    button.setAttribute("aria-label", `${label} ${charm}`);
    button.disabled = disabled;
    button.addEventListener("click", onClick);
    return button;
  }

  function move(index, offset, actionIndex) {
    const next = index + offset;
    [selected[index], selected[next]] = [selected[next], selected[index]];
    render();
    const buttons = list.children[next].querySelectorAll("button");
    (buttons[actionIndex].disabled ? buttons[1 - actionIndex] : buttons[actionIndex]).focus();
  }

  function render() {
    value.value = selected.join(",");
    list.replaceChildren(...selected.map((id, index) => {
      const { name, image } = catalogue.get(id);
      const row = document.createElement("li");
      if (image) {
        const thumbnail = document.createElement("img");
        thumbnail.src = image;
        thumbnail.alt = "";
        row.append(thumbnail);
      }
      const title = document.createElement("span");
      title.textContent = name;
      row.append(
        title,
        action("بالا", name, () => move(index, -1, 0), index === 0),
        action("پایین", name, () => move(index, 1, 1), index === selected.length - 1),
        action("حذف", name, () => {
          selected.splice(index, 1);
          render();
          search.focus();
        }),
      );
      return row;
    }));
    count.textContent = `${number.format(selected.length)} از ${number.format(limit)} چارم انتخاب شده`;
    updateOptions();
  }

  search.addEventListener("input", updateOptions);
  search.addEventListener("keydown", (event) => {
    if (event.key !== "Enter") return;
    event.preventDefault();
    if (!select.disabled) select.focus();
  });
  add.addEventListener("click", () => {
    selected.push(Number(select.value));
    search.value = "";
    render();
    search.focus();
  });

  render();
  form.querySelector('[type="submit"]').disabled = false;
})();
