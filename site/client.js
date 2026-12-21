const compareText = (value) => value.normalize("NFKD").replace(/\p{M}/gu, "").toLocaleLowerCase("en-US");
const searchTerms = (value) => compareText(value).trim().split(/\s+/);

const filters = document.querySelector("[data-event-filters]");

if (filters) {
  const cards = [...document.querySelectorAll("[data-event]")];
  const count = document.querySelector("[data-filter-count]");
  const noMatches = document.querySelector("[data-no-matches]");
  const clear = document.querySelector("[data-clear-filters]");
  const search = filters.elements.namedItem("search");

  const names = cards.map((card) => compareText(card.dataset.search));

  function update() {
    const terms = searchTerms(search.value);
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

    count.textContent = `${visible} ${visible === 1 ? "event" : "events"}`;
    noMatches.hidden = visible > 0;
  }

  filters.addEventListener("input", update);
  filters.addEventListener("submit", (event) => {
    event.preventDefault();
    update();
  });
  clear.addEventListener("click", () => {
    filters.reset();
    update();
    search.focus();
  });

  filters.hidden = false;
  count.hidden = false;
  document.querySelector("[data-event-search-link]")?.setAttribute("href", "#event-search");
  update();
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
