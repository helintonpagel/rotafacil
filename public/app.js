const $ = (selector) => document.querySelector(selector);
const form = $("#form"),
  create = $("#create"),
  details = $("#details"),
  mode = $("#mode"),
  query = $("#query");
const modes = { STANDARD: "Padrão", EXPRESS: "Expressa", PICKUP: "Retirada no balcão" };
const statuses = { PENDING: "Pendente", IN_TRANSIT: "Em trânsito", DELIVERED: "Entregue", CANCELLED: "Cancelada" };
const counters = {
  ALL: "Todas",
  PENDING: "Pendentes",
  IN_TRANSIT: "Em trânsito",
  DELIVERED: "Entregues",
  CANCELLED: "Canceladas",
};
const icons = [
  "M3 7 12 2l9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10M8 5l8 5",
  "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M12 7v5l3 2",
  "M2 17V5h12v12H8M2 17h2m10-9h4l4 5v4h-2m-6 0h2M8 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0M20 18a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
  "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M8 12l3 3 5-6",
  "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M9 9l6 6m0-6-6 6",
];
let shipments = [],
  filter = "ALL",
  loading = false,
  saving = false;
const money = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const date = (value, full = false) =>
  new Date(value).toLocaleString("pt-BR", {
    timeZone: "America/Sao_Paulo",
    dateStyle: "short",
    timeStyle: full ? "medium" : "short",
  });
