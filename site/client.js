const compareText = (value) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-US");
const searchTerms = (value) => compareText(value).trim().split(/\s+/);

const filters = document.querySelector("[data-event-filters]");

if (filters) {
  const cards = [...document.querySelectorAll("[data-event]")];
  const toolbar = document.querySelector("[data-filter-toolbar]");
  const count = document.querySelector("[data-filter-count]");
  const list = document.querySelector("[data-event-list]");
  const noMatches = document.querySelector("[data-no-matches]");
  const toolbarClear = document.querySelector("[data-toolbar-clear]");
  const search = filters.elements.namedItem("search");

  const names = cards.map((card) => compareText(card.dataset.search));

  function update() {
    const query = search.value.trim();
    const terms = searchTerms(query);
    const city = filters.elements.namedItem("city")?.value;
    const format = filters.elements.namedItem("format")?.value;
    const freeOnly = filters.elements.namedItem("price").value === "free";
    let visible = 0;

    cards.forEach((card, index) => {
      const matches = terms.every((term) => names[index].includes(term))
        && (!city || card.dataset.city === city)
        && (!format || card.dataset.format === format)
        && (!freeOnly || card.dataset.free === "true");
      card.hidden = !matches;
      if (matches) visible++;
    });

    const label = `${visible} ${visible === 1 ? "event" : "events"}`;
    if (count.textContent !== label) count.textContent = label;
    toolbarClear.hidden = !visible || !(query || city || format || freeOnly);
    list.hidden = visible === 0;
    noMatches.hidden = visible > 0;
  }

  filters.addEventListener("input", (event) => {
    if (!event.isComposing) update();
  });
  filters.addEventListener("compositionend", update);
  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    update();
  });
  function clearFilters() {
    filters.reset();
    update();
    search.focus();
  }
  document.querySelectorAll("[data-clear-filters]").forEach((button) => button.addEventListener("click", clearFilters));

  update();
  filters.hidden = false;
  toolbar.hidden = false;
  document.querySelector("[data-event-search-link]")?.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    requestAnimationFrame(() => search.focus({ preventScroll: true }));
  });
}

const cityFilter = document.querySelector("[data-city-filter]");

if (cityFilter) {
  const input = cityFilter.elements.namedItem("city-search");
  const cards = [...document.querySelectorAll("[data-directory-city]")];
  const names = cards.map((card) => compareText(card.dataset.directoryCity));
  const noMatches = document.querySelector("[data-city-no-matches]");

  function updateCities() {
    const terms = searchTerms(input.value);
    let found = false;
    cards.forEach((card, index) => {
      const matches = terms.every((term) => names[index].includes(term));
      card.hidden = !matches;
      if (matches) found = true;
    });
    noMatches.hidden = found;
  }

  cityFilter.addEventListener("input", updateCities);
  cityFilter.addEventListener("submit", (event) => {
    event.preventDefault();
    updateCities();
  });
  cityFilter.hidden = false;
  updateCities();
}
