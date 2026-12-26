const usersList = document.getElementById("usersList");
const userSearch = document.getElementById("userSearch");
const noUsers = document.getElementById("noUsers");

// Display each field as plain text.
function displayUsers(users) {
    usersList.replaceChildren();
    for (const user of users) {
        const row = usersList.insertRow();
        row.insertCell().textContent = user.name;
        row.insertCell().textContent = user.email;
        row.insertCell().textContent = user.role;
        row.insertCell().textContent = Number(user.is_active) === 1 ? "Active" : "Inactive";
    }
    filterUsers();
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
