
const STATUS_LABELS = {
  todo: "To Do",
  in_progress: "In Progress",
  client_review: "Waiting on Client",
  blocked: "Blocked",
  done: "Done"
};

const MONTHS = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"
];

let originalItems = [];
let people = [];
let clients = [];
let today = "";
let currentMode = "normal";

const $ = (id) => document.getElementById(id);

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  })[char]);
}

function formatDue(date) {
  const [, month, day] = date.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

function getPersonNames(initials) {
  return initials.map(code => {
    const person = people.find(p => p.initials === code);
    return person ? person.name : code;
  });
}

function isOverdue(item) {
  return item.status !== "done" && item.due < today;
}

function getCurrentItems() {
  if (currentMode === "empty") return [];

  if (currentMode === "overloaded") {
    return Array.from({ length: 5 }, (_, index) =>
      originalItems.map(item => ({
        ...item,
        id: `${item.id}-${index + 1}`
      }))
    ).flat();
  }

  return originalItems;
}

function renderStats(items) {
  const active = items.filter(item => item.status !== "done");

  $("total-count").textContent = items.length;

  $("overdue-count").textContent =
    active.filter(isOverdue).length;

  $("blocked-count").textContent =
    items.filter(item => item.status === "blocked").length;

  $("today-count").textContent =
    active.filter(item => item.due === today).length;
}

function renderAttention(items) {
  const important = items
    .filter(item =>
      item.status !== "done" &&
      (
        isOverdue(item) ||
        item.status === "blocked" ||
        item.priority === "urgent" ||
        item.status === "client_review"
      )
    )
    .sort((a, b) => {
      const score = item =>
        (isOverdue(item) ? 4 : 0) +
        (item.status === "blocked" ? 3 : 0) +
        (item.priority === "urgent" ? 2 : 0);

      return score(b) - score(a);
    })
    .slice(0, 6);

  $("attention-list").innerHTML = important.length
    ? important.map(item => {
        const label = isOverdue(item)
          ? "Overdue"
          : item.status === "blocked"
            ? "Blocked"
            : item.status === "client_review"
              ? "Waiting on Client"
              : "Urgent";

        const css = isOverdue(item) || item.status === "blocked"
          ? "blocked"
          : item.status === "client_review"
            ? "client_review"
            : "urgent";

        return `
          <article class="attention-item">
            <div>
              <strong>${escapeHtml(item.title)}</strong>
              <p>${escapeHtml(item.id)} · ${escapeHtml(item.client)}</p>
            </div>
            <span class="status ${css}">${label}</span>
          </article>
        `;
      }).join("")
    : `<p>No urgent work needs attention right now.</p>`;
}

function renderRows(items) {
  $("rows").innerHTML = items.map(item => {
    const owners = getPersonNames(item.owners);

    const dueClass = isOverdue(item) ? "is-overdue" : "";

    return `
      <tr class="${item.status === "done" ? "is-done" : ""}">
        <td class="id">${escapeHtml(item.id)}</td>

        <td>
          <div class="title">${escapeHtml(item.title)}</div>
          <small class="client">
            ${escapeHtml(item.brand)} · ${escapeHtml(item.type)}
          </small>
        </td>

        <td class="client">${escapeHtml(item.client)}</td>

        <td>
          <span class="status ${item.status}">
            ${STATUS_LABELS[item.status] || item.status}
          </span>
        </td>

        <td>
          <span class="priority ${item.priority}">
            ${escapeHtml(item.priority)}
          </span>
        </td>

        <td class="owners" title="${escapeHtml(owners.join(", "))}">
          ${escapeHtml(item.owners.join(" · "))}
        </td>

        <td class="due ${dueClass}">
          ${formatDue(item.due)}
        </td>
      </tr>
    `;
  }).join("");
}

function renderTable() {
  const items = getCurrentItems();

  const search = $("search-input").value.toLowerCase().trim();
  const client = $("client-filter").value;
  const status = $("status-filter").value;
  const priority = $("priority-filter").value;

  const filtered = items.filter(item => {
    const matchesSearch = [
      item.id,
      item.title,
      item.client,
      item.brand,
      item.type
    ].join(" ").toLowerCase().includes(search);

    return matchesSearch &&
      (!client || item.client === client) &&
      (!status || item.status === status) &&
      (!priority || item.priority === priority);
  });

  renderRows(filtered);

  $("empty-state").hidden = filtered.length !== 0;

  $("results-count").textContent =
    `Showing ${filtered.length} of ${items.length} jobs`;

  $("subtitle").textContent =
    `${items.length} items across ${clients.length} clients`;

  $("today-date").textContent = formatDue(today);

  if (currentMode === "normal" && !search && !client && !status && !priority) {
    renderStats(items);
    renderAttention(items);
  } else {
    renderStats(filtered);
    renderAttention(filtered);
  }
}

function renderClients() {
  $("client-filter").innerHTML =
    `<option value="">All Clients</option>` +
    clients.map(client =>
      `<option value="${escapeHtml(client.name)}">${escapeHtml(client.name)}</option>`
    ).join("");

  $("client-links").innerHTML = clients.map(client => `
    <a href="#" class="nav-link client-nav"
       data-client="${escapeHtml(client.name)}">
       ◇ <span>${escapeHtml(client.name)}</span>
    </a>
  `).join("");

  document.querySelectorAll(".client-nav").forEach(link => {
    link.addEventListener("click", event => {
      event.preventDefault();
      $("client-filter").value = link.dataset.client;
      renderTable();
    });
  });
}

function setupFilters() {
  ["search-input", "client-filter", "status-filter", "priority-filter"]
    .forEach(id => {
      $(id).addEventListener("input", renderTable);
      $(id).addEventListener("change", renderTable);
    });

  $("reset-filters").addEventListener("click", () => {
    $("search-input").value = "";
    $("client-filter").value = "";
    $("status-filter").value = "";
    $("priority-filter").value = "";
    renderTable();
  });

  $("view-mode").addEventListener("change", event => {
    currentMode = event.target.value;
    renderTable();
  });
}

function setupTheme() {
  const button = $("theme-toggle");

  if (localStorage.getItem("workspace-theme") === "dark") {
    document.body.classList.add("dark");
  }

  function updateIcon() {
    button.textContent = document.body.classList.contains("dark")
      ? "☀"
      : "☾";
  }

  updateIcon();

  button.addEventListener("click", () => {
    document.body.classList.toggle("dark");

    const theme = document.body.classList.contains("dark")
      ? "dark"
      : "light";

    localStorage.setItem("workspace-theme", theme);
    updateIcon();
  });
}

async function main() {
  try {
    const [workResponse, peopleResponse] = await Promise.all([
      fetch("data/work-items.json"),
      fetch("data/people-and-clients.json")
    ]);

    if (!workResponse.ok || !peopleResponse.ok) {
      throw new Error("Could not load project data.");
    }

    const workData = await workResponse.json();
    const peopleData = await peopleResponse.json();

    today = workData.today;
    originalItems = workData.items;
    people = peopleData.people;
    clients = peopleData.clients;

    renderClients();
    setupFilters();
    setupTheme();
    renderTable();

  } catch (error) {
    console.error(error);
    $("subtitle").textContent = "Unable to load workspace data.";
    $("rows").innerHTML = `
      <tr><td colspan="7">Error loading data. Check your JSON files and server.</td></tr>
    `;
  }
}

main();
