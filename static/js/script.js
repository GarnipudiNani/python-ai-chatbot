const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendBtn = document.getElementById("send-btn");

const docUpload = document.getElementById("doc-upload");
const uploadBtn = document.getElementById("upload-btn");
const pendingDocumentPill = document.getElementById("pending-document-pill");
const pendingDocumentName = document.getElementById("pending-document-name");
const removePendingDocBtn = document.getElementById("remove-pending-doc-btn");
const activeDocumentPill = document.getElementById("active-document-pill");
const activeDocumentName = document.getElementById("active-document-name");
const detachDocBtn = document.getElementById("detach-doc-btn");
const attachmentStatus = document.getElementById("attachment-status");

let activeFilename = null;
let pendingFilename = null;
let headerFilename = null;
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

function renderInlineFallback(text) {
    const codeSegments = [];
    let html = escapeHtml(text).replace(/`([^`]+)`/g, (_, code) => {
        codeSegments.push(`<code>${code}</code>`);
        return `\u0000${codeSegments.length - 1}\u0000`;
    });

    html = html
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*\*/g, "")
        .replace(/`/g, "");

    return html.replace(/\u0000(\d+)\u0000/g, (_, index) => codeSegments[Number(index)]);
}

function renderMarkdownFallback(markdown) {
    const output = [];
    const paragraph = [];
    let listItems = [];

    function closeParagraph() {
        if (paragraph.length) {
            output.push(`<p>${renderInlineFallback(paragraph.join(" "))}</p>`);
            paragraph.length = 0;
        }
    }

    function closeList() {
        if (listItems.length) {
            output.push(`<ul>${listItems.map((item) => `<li>${renderInlineFallback(item)}</li>`).join("")}</ul>`);
            listItems = [];
        }
    }

    for (const line of markdown.split(/\r?\n/)) {
        const heading = line.match(/^\s*#{1,6}\s+(.+)$/);
        const bullet = line.match(/^\s*[-*]\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();
            output.push(`<h3>${renderInlineFallback(heading[1])}</h3>`);
        } else if (bullet) {
            closeParagraph();
            listItems.push(bullet[1]);
        } else if (!line.trim()) {
            closeParagraph();
            closeList();
        } else {
            closeList();
            paragraph.push(line.replace(/^\s*#{1,6}\s*/, ""));
        }
    }

    closeParagraph();
    closeList();
    return output.join("");
}

function renderBotReply(element, text) {
    const markdown = String(text || "")
        .replace(/"""/g, "")
        .replace(/^[ \t]*```[^\r\n]*\r?\n?/gm, "")
        .trim();
    if (typeof marked !== "undefined" && typeof DOMPurify !== "undefined") {
        element.innerHTML = DOMPurify.sanitize(marked.parse(markdown));
    } else {
        element.innerHTML = renderMarkdownFallback(markdown);
    }
}

function updateControls() {
    const busy = isUploading || isClearing || isChatting;
    userInput.disabled = busy;
    sendBtn.disabled = busy;
    uploadBtn.disabled = isUploading || isClearing || isChatting;
    removePendingDocBtn.disabled = isUploading || isClearing || isChatting;
    detachDocBtn.disabled = isUploading || isClearing || isChatting;
}

function showPendingDocument(filename, status = "") {
    pendingDocumentName.textContent = `📄 ${filename}${status}`;
    pendingDocumentPill.hidden = false;
}

function hidePendingDocument() {
    pendingDocumentPill.hidden = true;
    pendingDocumentName.textContent = "";
}

function showHeaderDocument(filename) {
    headerFilename = filename;
    activeDocumentName.textContent = filename ? `📄 ${filename}` : "";
    activeDocumentPill.hidden = !filename;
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
    const previousHeaderFilename = headerFilename;
    isUploading = true;
    updateControls();
    pendingFilename = file.name;
    setAttachmentStatus();
    showPendingDocument(file.name, " · Indexing…");
    showHeaderDocument(null);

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
    } catch (error) {
        activeFilename = previousFilename;
        pendingFilename = previousPendingFilename;
        if (pendingFilename) {
            showPendingDocument(pendingFilename);
        } else {
            hidePendingDocument();
        }
        showHeaderDocument(previousHeaderFilename);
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
        hidePendingDocument();
        showHeaderDocument(null);
    } catch (error) {
        setAttachmentStatus(`Could not remove document: ${error.message || "Could not reach the server."}`);
    } finally {
        isClearing = false;
        updateControls();
    }
}

removePendingDocBtn.addEventListener("click", clearDocument);
detachDocBtn.addEventListener("click", clearDocument);

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const message = userInput.value.trim();
    if (!message || isUploading || isClearing || isChatting) return;

    const attachedFilename = pendingFilename;
    addUserMessage(message, attachedFilename);
    if (attachedFilename) {
        pendingFilename = null;
        hidePendingDocument();
        showHeaderDocument(activeFilename);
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
