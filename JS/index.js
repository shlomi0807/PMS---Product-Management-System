// Only the home page has a welcome form. Both pages use the phone menu.
document.getElementById("welcomeForm")?.addEventListener("submit", function(event) {

    event.preventDefault();

    const name = document.getElementById("userName").value.trim();

    document.getElementById("welcomeMessage").textContent =
        "Welcome to PMS, " + name + "!";

});

const menuToggle = document.querySelector(".menu-toggle");
const mainArea = document.querySelector(".main-area");
const phoneLayout = window.matchMedia("(max-width: 650px)");

// Toggle the mobile menu and its icon.
function setMenuOpen(open) {
    const isOpen = phoneLayout.matches && open;
    document.body.classList.toggle("menu-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    menuToggle.querySelector("span").textContent = isOpen ? "×" : "☰";
    // Block interaction behind the menu.
    mainArea.inert = isOpen;
}

menuToggle.addEventListener("click", function() {
    setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
});

// Close the menu when a link is selected.
document.getElementById("sidebar").addEventListener("click", function(event) {
    if (phoneLayout.matches && event.target.closest("a")) {
        setMenuOpen(false);
        menuToggle.focus();
    }
});

// Escape returns focus to the menu button.
document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
        menuToggle.focus();
    }
});

// Reset the menu when the layout changes.
phoneLayout.addEventListener("change", function() {
    setMenuOpen(false);
});

