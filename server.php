<?php

$dbHost = '127.0.0.1';
$dbUser = 'root';
$dbPassword = '';
$dbName = 'pms';

mysqli_report(MYSQLI_REPORT_ERROR | MYSQLI_REPORT_STRICT);

// The auth parameter selects the login API.
$authRequest = isset($_GET['auth']);

try {
    if ($authRequest) {
        header('Content-Type: application/json; charset=utf-8');
        header('Cache-Control: no-store');
        $method = $_SERVER['REQUEST_METHOD'];
        if ($method !== 'GET' && $method !== 'POST') {
            header('Allow: GET, POST');
            http_response_code(405);
            exit(json_encode(['error' => 'Method not allowed.']));
        }

        // Only accept JSON for sign-in and sign-out.
        if ($method === 'POST' && ($_SERVER['CONTENT_TYPE'] ?? '') !== 'application/json') {
            http_response_code(415);
            exit(json_encode(['error' => 'Expected a JSON request.']));
        }

        // Start or resume the browser session.
        session_start([
            'use_strict_mode' => 1,
            'use_only_cookies' => 1,
            'cookie_httponly' => true,
            'cookie_secure' => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
            'cookie_samesite' => 'Lax'
        ]);

        $data = json_decode(file_get_contents('php://input'), true);
        if ($method === 'POST' && !is_array($data)) {
            http_response_code(400);
            exit(json_encode(['error' => 'Invalid request.']));
        }

        // Check the current account for each admin action.
        if ($method === 'GET' || isset($data['activate']) || isset($data['deactivate']) || isset($data['deleteUser'])) {
            $id = $_SESSION['user']['id'] ?? 0;
            $user = null;
            if ($id) {
                $connection = new mysqli($dbHost, $dbUser, $dbPassword, $dbName);
                $connection->set_charset('utf8mb4');
                $statement = $connection->prepare(
                    'SELECT first_name, last_name, role FROM users WHERE id = ? AND is_active = 1 AND email IS NOT NULL'
                );
                $statement->bind_param('i', $id);
                $statement->execute();
                $statement->bind_result($firstName, $lastName, $role);
                if ($statement->fetch()) {
                    $user = ['id' => $id, 'name' => trim($firstName . ' ' . $lastName), 'role' => $role];
                }
                $statement->close();
                $_SESSION['user'] = $user;
            }

            if ($method === 'GET' && !isset($_GET['users'])) {
                exit(json_encode(['user' => $user]));
            }

            // Only active admins can manage accounts.
            if (!$user || $user['role'] !== 'Admin') {
                http_response_code($user ? 403 : 401);
                exit(json_encode(['error' => 'Admin access required.']));
            }

            if ($method === 'POST') {
                $targetId = $data['deleteUser'] ?? $data['deactivate'] ?? $data['activate'];
                if (!is_int($targetId) || $targetId < 1) {
                    http_response_code(400);
                    exit(json_encode(['error' => 'Invalid user ID.']));
                }

                // Never change the signed-in admin's account.
                if ($targetId === (int) $id) {
                    http_response_code(409);
                    exit(json_encode(['error' => 'You cannot change your own account status.']));
                }

                if (isset($data['deleteUser'])) {
                    deleteUser($connection, $targetId);
                    exit(json_encode(['deleted' => true]));
                }

                $active = isset($data['deactivate']) ? 0 : 1;
                $statement = $connection->prepare(
                    'UPDATE users SET is_active = ? WHERE id = ? AND is_active <> ? AND email IS NOT NULL'
                );
                $statement->bind_param('iii', $active, $targetId, $active);
                $statement->execute();
                if ($statement->affected_rows !== 1) {
                    http_response_code(409);
                    exit(json_encode(['error' => 'Account changed. Refresh the list and try again.']));
                }
                exit(json_encode(['is_active' => $active]));
            }

            $result = $connection->query(
                "SELECT id, CONCAT_WS(' ', first_name, last_name) AS name, email, role, is_active
                 FROM users WHERE email IS NOT NULL ORDER BY first_name, last_name, id"
            );
            $users = $result->fetch_all(MYSQLI_ASSOC);
            exit(json_encode(['user' => $user, 'users' => $users]));
        }

        // Clear the session on sign-out.
        if (($data['signOut'] ?? false) === true) {
            $_SESSION = [];
            session_regenerate_id(true);
            exit(json_encode(['user' => null]));
        }

        // Validate the login fields before querying MySQL.
        $email = $data['email'] ?? '';
        $password = $data['password'] ?? '';
        if (!is_string($email) || !filter_var($email, FILTER_VALIDATE_EMAIL) || strlen($email) > 100
            || !is_string($password) || $password === '' || str_contains($password, "\0")) {
            http_response_code(400);
            exit(json_encode(['error' => 'Enter your email and password.']));
        }
    }

    // Connect to the PMS database.
    $connection = new mysqli($dbHost, $dbUser, $dbPassword, $dbName);
    $connection->set_charset('utf8mb4');

    if ($authRequest) {
        // New accounts always start as inactive employees.
        if (($data['register'] ?? false) === true) {
            $firstName = is_string($data['firstName'] ?? null) ? trim($data['firstName']) : '';
            $lastName = is_string($data['lastName'] ?? null) ? trim($data['lastName']) : '';
            if ($firstName === '' || $lastName === '' || mb_strlen($firstName) > 50 || mb_strlen($lastName) > 50) {
                http_response_code(400);
                exit(json_encode(['error' => 'Enter a first and last name of up to 50 characters each.']));
            }
            if (!preg_match('/\A[!-~]{8,72}\z/', $password)) {
                http_response_code(400);
                exit(json_encode(['error' => 'Use 8–72 characters: English letters, digits or symbols. No spaces.']));
            }

            $passwordHash = password_hash($password, PASSWORD_DEFAULT);
            $statement = $connection->prepare(
                "INSERT INTO users (first_name, last_name, email, password_hash, role, is_active)
                 VALUES (?, ?, ?, ?, 'Employee', 0)"
            );
            $statement->bind_param('ssss', $firstName, $lastName, $email, $passwordHash);
            $statement->execute();
            http_response_code(201);
            exit(json_encode(['registered' => true]));
        }

        // Reject extra bytes before checking the password hash.
        if (strlen($password) > 72) {
            http_response_code(401);
            exit(json_encode(['error' => 'Incorrect email or password.']));
        }

        // Verify the password before reporting an inactive account.
        $statement = $connection->prepare(
            'SELECT id, first_name, last_name, password_hash, role, is_active FROM users WHERE email = ?'
        );
        $statement->bind_param('s', $email);
        $statement->execute();
        $statement->bind_result($id, $firstName, $lastName, $passwordHash, $role, $isActive);

        if (!$statement->fetch() || !password_verify($password, $passwordHash)) {
            http_response_code(401);
            exit(json_encode(['error' => 'Incorrect email or password.']));
        }

        if ((int) $isActive !== 1) {
            http_response_code(403);
            exit(json_encode(['error' => 'Your account is inactive. Ask an admin to activate it.']));
        }

        // Use a fresh session ID after sign-in.
        session_regenerate_id(true);
        $user = ['id' => $id, 'name' => trim($firstName . ' ' . $lastName), 'role' => $role];
        $_SESSION['user'] = $user;
        exit(json_encode(['user' => $user]));
    }

    // Check that PHP can read the users table.
    $result = $connection->query('SELECT COUNT(*) AS total FROM users WHERE email IS NOT NULL');
    $row = $result->fetch_assoc();

    echo 'Database connection successful.<br>';
    echo 'Users in the table: ' . (int) $row['total'];
} catch (mysqli_sql_exception $error) {
    if ($authRequest && $error->getCode() === 1062) {
        http_response_code(409);
        exit(json_encode(['error' => 'This email is already registered.']));
    }
    error_log('PMS database check failed. MySQL error code: ' . $error->getCode());
    http_response_code(500);
    if ($authRequest) {
        exit(json_encode(['error' => 'The sign-in server is unavailable.']));
    }
    echo 'Database check failed.';
}

// Keep only the ID and name for equipment history.
function deleteUser(mysqli $connection, int $userId): void {
    $statement = $connection->prepare(
        'UPDATE users SET email = NULL, password_hash = NULL, role = NULL, is_active = NULL
         WHERE id = ? AND email IS NOT NULL'
    );
    $statement->bind_param('i', $userId);
    $statement->execute();
    if ($statement->affected_rows !== 1) {
        http_response_code(409);
        exit(json_encode(['error' => 'Account already removed. Refresh the list.']));
    }
}
