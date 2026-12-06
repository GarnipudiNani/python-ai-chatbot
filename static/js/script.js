const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendBtn = document.getElementById("send-btn");

const docUpload = document.getElementById("doc-upload");
const uploadBtn = document.getElementById("upload-btn");
const pendingDocumentPill = document.getElementById("pending-document-pill");
const pendingDocumentName = document.getElementById("pending-document-name");
const removePendingDocBtn = document.getElementById("remove-pending-doc-btn");
const activeDocBar = document.getElementById("active-doc-bar");
const activeDocumentBadge = document.getElementById("active-document-badge");
const backToChatBtn = document.getElementById("back-to-chat-btn");
const attachmentStatus = document.getElementById("attachment-status");

let activeFilename = null;
let pendingFilename = null;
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

function addUserMessage(text, filename = null) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", "user-message");

    if (filename) {
        const attachment = document.createElement("div");
        attachment.classList.add("message-attachment");
        attachment.textContent = `📄 ${filename}`;
        msgDiv.appendChild(attachment);
    }

    const messageText = document.createElement("div");
    messageText.classList.add("user-message-text");
    messageText.textContent = text;
    msgDiv.appendChild(messageText);
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
}

function escapeHtml(text) {
    return text.replace(/[&<>"']/g, (character) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    })[character]);
}

function renderFormattedReply(rawText) {
    const escapedLines = escapeHtml(String(rawText || "").replace(/"""/g, "")).split(/\r?\n/);
    const output = [];
    const paragraphLines = [];
    let listItems = [];

    function formatInline(text) {
        return text
            .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
            .replace(/\*\*/g, "");
    }

    function closeParagraph() {
        if (paragraphLines.length) {
            output.push(`<p>${formatInline(paragraphLines.join(" "))}</p>`);
            paragraphLines.length = 0;
        }
    }

    function closeList() {
        if (listItems.length) {
            output.push(`<ul>${listItems.map((item) => `<li>${formatInline(item)}</li>`).join("")}</ul>`);
            listItems = [];
        }
    }

    for (const line of escapedLines) {
        const trimmedLine = line.trim();
        const heading = trimmedLine.match(/^#{1,6}\s*(.*)$/);
        const bullet = trimmedLine.match(/^[-*]\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();
            if (heading[1]) {
                output.push(`<h3>${formatInline(heading[1])}</h3>`);
            }
        } else if (bullet) {
            closeParagraph();
            listItems.push(bullet[1]);
        } else if (!trimmedLine) {
            closeParagraph();
            closeList();
        } else {
            closeList();
            paragraphLines.push(trimmedLine);
        }
    }

    closeParagraph();
    closeList();
    return output.join("");
}

function updateControls() {
    const busy = isUploading || isClearing || isChatting;
    userInput.disabled = busy;
    sendBtn.disabled = busy;
    uploadBtn.disabled = isUploading || isClearing || isChatting;
    removePendingDocBtn.disabled = isUploading || isClearing || isChatting;
    backToChatBtn.disabled = isUploading || isClearing || isChatting;
}

function showPendingDocument(filename, status = "") {
    pendingDocumentName.textContent = `📄 ${filename}${status}`;
    pendingDocumentPill.hidden = false;
}

function hidePendingDocument() {
    pendingDocumentPill.hidden = true;
    pendingDocumentName.textContent = "";
}

function showActiveDocument(filename) {
    activeDocumentBadge.textContent = filename ? `📄 ${filename}` : "";
    activeDocBar.hidden = !filename;
    userInput.placeholder = filename ? "Ask about this document..." : "Message...";
}

function setAttachmentStatus(message = "") {
    attachmentStatus.textContent = message;
    attachmentStatus.hidden = !message;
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
    const previousPendingFilename = pendingFilename;
    isUploading = true;
    updateControls();
    pendingFilename = file.name;
    setAttachmentStatus();
    showPendingDocument(file.name, " · Indexing…");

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
        pendingFilename = data.filename;
        showPendingDocument(pendingFilename);
        showActiveDocument(activeFilename);
    } catch (error) {
        activeFilename = previousFilename;
        pendingFilename = previousPendingFilename;
        if (pendingFilename) {
            showPendingDocument(pendingFilename);
        } else {
            hidePendingDocument();
        }
        showActiveDocument(previousFilename);
        setAttachmentStatus(`Upload failed: ${error.message || "Could not reach the server."}`);
    } finally {
        isUploading = false;
        updateControls();
        docUpload.value = "";
    }
});

async function clearDocument() {
    if (!activeFilename || isUploading || isClearing || isChatting) return;

    isClearing = true;
    updateControls();
    setAttachmentStatus();
    try {
        const response = await fetch("/clear-doc", { method: "POST" });
        const data = await response.json();
        if (!response.ok) {
            throw new Error(data.detail || "Could not clear document.");
        }

        activeFilename = null;
        pendingFilename = null;
        docUpload.value = "";
        hidePendingDocument();
        showActiveDocument(null);
    } catch (error) {
        setAttachmentStatus(`Could not remove document: ${error.message || "Could not reach the server."}`);
    } finally {
        isClearing = false;
        updateControls();
    }
}

removePendingDocBtn.addEventListener("click", clearDocument);
backToChatBtn.addEventListener("click", clearDocument);

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const message = userInput.value.trim();
    if (!message || isUploading || isClearing || isChatting) return;

    const attachedFilename = pendingFilename;
    addUserMessage(message, attachedFilename);
    if (attachedFilename) {
        pendingFilename = null;
        hidePendingDocument();
        showActiveDocument(activeFilename);
    }
    setAttachmentStatus();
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
        loadingMsg.innerHTML = renderFormattedReply(data.reply);
    } catch (error) {
        loadingMsg.textContent = `Error: ${error.message || "Could not reach the server."}`;
    } finally {
        isChatting = false;
        updateControls();
        userInput.focus();
        chatBox.scrollTop = chatBox.scrollHeight;
    }
});