$("#today").textContent = new Date().toLocaleDateString("pt-BR", {
  timeZone: "America/Sao_Paulo",
  day: "numeric",
  month: "long",
  year: "numeric",
});
function el(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
async function api(path, method = "GET", data) {
  const res = await fetch("/api/" + path, {
    method,
    headers: data ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(data),
  });
  const result = await res.json();
  if (!res.ok) throw new Error(result.message || "Não foi possível concluir a operação.");
  return result;
}
function message(error) {
  return error instanceof TypeError ? "Falha de conexão. Verifique o servidor e atualize a lista." : error.message;
}
for (const [key, label] of Object.entries(modes)) {
  mode.add(new Option(label, key));
  form.elements.deliveryMode.add(new Option(label, key));
}
Object.entries(counters).forEach(([key, label], i) => {
  const button = el("button", label, key);
  // Os ícones são constantes locais. Os dados da API entram somente como texto.
  button.insertAdjacentHTML(
    "beforeend",
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
      icons[i] +
      '"/></svg>',
  );
  button.append(el("strong", "0"));
  button.onclick = () => {
    filter = key;
    render();
  };
  $("#stats").append(button);
});
function badge(status) {
  return el("span", statuses[status], "badge " + status);
}
function render() {
  for (const button of $("#stats").children) {
    const key = button.className;
    button.setAttribute("aria-pressed", String(key === filter));
    button.querySelector("strong").textContent = shipments.filter((s) => key === "ALL" || key === s.status).length;
  }
  const term = query.value.trim().toLowerCase();
  const list = shipments.filter(
    (s) =>
      (filter === "ALL" || s.status === filter) &&
      (!mode.value || mode.value === s.deliveryMode) &&
      [s.code, s.customer.name].some((t) => t.toLowerCase().includes(term)),
  );
  $("#rows").replaceChildren(
    ...list.map((s) => {
      const row = el("tr"),
        button = el("button", s.code);
      for (const value of [
        button,
        s.customer.name,
        modes[s.deliveryMode],
        money.format(s.freight),
        date(s.estimatedDeliveryAt),
        badge(s.status),
        "›",
      ]) {
        const cell = el("td");
        cell.append(value);
        row.append(cell);
      }
      row.onclick = () => openDetails(s.code);
      return row;
    }),
  );
  $("#empty").hidden = Boolean(list.length);
  $("#clear").hidden = !shipments.length;
  $("#hint").textContent = shipments.length
    ? "Tente outro código, cliente ou filtro."
    : "Use Nova encomenda para registrar a primeira entrega.";
  $("#count").textContent =
    list.length + " de " + shipments.length + (shipments.length === 1 ? " encomenda" : " encomendas");
}
function clearFilters() {
  query.value = "";
  mode.value = "";
  filter = "ALL";
  render();
}
$("#clear").onclick = clearFilters;
query.oninput = mode.onchange = render;
async function reload() {
  if (loading) return;
  loading = true;
  $("#reload").disabled = $("#new").disabled = true;
  $("#warning").textContent = "";
  try {
    shipments = await api("shipments");
    render();
  } catch (error) {
    $("#warning").textContent = message(error);
    $("#count").textContent = "Lista desatualizada";
  } finally {
    loading = false;
    $("#reload").disabled = $("#new").disabled = false;
  }
}
$("#reload").onclick = reload;
for (const group of ["origin", "destination"]) {
  const fields = el("fieldset"),
    grid = el("div", undefined, "grid");
  fields.append(el("legend", group === "origin" ? "Origem" : "Destino"), grid);
  for (const [key, title, max, optional] of [
    ["street", "Logradouro", 150],
    ["number", "Número ou S/N", 20],
    ["neighborhood", "Bairro", 100],
    ["city", "Cidade", 100],
    ["complement", "Complemento", 100, true],
    ["postalCode", "CEP", 9, true],
  ]) {
    const label = el("label", title + (optional ? " (opcional)" : ""));
    const input = el("input");
    input.name = group + "." + key;
    input.required = !optional;
    input.maxLength = max;
    if (key === "postalCode") {
      input.pattern = "[0-9]{5}-?[0-9]{3}";
      input.placeholder = "00000-000";
    }
    label.append(input);
    grid.append(label);
  }
  $("#addresses").append(fields);
}
function destinationLabel() {
  $("#addresses fieldset:last-child legend").textContent =
    form.elements.deliveryMode.value === "PICKUP" ? "Destino · ponto de retirada" : "Destino";
}
form.elements.deliveryMode.onchange = destinationLabel;
for (const modal of [create, details]) {
  modal.oncancel = (e) => {
    if (saving) e.preventDefault();
  };
  for (const close of modal.querySelectorAll(".close"))
    close.onclick = () => {
      if (!saving) modal.close();
    };
}
$("#new").onclick = async () => {
  $("#new").disabled = true;
  $("#warning").textContent = "";
  try {
    const customers = await api("customers");
    if (!customers.length) throw new Error("Não há clientes cadastrados. Carregue a seed de clientes.");
    form.reset();
    destinationLabel();
    form.elements.customerId.replaceChildren(
      new Option("Selecione o cliente", ""),
      ...customers.map((c) => new Option(c.name + " · " + c.email, c.id)),
    );
    create.querySelector(".error").textContent = "";
    create.showModal();
    create.scrollTop = 0;
  } catch (error) {
    $("#warning").textContent = message(error);
  } finally {
    $("#new").disabled = false;
  }
};
function address(a) {
  return [a.street + ", " + a.number, a.complement, a.neighborhood, a.city, a.postalCode].filter(Boolean).join(" · ");
}
function show(s) {
  $("#code").textContent = s.code;
  const summary = el("div", undefined, "grid");
  for (const [key, value] of [
    ["Cliente", s.customer.name],
    ["Status", badge(s.status)],
    ["Modalidade", modes[s.deliveryMode]],
    ["Frete", money.format(s.freight)],
    ["Peso", s.weightKg.toLocaleString("pt-BR") + " kg"],
    ["Valor declarado", money.format(s.declaredValue)],
    ["Cadastro", date(s.createdAt, true)],
    [s.deliveryMode === "PICKUP" ? "Disponível desde" : "Previsão de entrega", date(s.estimatedDeliveryAt, true)],
    ["Origem", address(s.origin)],
    ["Destino", address(s.destination)],
  ]) {
    const item = el("div");
    item.append(el("small", key), value);
    summary.append(item);
  }
  const history = el("ol");
  for (const event of s.history) {
    const li = el("li");
    li.append(
      el("strong", statuses[event.resultingStatus]),
      el("small", date(event.occurredAt, true)),
      el("p", event.notification?.message ?? "Notificação ausente."),
    );
    history.append(li);
  }
  $("#info").replaceChildren(summary, el("h3", "Histórico e notificações"), history);
  $("#actions").replaceChildren();
  for (const next of s.allowedNextStatuses) {
    const cancel = next === "CANCELLED";
    const label = {
      IN_TRANSIT: "Despachar",
      CANCELLED: "Cancelar encomenda",
      DELIVERED: s.deliveryMode === "PICKUP" ? "Confirmar retirada" : "Confirmar entrega",
    }[next];
    const button = el("button", label, cancel ? "danger" : "primary");
    button.onclick = () => {
      if (cancel && !window.confirm("Cancelar a encomenda " + s.code + "? Esta ação é definitiva.")) return;
      save(details, "shipments/" + encodeURIComponent(s.code) + "/status", "PATCH", { status: next });
    };
    $("#actions").append(button);
  }
  details.querySelector(".error").textContent = "";
  if (!details.open) details.showModal();
  details.scrollTop = 0;
}
let request = 0;
async function openDetails(code) {
  const id = ++request;
  $("#warning").textContent = "";
  try {
    const s = await api("shipments/" + encodeURIComponent(code));
    if (id === request && !create.open) show(s);
  } catch (error) {
    $("#warning").textContent = message(error);
  }
}
async function save(modal, path, method, data) {
  if (saving) return;
  saving = true;
  const buttons = modal.querySelectorAll("button");
  buttons.forEach((b) => (b.disabled = true));
  try {
    const s = await api(path, method, data);
    if (create.open) {
      create.close();
      clearFilters();
    }
    show(s);
    void reload();
  } catch (error) {
    const box = modal.querySelector(".error");
    box.textContent = message(error);
    box.scrollIntoView({ block: "nearest" });
  } finally {
    saving = false;
    buttons.forEach((b) => (b.disabled = false));
  }
}
form.onsubmit = (e) => {
  e.preventDefault();
  const fields = new FormData(form),
    data = { origin: {}, destination: {} };
  for (const [name, value] of fields) {
    const [group, key] = name.split(".");
    if (key) data[group][key] = value.trim() || null;
    else data[name] = group === "deliveryMode" ? value : Number(value);
  }
  save(create, "shipments", "POST", data);
};
reload();
