const button = document.querySelector("#copy");
button.addEventListener("click", async () => {
  const status = document.querySelector("#copy-status");
  try {
    const response = await fetch(document.querySelector(".tools a").href);
    if (!response.ok) throw new Error("missing prompt");
    const prompt = await response.text();
    await navigator.clipboard.writeText(prompt);
    status.textContent = "Copied.";
  } catch {
    status.textContent = "Open Plain text to select and copy the prompt.";
  }
});
