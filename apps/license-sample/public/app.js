const $ = (id) => document.getElementById(id);

const SCREENS = ["loading", "setup", "locked", "workspace"];
let current = null;
let noteLoaded = false;
let busy = false;
let copyResetTimer = null;

function showScreen(name) {
  for (const key of SCREENS) {
    $("screen-" + key).classList.toggle("hidden", key !== name);
  }
  $("status-pill").classList.toggle("hidden", name !== "workspace");
}

function setText(id, value) {
  $(id).textContent = value === null || value === undefined || value === "" ? "—" : String(value);
}

function setError(id, message) {
  const el = $(id);
  el.textContent = message || "";
  el.classList.toggle("hidden", !message);
}

function setNotice(id, message) {
  const el = $(id);
  el.textContent = message || "";
  el.classList.toggle("hidden", !message);
}

function formatDate(iso) {
  if (!iso) return "No expiry";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "No expiry";
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

function stateLabel(license, code) {
  if (code === "device_not_activated") return "Device inactive";
  if (license?.status === "revoked") return "Revoked";
  if (license?.status === "expired") return "Expired";
  if (license?.status === "active") return "Active";
  return "Not active";
}

async function localApi(path, options = {}) {
  try {
    const response = await fetch(path, {
      headers: { "Content-Type": "application/json" },
      ...options,
    });
    const data = await response.json().catch(() => ({}));
    return { ok: response.ok, status: response.status, data };
  } catch {
    return {
      ok: false,
      status: 0,
      data: { error: "Cannot reach the local app server. Is the sample app still running?" },
    };
  }
}

function showSetup(data) {
  current = data;
  showScreen("setup");
  $("setup-server").value = data.serverUrl || "http://127.0.0.1:3000";
  $("setup-app-key").value = data.appKey || "";
  $("setup-license-key").value = "";
  $("setup-device-name").textContent = data.deviceName || "This device";
  $("setup-device-id").textContent = data.deviceId || "";
  setError("setup-error", "");
  setNotice("setup-message", data.message || "");
  $("activate-button").disabled = false;
  $("activate-button").textContent = "Activate this device";
  window.setTimeout(() => {
    (data.appKey ? $("setup-license-key") : $("setup-app-key")).focus();
  }, 30);
}

function showLocked(data) {
  current = data;
  showScreen("locked");
  const license = data.license;
  $("locked-title").textContent =
    data.state === "unreachable" ? "Cannot reach the licensing server" : "This device is locked";
  $("locked-message").textContent =
    data.error || "The license could not be validated. Check the license in your account.";
  $("locked-message").classList.remove("hidden");

  $("locked-license").classList.toggle("hidden", !license);
  if (license) {
    setText("locked-app-name", license.app || "Quick Notes");
    const label = stateLabel(license, data.code);
    $("locked-status").textContent = label;
    $("locked-status").className =
      "pill " + (label === "Active" ? "pill-active" : label === "Expired" ? "pill-warn" : "pill-danger");
    setText("locked-plan", license.plan);
    setText("locked-devices", `${license.activationsUsed} of ${license.activationsLimit} in use`);
  }

  const codeEl = $("locked-code");
  codeEl.textContent = data.code ? `Reason code: ${data.code}` : "";
  codeEl.classList.toggle("hidden", !data.code);
  setError("locked-action-error", "");
  $("locked-reactivate").classList.toggle("hidden", data.code !== "device_not_activated");
  $("locked-retry").disabled = false;
  $("locked-retry").textContent = "Check again";
  $("locked-reactivate").disabled = false;
  $("locked-reactivate").textContent = "Activate this device again";
  $("locked-forget").disabled = false;
  $("locked-forget").textContent = "Use another license key";
}

function showWorkspace(data) {
  current = data;
  showScreen("workspace");
  const license = data.license || {};
  $("status-pill").textContent = data.offline ? "Offline" : "Active";
  $("status-pill").className = "pill " + (data.offline ? "pill-warn" : "pill-active");
  setText("active-app-name", license.app || "Quick Notes");
  setText("active-plan", license.plan || "—");
  setText("active-status-text", stateLabel(license, ""));
  $("active-status").textContent = stateLabel(license, "");
  $("active-status").className =
    "pill " + (license.status === "active" ? "pill-active" : "pill-danger");
  setText("active-expires", formatDate(license.expiresAt));
  setText(
    "active-devices",
    `${license.activationsUsed ?? 0} of ${license.activationsLimit ?? 0} in use`
  );
  $("active-key").textContent = license.key || "";
  setText("active-customer", license.customerName || "Licensed user");
  setText("active-device-name", data.deviceName || "This device");
  $("active-device-id").textContent = data.deviceId || "";
  setError("workspace-error", "");
  setNotice("workspace-message", data.message || "");

  const noteInput = $("note-input");
  if (!noteLoaded || document.activeElement !== noteInput) {
    noteInput.value = data.note ?? "";
    noteLoaded = true;
    $("note-status").textContent = "Saved";
  }

  $("copy-key").textContent = "Copy key";
  $("check-license").disabled = false;
  $("check-license").textContent = "Check license now";
  $("deactivate-device").disabled = false;
  $("deactivate-device").textContent = "Deactivate this device";
  $("save-note").disabled = false;
  $("save-note").textContent = "Save note";
}

function render(data) {
  if (data.state === "active") showWorkspace(data);
  else if (data.state === "invalid" || data.state === "unreachable") showLocked(data);
  else showSetup(data);
}

async function loadState() {
  showScreen("loading");
  const res = await localApi("/api/local/state");
  if (res.ok) {
    render(res.data);
  } else {
    showLocked({
      state: "unreachable",
      error: res.data.error || "Could not check the license.",
      code: "local_server_error",
    });
  }
}

$("setup-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  if (busy) return;
  setError("setup-error", "");
  setNotice("setup-message", "");
  const serverUrl = $("setup-server").value.trim();
  const appKey = $("setup-app-key").value.trim();
  const licenseKey = $("setup-license-key").value.trim();
  if (!serverUrl) return setError("setup-error", "Enter the licensing server URL.");
  if (!appKey) return setError("setup-error", "Enter the app key for this software.");
  if (!licenseKey) return setError("setup-error", "Enter your license key.");

  busy = true;
  const button = $("activate-button");
  button.disabled = true;
  button.textContent = "Activating…";
  const res = await localApi("/api/local/activate", {
    method: "POST",
    body: JSON.stringify({ serverUrl, appKey, licenseKey }),
  });
  busy = false;
  button.disabled = false;
  button.textContent = "Activate this device";
  if (res.ok && res.data.state === "active") {
    render(res.data);
    return;
  }
  setError("setup-error", res.data.error || "The license key could not be activated.");
});

