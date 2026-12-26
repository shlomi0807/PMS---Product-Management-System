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

        // Check the current account before returning any user data.
        if ($method === 'GET') {
            $id = $_SESSION['user']['id'] ?? 0;
            $user = null;
            if ($id) {
                $connection = new mysqli($dbHost, $dbUser, $dbPassword, $dbName);
                $connection->set_charset('utf8mb4');
                $statement = $connection->prepare(
                    'SELECT first_name, last_name, role FROM users WHERE id = ? AND is_active = 1'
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

            if (!isset($_GET['users'])) {
                exit(json_encode(['user' => $user]));
            }

            // Only an active admin can read the full list.
            if (!$user || $user['role'] !== 'Admin') {
                http_response_code($user ? 403 : 401);
                exit(json_encode(['error' => 'Admin access required.']));
            }

            $result = $connection->query(
                "SELECT CONCAT_WS(' ', first_name, last_name) AS name, email, role, is_active
                 FROM users ORDER BY first_name, last_name, id"
            );
            $users = $result->fetch_all(MYSQLI_ASSOC);
            exit(json_encode(['user' => $user, 'users' => $users]));
        }

        $data = json_decode(file_get_contents('php://input'), true);
        // Clear the session on sign-out.
        if (($data['signOut'] ?? false) === true) {
            $_SESSION = [];
            session_regenerate_id(true);
            exit(json_encode(['user' => null]));
        }

        // Validate the login fields before querying MySQL.
        $email = $data['email'] ?? '';
        $password = $data['password'] ?? '';
        if (!is_string($email) || !filter_var($email, FILTER_VALIDATE_EMAIL)
            || !is_string($password) || $password === '') {
            http_response_code(400);
            exit(json_encode(['error' => 'Enter your email and password.']));
        }
    }

    // Connect to the PMS database.
    $connection = new mysqli($dbHost, $dbUser, $dbPassword, $dbName);
    $connection->set_charset('utf8mb4');

    if ($authRequest) {
        // Find an active account by email, then verify its password.
        $statement = $connection->prepare(
            'SELECT id, first_name, last_name, password_hash, role FROM users WHERE email = ? AND is_active = 1'
        );
        $statement->bind_param('s', $email);
        $statement->execute();
        $statement->bind_result($id, $firstName, $lastName, $passwordHash, $role);

        if (!$statement->fetch() || !password_verify($password, $passwordHash)) {
            http_response_code(401);
            exit(json_encode(['error' => 'Incorrect email or password.']));
        }

        // Use a fresh session ID after sign-in.
        session_regenerate_id(true);
        $user = ['id' => $id, 'name' => trim($firstName . ' ' . $lastName), 'role' => $role];
        $_SESSION['user'] = $user;
        exit(json_encode(['user' => $user]));
    }

    // Check that PHP can read the users table.
    $result = $connection->query('SELECT COUNT(*) AS total FROM users');
    $row = $result->fetch_assoc();

    echo 'Database connection successful.<br>';
    echo 'Users in the table: ' . (int) $row['total'];
} catch (mysqli_sql_exception $error) {
    error_log('PMS database check failed. MySQL error code: ' . $error->getCode());
    http_response_code(500);
    if ($authRequest) {
        exit(json_encode(['error' => 'The sign-in server is unavailable.']));
    }
    echo 'Database check failed.';
}
