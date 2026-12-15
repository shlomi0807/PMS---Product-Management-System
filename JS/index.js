document.getElementById("welcomeForm").addEventListener("submit", function(event) {

    event.preventDefault();

    const name = document.getElementById("userName").value.trim();

    document.getElementById("welcomeMessage").textContent =
        "Welcome to PMS, " + name + "!";

});

const menuToggle = document.querySelector(".menu-toggle");
const mainArea = document.querySelector(".main-area");
const phoneLayout = window.matchMedia("(max-width: 650px)");

// One class controls the phone menu's visibility and page scrolling.
function setMenuOpen(open) {
    const isOpen = phoneLayout.matches && open;
    document.body.classList.toggle("menu-open", isOpen);
    menuToggle.setAttribute("aria-expanded", String(isOpen));
    menuToggle.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    menuToggle.querySelector("span").textContent = isOpen ? "×" : "☰";
    // Keep keyboard focus on the menu while it covers the page.
    mainArea.inert = isOpen;
}

menuToggle.addEventListener("click", function() {
    setMenuOpen(menuToggle.getAttribute("aria-expanded") !== "true");
});

// Close after choosing a destination, including the current page.
document.getElementById("sidebar").addEventListener("click", function(event) {
    if (phoneLayout.matches && event.target.closest("a")) {
        setMenuOpen(false);
        menuToggle.focus();
    }
});

document.addEventListener("keydown", function(event) {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
        setMenuOpen(false);
        menuToggle.focus();
    }
});

// Clear the phone menu state when switching between phone and larger layouts.
phoneLayout.addEventListener("change", function() {
    setMenuOpen(false);
});