$("locked-retry").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  setError("locked-action-error", "");
  const button = $("locked-retry");
  button.disabled = true;
  button.textContent = "Checking…";
  const res = await localApi("/api/local/check", { method: "POST" });
  busy = false;
  button.disabled = false;
  button.textContent = "Check again";
  if (res.ok) render(res.data);
  else setError("locked-action-error", res.data.error || "Could not check the license.");
});

$("locked-reactivate").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  setError("locked-action-error", "");
  const button = $("locked-reactivate");
  button.disabled = true;
  button.textContent = "Activating…";
  const res = await localApi("/api/local/activate", { method: "POST", body: "{}" });
  busy = false;
  button.disabled = false;
  button.textContent = "Activate this device again";
  if (res.ok && res.data.state === "active") render(res.data);
  else setError("locked-action-error", res.data.error || "Could not activate this device.");
});

$("locked-forget").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  setError("locked-action-error", "");
  const button = $("locked-forget");
  button.disabled = true;
  const res = await localApi("/api/local/forget", { method: "POST" });
  busy = false;
  button.disabled = false;
  if (res.ok) render(res.data);
  else setError("locked-action-error", res.data.error || "Could not clear the license key.");
});

$("check-license").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  setError("workspace-error", "");
  setNotice("workspace-message", "");
  const button = $("check-license");
  button.disabled = true;
  button.textContent = "Checking…";
  const res = await localApi("/api/local/check", { method: "POST" });
  busy = false;
  button.disabled = false;
  button.textContent = "Check license now";
  if (res.ok) render(res.data);
  else setError("workspace-error", res.data.error || "Could not check the license.");
});

$("deactivate-device").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  setError("workspace-error", "");
  setNotice("workspace-message", "");
  const button = $("deactivate-device");
  button.disabled = true;
  button.textContent = "Deactivating…";
  const res = await localApi("/api/local/deactivate", { method: "POST" });
  busy = false;
  button.disabled = false;
  button.textContent = "Deactivate this device";
  if (res.ok) render(res.data);
  else setError("workspace-error", res.data.error || "Could not deactivate this device.");
});

$("copy-key").addEventListener("click", async () => {
  const key = $("active-key").textContent;
  if (!key) return;
  try {
    await navigator.clipboard.writeText(key);
    window.clearTimeout(copyResetTimer);
    $("copy-key").textContent = "Copied";
    copyResetTimer = window.setTimeout(() => {
      $("copy-key").textContent = "Copy key";
    }, 1600);
  } catch {
    setError("workspace-error", "Could not copy the key. Select the key text and copy it instead.");
  }
});

$("note-input").addEventListener("input", () => {
  $("note-status").textContent = "Unsaved changes";
});

$("save-note").addEventListener("click", async () => {
  if (busy) return;
  busy = true;
  setError("workspace-error", "");
  const button = $("save-note");
  button.disabled = true;
  button.textContent = "Saving…";
  $("note-status").textContent = "Saving…";
  const res = await localApi("/api/local/note", {
    method: "POST",
    body: JSON.stringify({ note: $("note-input").value }),
  });
  busy = false;
  button.disabled = false;
  button.textContent = "Save note";
  if (res.ok) {
    $("note-status").textContent = "Saved";
    if (current) current.note = res.data.note;
  } else {
    $("note-status").textContent = "Save failed";
    setError("workspace-error", res.data.error || "Could not save the note.");
  }
});

loadState();
