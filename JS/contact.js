const contactForm = document.getElementById("contactForm");
const result = document.getElementById("contactResult");
const submitSound = new Audio("AUDIO/submit.mp3");
const confirmation = document.getElementById("sendConfirmation");
let confirmationTimer;
const attachment = contactForm.elements.attachment;
const preview = document.getElementById("attachmentPreview");
const image = preview.querySelector("img");

// Release the previous preview when removing or replacing the file.
function clearPreview() {
    if (image.hasAttribute("src")) URL.revokeObjectURL(image.src);
    image.removeAttribute("src");
    preview.hidden = true;
}

attachment.addEventListener("change", function() {
    clearPreview();
    result.textContent = "";
    const file = attachment.files[0];
    if (!file) return;
    image.src = URL.createObjectURL(file);
    preview.hidden = false;
});

image.addEventListener("error", function() {
    if (!image.hasAttribute("src")) return;
    attachment.value = "";
    clearPreview();
    result.textContent = "Choose an image your browser can display.";
});

preview.querySelector("button").addEventListener("click", function() {
    attachment.value = "";
    clearPreview();
    attachment.focus();
});

// Sending the message.
contactForm.addEventListener("submit", function(event) {
    event.preventDefault();

    // Reject inputs containing only spaces.
    if (!contactForm.elements.name.value.trim() || !contactForm.elements.message.value.trim()) {
        result.textContent = "Please enter your name and a message.";
        return;
    }

    result.textContent = "";
    // Keep the sender details and request type.
    contactForm.elements.message.value = "";
    attachment.value = "";
    clearPreview();
    // Replay the sound from the start.
    submitSound.currentTime = 0;
    submitSound.play();

    // Cancel the previous timer on repeat submissions.
    clearTimeout(confirmationTimer);
    confirmation.classList.add("visible");
    // Leave 300 ms for the fade-out.
    confirmationTimer = setTimeout(() => {
        confirmation.classList.remove("visible");
    }, 2700);
});

// Enable sending once the handler is ready.
contactForm.querySelector('button[type="submit"]').disabled = false;
