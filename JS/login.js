const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const loginButton = loginForm?.querySelector('button[type="submit"]');
const signOutButton = document.getElementById("signOut");
const loginMessage = document.getElementById("loginMessage");
const welcomeMessage = document.getElementById("welcomeMessage");
const profileName = document.getElementById("profileName");
const authUrl = "server.php?auth=1";
const profileToggle = document.querySelector(".profile-toggle");
const adminLink = document.getElementById("adminLink");
const adminPage = document.getElementById("usersList");

// Show the account menu on pages with a sidebar.
function showSession(user) {
    adminLink.hidden = user?.role !== "Admin";
    profileToggle.hidden = !user;
    profileName.textContent = user ? user.name : "";
}

// GET reads the session. POST sends account actions.
async function authRequest(data) {
    const options = data ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    } : {};
    const url = adminPage && !data ? authUrl + "&users=1" : authUrl;
    const response = await fetch(url, options);
    const result = await response.json();
    if (adminPage && [401, 403].includes(response.status)) {
        window.location.replace("index.html");
    }
    if (!response.ok) throw new Error(result.error || "Authentication is unavailable.");
    return result;
}

// Switch between sign-in and registration.
function toggleAuthMode(register) {
    loginForm.hidden = register;
    registerForm.hidden = !register;
    loginMessage.textContent = "";
    loginMessage.classList.remove("success");
    if (register) {
        registerForm.elements.firstName.focus();
    } else {
        loginForm.elements.email.focus();
    }
}

document.getElementById("showRegister")?.addEventListener("click", () => toggleAuthMode(true));
document.getElementById("showLogin")?.addEventListener("click", () => toggleAuthMode(false));

// Explain the password rule when the pattern fails.
registerForm?.elements.password.addEventListener("input", function() {
    const message = "Use 8–72 characters: English letters, digits or symbols. No spaces.";
    this.setCustomValidity(this.validity.patternMismatch ? message : "");
});

// Request an account without starting a session.
registerForm?.addEventListener("submit", async function(event) {
    event.preventDefault();
    const submit = registerForm.querySelector('button[type="submit"]');
    const fields = registerForm.elements;
    submit.disabled = true;
    loginMessage.textContent = "Registering...";
    try {
        await authRequest({
            register: true,
            firstName: fields.firstName.value.trim(),
            lastName: fields.lastName.value.trim(),
            email: fields.email.value.trim(),
            password: fields.password.value
        });
        loginForm.elements.email.value = fields.email.value.trim();
        loginForm.elements.password.value = "";
        registerForm.reset();
        toggleAuthMode(false);
        loginMessage.classList.add("success");
        loginMessage.textContent = "Registration successful. Wait for an admin to activate your account.";
    } catch (error) {
        loginMessage.textContent = error instanceof SyntaxError || error instanceof TypeError
            ? "The registration server is unavailable."
            : error.message;
    } finally {
        submit.disabled = false;
    }
});

// Send credentials without reloading the page.
loginForm?.addEventListener("submit", async function(event) {
    event.preventDefault();
    loginButton.disabled = true;
    loginMessage.classList.remove("success");
    loginMessage.textContent = "Signing in...";
    try {
        await authRequest({
            email: loginForm.elements.email.value.trim(),
            password: loginForm.elements.password.value
        });
        // Clear the password after sign-in.
        loginForm.reset();
        window.location.replace("home.html");
    } catch (error) {
        loginMessage.textContent = error instanceof SyntaxError || error instanceof TypeError
            ? "The sign-in server is unavailable."
            : error.message;
    } finally {
        loginButton.disabled = false;
    }
});

// Return to the form after sign-out.
signOutButton?.addEventListener("click", async function() {
    signOutButton.disabled = true;
    try {
        await authRequest({ signOut: true });
        window.location.replace("index.html");
    } catch {
        alert("Could not sign out. Please try again.");
    } finally {
        signOutButton.disabled = false;
    }
});

// Check for an existing session on page load.
window.addEventListener("pageshow", function(event) {
    if (event.persisted) window.location.reload();
});

authRequest().then(({ user, users }) => {
    // Skip sign-in when the session is still active.
    if (loginForm) {
        if (user) window.location.replace("home.html");
        return;
    }

    // Keep the home page hidden until the session is confirmed.
    if (welcomeMessage && !user) {
        window.location.replace("index.html");
        return;
    }

    showSession(user);
    if (welcomeMessage) {
        welcomeMessage.textContent = "Welcome, " + user.name + "!";
        document.body.hidden = false;
    }
    if (adminPage) {
        displayUsers(users, user.id);
        document.body.hidden = false;
    }
}).catch(() => {
    if (welcomeMessage) window.location.replace("index.html");
    if (adminPage) {
        document.body.hidden = false;
        document.getElementById("adminMessage").textContent = "Could not load users. Please refresh the page.";
    }
    if (loginMessage) loginMessage.textContent = "The sign-in server is unavailable.";
}).finally(() => {
    if (loginButton) loginButton.disabled = false;
});
