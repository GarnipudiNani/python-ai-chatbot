const chatForm = document.getElementById("chat-form");
const userInput = document.getElementById("user-input");
const chatBox = document.getElementById("chat-box");
const sendBtn = document.getElementById("send-btn");

function addMessage(text, className) {
    const msgDiv = document.createElement("div");
    msgDiv.classList.add("message", className);
    msgDiv.textContent = text;
    chatBox.appendChild(msgDiv);
    chatBox.scrollTop = chatBox.scrollHeight;
    return msgDiv;
}

chatForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const message = userInput.value.trim();
    if (!message) return;

    // Show user message on screen
    addMessage(message, "user-message");
    userInput.value = "";
    userInput.disabled = true;
    sendBtn.disabled = true;

    // Show temporary loading bubble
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

        if (response.ok) {
            loadingMsg.textContent = data.reply;
        } else {
            loadingMsg.textContent = "Error: " + (data.detail || "Something went wrong.");
        }
    } catch (error) {
        loadingMsg.textContent = "Network error: Could not reach the server.";
    } finally {
        userInput.disabled = false;
        sendBtn.disabled = false;
        userInput.focus();
        chatBox.scrollTop = chatBox.scrollHeight;
    }
});
