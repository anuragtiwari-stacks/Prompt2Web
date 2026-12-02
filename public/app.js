const form = document.querySelector("#prompt-form");
const promptInput = document.querySelector("#prompt");
const buildButton = document.querySelector("#build-button");
const activity = document.querySelector("#activity");
const log = document.querySelector("#log");
const result = document.querySelector("#result");
const intro = document.querySelector("#intro");
const stepCount = document.querySelector("#step-count");
const sessionId = `session-${Date.now()}-${Math.random().toString(36).slice(2)}`;

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    promptInput.value = button.dataset.prompt;
    promptInput.focus();
  });
});

promptInput.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    form.requestSubmit();
  }
});

function addLog(message, type = "") {
  const item = document.createElement("div");
  item.className = `log-item ${type}`;
  item.textContent = message;
  log.appendChild(item);
}

form.addEventListener("submit", async event => {
  event.preventDefault();
  const prompt = promptInput.value.trim();
  if (!prompt) return;

  buildButton.disabled = true;
  buildButton.querySelector("span").textContent = "Building...";
  intro.classList.add("hidden");
  activity.classList.remove("hidden");
  result.classList.add("hidden");
  log.replaceChildren();
  addLog("Understanding your request and planning the website...");

  try {
    const response = await fetch("/api/build", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt, sessionId })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Something went wrong.");

    let count = 0;
    for (const event of data.events || []) {
      if (event.tool) {
        count++;
        const detail = event.result?.success
          ? `${event.tool}: ${event.result.filePath || "workspace inspected"}`
          : `${event.tool}: ${event.result?.error || "completed"}`;
        addLog(detail, event.result?.success ? "ok" : "tool");
      } else if (event.message) {
        addLog(event.message, "ok");
      }
    }
    stepCount.textContent = `${count} actions`;
    result.classList.remove("hidden");
    result.textContent = data.completed
      ? "Your website files have been created or updated."
      : "The agent reached its step limit. Review the files and ask it to continue.";
    const link = document.createElement("a");
    link.href = "/preview/";
    link.target = "_blank";
    link.rel = "noreferrer";
    link.textContent = "Open website preview ↗";
    result.append(" ", link);
    promptInput.value = "";
  } catch (error) {
    result.classList.remove("hidden");
    result.style.background = "#241719";
    result.style.borderColor = "#63343a";
    result.style.color = "#ffb7bd";
    result.textContent = error.message;
  } finally {
    buildButton.disabled = false;
    buildButton.querySelector("span").textContent = "Build website";
  }
});