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

const submission = document.querySelector("[data-event-submission]");

if (submission) {
  const draftAddress = submission.dataset.submissionMailto;
  const title = submission.elements.namedItem("title");
  const registration = submission.elements.namedItem("url");
  const button = submission.querySelector('button[type="submit"]');
  const feedback = submission.querySelector("[data-submission-feedback]");
  const feedbackHeading = feedback.querySelector("h2");
  const feedbackText = feedback.querySelector("p");

  function showFeedback(state, heading, text) {
    feedback.dataset.state = state;
    feedbackHeading.textContent = heading;
    feedbackText.textContent = text;
    feedback.hidden = false;
    feedback.focus();
  }

  title.addEventListener("input", () => title.setCustomValidity(""));
  registration.addEventListener("input", () => registration.setCustomValidity(""));

  submission.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (button.disabled) return;

    if (!title.value.trim()) {
      title.setCustomValidity("Enter an event title.");
      title.reportValidity();
      return;
    }

    let url;
    try {
      url = new URL(registration.value.trim());
    } catch {
      // The field validation below also handles URLs the browser cannot parse.
    }
    if (url?.protocol !== "https:" || url.username || url.password) {
      registration.setCustomValidity("Enter a public HTTPS event or registration URL.");
      registration.reportValidity();
      return;
    }

    const values = new FormData(submission);
    const fields = {
      title: title.value.trim(),
      url: url.href,
      city: values.get("city"),
      startDate: values.get("startDate"),
      website: values.get("website") ?? "",
    };

    if (draftAddress) {
      const city = submission.elements.namedItem("city").selectedOptions[0].textContent.trim();
      const subject = encodeURIComponent("AI Event Scout event submission");
      const body = encodeURIComponent([
        `Event title: ${fields.title}`,
        `Start date: ${fields.startDate}`,
        `Location: ${city}`,
        `Official URL: ${fields.url}`,
      ].join("\r\n"));
      showFeedback("draft", "Finish in your email app", "Send the draft to submit your event for review.");
      window.location.href = `${draftAddress}?subject=${subject}&body=${body}`;
      return;
    }

    feedback.hidden = true;
    submission.setAttribute("aria-busy", "true");
    button.disabled = true;
    button.textContent = "Submitting…";
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15_000);
    let response;
    let result;
    try {
      response = await fetch(submission.dataset.eventSubmission, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "omit",
        redirect: "error",
        signal: controller.signal,
        body: JSON.stringify(fields),
      });
      result = await response.json();
    } catch {
      // Use the status if the server replied and a default message otherwise.
    } finally {
      clearTimeout(timeout);
      submission.removeAttribute("aria-busy");
      button.disabled = false;
      button.textContent = "Submit event";
    }

    const accepted = response?.status === 202;
    const message = accepted ? result?.message : result?.error;
    if (accepted) submission.reset();
    const text = typeof message === "string" && message.trim()
      ? message
      : accepted ? "Your event is queued for review." : "Try again in a moment.";
    showFeedback(
      accepted ? "success" : "error",
      accepted ? "Submission received" : "Couldn’t submit the event",
      text,
    );
  });

  button.disabled = false;
}
