const loginForm = document.getElementById("loginForm");
const authSection = document.getElementById("authSection");
const dashboardSection = document.getElementById("dashboardSection");
const loginButton = loginForm?.querySelector('button[type="submit"]');
const signOutButton = document.getElementById("signOut");
const loginMessage = document.getElementById("loginMessage");
const welcomeMessage = document.getElementById("welcomeMessage");
const profileName = document.getElementById("profileName");
const authUrl = "server.php?auth=1";
const profileToggle = document.querySelector(".profile-toggle");
const userMenu = document.getElementById("userMenu");
const adminLink = document.getElementById("adminLink");
const adminPage = document.getElementById("usersList");

// Switch screens after the server confirms the session.
function showSession(user) {
    adminLink.hidden = user?.role !== "Admin";
    profileToggle.hidden = !user;
    profileName.textContent = user ? user.name : "";
    if (!loginForm) return;

    authSection.hidden = Boolean(user);
    dashboardSection.hidden = !user;
    welcomeMessage.textContent = user ? "Welcome, " + user.name + "!" : "";
    loginMessage.textContent = "";
}

// GET checks the session. POST signs in or out.
async function authRequest(data) {
    const options = data ? {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data)
    } : {};
    const url = adminPage && !data ? authUrl + "&users=1" : authUrl;
    const response = await fetch(url, options);
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Authentication is unavailable.");
    return result;
}

// Send credentials without reloading the page.
loginForm?.addEventListener("submit", async function(event) {
    event.preventDefault();
    loginButton.disabled = true;
    loginMessage.textContent = "Signing in...";
    try {
        const { user } = await authRequest({
            email: loginForm.elements.email.value.trim(),
            password: loginForm.elements.password.value
        });
        // Clear the password after sign-in.
        loginForm.reset();
        showSession(user);
        profileToggle.focus();
    } catch (error) {
        loginMessage.textContent = error instanceof SyntaxError || error instanceof TypeError
            ? "The sign-in server is unavailable."
            : error.message;
    } finally {
        loginButton.disabled = false;
    }
});

// Return to the form after sign-out.
signOutButton.addEventListener("click", async function() {
    signOutButton.disabled = true;
    try {
        await authRequest({ signOut: true });
        userMenu.hidePopover();
        if (!loginForm) {
            window.location.href = "index.html";
            return;
        }
        showSession(null);
        loginForm.elements.email.focus();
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
    showSession(user);
    if (adminPage) {
        displayUsers(users);
        document.body.hidden = false;
    }
}).catch(() => {
    if (adminPage) window.location.replace("index.html");
    if (loginMessage) loginMessage.textContent = "The sign-in server is unavailable.";
}).finally(() => {
    if (loginButton) loginButton.disabled = false;
});
