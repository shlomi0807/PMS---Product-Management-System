document.getElementById("welcomeForm").addEventListener("submit", function(event) {

    event.preventDefault();

    const name = document.getElementById("userName").value.trim();

    document.getElementById("welcomeMessage").textContent =
        "Welcome to PMS, " + name + "!";

});