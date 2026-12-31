const usersList = document.getElementById("usersList");
const userSearch = document.getElementById("userSearch");
const noUsers = document.getElementById("noUsers");
const adminMessage = document.getElementById("adminMessage");

// Display each field as plain text.
function displayUsers(users, currentId) {
    usersList.replaceChildren();
    for (const user of users) {
        const row = usersList.insertRow();
        row.insertCell().textContent = user.name;
        row.insertCell().textContent = user.email;
        row.insertCell().textContent = user.role;
        const active = Number(user.is_active) === 1;
        const status = row.insertCell();
        status.textContent = active ? "Active" : "Inactive";
        const actions = row.insertCell();
        // Keep account actions off the signed-in admin's row.
        if (Number(user.id) !== Number(currentId)) {
            const button = document.createElement("button");
            button.textContent = active ? "Deactivate" : "Activate";
            button.classList.toggle("deactivate", active);
            button.addEventListener("click", () => changeStatus(user, button, status));
            actions.appendChild(button);

            const deleteButton = document.createElement("button");
            deleteButton.textContent = "Delete";
            deleteButton.className = "delete-user";
            deleteButton.addEventListener("click", () => deleteUser(user, row));
            actions.appendChild(deleteButton);
        }
    }
    filterUsers();
}

// Remove the row after confirmation from the admin and the server.
async function deleteUser(user, row) {
    if (!confirm("Delete " + user.name + " (" + user.email + ")? Only their ID and name will remain.")) return;

    const buttons = row.querySelectorAll("button");
    buttons.forEach(button => button.disabled = true);
    adminMessage.textContent = "";
    try {
        await authRequest({ deleteUser: Number(user.id) });
        row.remove();
        filterUsers();
        adminMessage.textContent = "User deleted.";
    } catch (error) {
        adminMessage.textContent = error.message;
        buttons.forEach(button => button.disabled = false);
    }
}

// Update the row only after the server confirms the change.
async function changeStatus(user, button, status) {
    const buttons = button.parentElement.querySelectorAll("button");
    buttons.forEach(item => item.disabled = true);
    adminMessage.textContent = "";
    try {
        const active = Number(user.is_active) === 1;
        const action = active ? "deactivate" : "activate";
        await authRequest({ [action]: Number(user.id) });
        user.is_active = active ? 0 : 1;
        status.textContent = active ? "Inactive" : "Active";
        button.textContent = active ? "Activate" : "Deactivate";
        button.classList.toggle("deactivate", !active);
        filterUsers();
    } catch (error) {
        adminMessage.textContent = error.message;
    } finally {
        buttons.forEach(item => item.disabled = false);
    }
}

// Filter the current list without another server request.
function filterUsers() {
    const search = userSearch.value.trim().toLowerCase();
    let matches = 0;
    for (const row of usersList.rows) {
        row.hidden = !row.textContent.toLowerCase().includes(search);
        if (!row.hidden) matches++;
    }
    noUsers.hidden = matches > 0;
}

userSearch.addEventListener("input", filterUsers);
