const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendBtn = document.getElementById("send-btn");

const docUpload = document.getElementById("doc-upload");
const uploadBtn = document.getElementById("upload-btn");
const documentPill = document.getElementById("document-pill");
const documentName = document.getElementById("document-name");
const clearDocBtn = document.getElementById("clear-doc-btn");

let activeFilename = null;
let isUploading = false;
let isClearing = false;
let isChatting = false;

function addMessage(text, className) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", className);
    msgDiv.textContent = text;
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    return msgDiv;
}

function renderBotReply(element, text) {
    const cleanText = String(text || "")
        .replace(/"""/g, "")
        .replace(/^\s*```[^\n]*\n?/gm, "")
        .replace(/^\s*#{1,6}\s*/gm, "")
        .trim();
    element.innerHTML = DOMPurify.sanitize(marked.parse(cleanText));
}

function updateControls() {
    const busy = isUploading || isClearing || isChatting;
    userInput.disabled = busy;
    sendBtn.disabled = busy;
    uploadBtn.disabled = isUploading || isClearing || isChatting;
    clearDocBtn.disabled = isUploading || isClearing || isChatting;
}

function showDocument(filename, status = "") {
    documentName.textContent = `📄 ${filename}${status}`;
    documentPill.hidden = false;
}

function hideDocument() {
    documentPill.hidden = true;
    documentName.textContent = "";
}

uploadBtn.addEventListener("click", () => {
    docUpload.click();
});

docUpload.addEventListener("change", async () => {
    const file = docUpload.files[0];
    if (!file) return;

    const formData = new FormData();
    formData.append("file", file);

    const previousFilename = activeFilename;
    isUploading = true;
    updateControls();
    showDocument(file.name, " · Indexing…");

    try {
        const response = await fetch("/upload", {
            method: "POST",
            body: formData,
        });
        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Could not process file.");
        }

        activeFilename = data.filename;
        showDocument(activeFilename);
        addMessage(data.message + " Ask me anything about it!", "bot-message");
    } catch (error) {
        activeFilename = previousFilename;
        if (activeFilename) {
            showDocument(activeFilename);
        } else {
            hideDocument();
        }
        addMessage(`Upload failed: ${error.message || "Could not reach the server."}`, "bot-message");
    } finally {
        isUploading = false;
        updateControls();
        docUpload.value = "";
    }
});

clearDocBtn.addEventListener("click", async () => {
    if (!activeFilename || isUploading || isClearing || isChatting) return;

    isClearing = true;
    updateControls();
    try {
        const response = await fetch("/clear-doc", { method: "POST" });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.detail || "Could not clear document.");
        }

        activeFilename = null;
        hideDocument();
        addMessage(data.message, "bot-message");
    } catch (error) {
        addMessage(`Could not clear document: ${error.message}`, "bot-message");
    } finally {
        isClearing = false;
        updateControls();
    }
});

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const message = userInput.value.trim();
    if (!message || isUploading || isClearing || isChatting) return;

    addMessage(message, "user-message");
    userInput.value = "";
    isChatting = true;
    updateControls();

    const loadingMsg = addMessage("Thinking...", "bot-message");

    try {
        const response = await fetch("/chat", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ message: message }),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.detail || "Something went wrong.");
        }
        renderBotReply(loadingMsg, data.reply);
    } catch (error) {
        loadingMsg.textContent = `Error: ${error.message || "Could not reach the server."}`;
    } finally {
        isChatting = false;
        updateControls();
        userInput.focus();
        chatBox.scrollTop = chatBox.scrollHeight;
    }
});
