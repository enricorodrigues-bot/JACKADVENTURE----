<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Headers: Content-Type');
header('Access-Control-Allow-Methods: POST, OPTIONS');

function respond(array $payload, int $status = 200) {
    http_response_code($status);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'OPTIONS') {
    http_response_code(204);
    exit;
}
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'POST') {
    header('Allow: POST, OPTIONS');
    respond(['success' => false, 'message' => 'Método não permitido.'], 405);
}

mysqli_report(MYSQLI_REPORT_OFF);

$host = 'localhost';
$user = 'root';
$pass = '';
$dbName = 'jack_adventure';

$conn = @new mysqli($host, $user, $pass);
if ($conn->connect_error) {
    respond([
        'success' => false,
        'message' => 'Não foi possível conectar ao MySQL. Verifique se o MySQL está ativo no XAMPP.'
    ], 503);
}
$conn->set_charset('utf8mb4');

if (!$conn->query("CREATE DATABASE IF NOT EXISTS `jack_adventure` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci")) {
    $conn->close();
    respond(['success' => false, 'message' => 'Não foi possível criar o banco de dados. Verifique as permissões do MySQL.'], 500);
}
if (!$conn->select_db($dbName)) {
    $conn->close();
    respond(['success' => false, 'message' => 'Não foi possível selecionar o banco de dados.'], 500);
}

$createUsersTable = "CREATE TABLE IF NOT EXISTS `users` (
    `id` INT AUTO_INCREMENT PRIMARY KEY,
    `username` VARCHAR(50) NOT NULL UNIQUE,
    `email` VARCHAR(100) NOT NULL UNIQUE,
    `password` VARCHAR(255) NOT NULL,
    `created_at` TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci";

if (!$conn->query($createUsersTable)) {
    $conn->close();
    respond(['success' => false, 'message' => 'Não foi possível preparar a tabela de usuários.'], 500);
}

$action = (string)($_GET['action'] ?? '');
$rawInput = file_get_contents('php://input');
$input = json_decode($rawInput ?: '', true);
if (!is_array($input)) {
    $conn->close();
    respond(['success' => false, 'message' => 'Requisição inválida. Envie os dados em JSON.'], 400);
}

if ($action === 'register') {
    $username = trim((string)($input['username'] ?? ''));
    $email = trim((string)($input['email'] ?? ''));
    $password = (string)($input['password'] ?? '');

    if ($username === '' || $email === '' || $password === '') {
        $conn->close();
        respond(['success' => false, 'message' => 'Por favor, preencha todos os campos.'], 400);
    }
    if (strlen($username) > 50 || strlen($email) > 100 || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
        $conn->close();
        respond(['success' => false, 'message' => 'Informe um usuário e um e-mail válidos.'], 400);
    }
    if (strlen($password) < 6) {
        $conn->close();
        respond(['success' => false, 'message' => 'A senha deve ter no mínimo 6 caracteres.'], 400);
    }

    $checkStmt = $conn->prepare('SELECT username, email FROM users WHERE username = ? OR email = ? LIMIT 1');
    if (!$checkStmt) {
        $conn->close();
        respond(['success' => false, 'message' => 'Erro ao verificar os dados de cadastro.'], 500);
    }
    $checkStmt->bind_param('ss', $username, $email);
    $checkStmt->execute();
    $existing = $checkStmt->get_result()->fetch_assoc();
    $checkStmt->close();

    if ($existing) {
        $sameUsername = strtolower((string)$existing['username']) === strtolower($username);
        $conn->close();
        respond([
            'success' => false,
            'message' => $sameUsername ? 'Este nome de usuário já está em uso.' : 'Este e-mail já está cadastrado.'
        ], 409);
    }

    $passwordHash = password_hash($password, PASSWORD_DEFAULT);
    $stmt = $conn->prepare('INSERT INTO users (username, email, password) VALUES (?, ?, ?)');
    if (!$stmt) {
        $conn->close();
        respond(['success' => false, 'message' => 'Erro ao preparar o cadastro.'], 500);
    }
    $stmt->bind_param('sss', $username, $email, $passwordHash);
    $ok = $stmt->execute();
    $stmt->close();
    $conn->close();

    if (!$ok) {
        respond(['success' => false, 'message' => 'Não foi possível concluir o cadastro. Verifique se usuário e e-mail já existem.'], 409);
    }
    respond([
        'success' => true,
        'message' => 'Usuário cadastrado com sucesso!',
        'user' => ['username' => $username, 'email' => $email]
    ]);
}

if ($action === 'login') {
    $usernameOrEmail = trim((string)($input['username'] ?? ''));
    $password = (string)($input['password'] ?? '');

    if ($usernameOrEmail === '' || $password === '') {
        $conn->close();
        respond(['success' => false, 'message' => 'Preencha usuário/e-mail e senha.'], 400);
    }

    $stmt = $conn->prepare('SELECT id, username, email, password FROM users WHERE username = ? OR email = ? LIMIT 1');
    if (!$stmt) {
        $conn->close();
        respond(['success' => false, 'message' => 'Erro ao preparar o login.'], 500);
    }
    $stmt->bind_param('ss', $usernameOrEmail, $usernameOrEmail);
    $stmt->execute();
    $account = $stmt->get_result()->fetch_assoc();
    $stmt->close();

    $validPassword = false;
    if ($account) {
        $storedPassword = (string)$account['password'];
        if (password_verify($password, $storedPassword)) {
            $validPassword = true;
        } elseif (hash_equals($storedPassword, $password)) {
            // Migra automaticamente senhas antigas em texto puro para hash seguro.
            $newHash = password_hash($password, PASSWORD_DEFAULT);
            $upgrade = $conn->prepare('UPDATE users SET password = ? WHERE id = ?');
            if ($upgrade) {
                $userId = (int)$account['id'];
                $upgrade->bind_param('si', $newHash, $userId);
                $upgrade->execute();
                $upgrade->close();
            }
            $validPassword = true;
        }
    }
    $conn->close();

    if (!$validPassword || !$account) {
        respond(['success' => false, 'message' => 'Usuário, e-mail ou senha incorretos.'], 401);
    }
    respond([
        'success' => true,
        'message' => 'Login realizado com sucesso.',
        'user' => ['username' => $account['username'], 'email' => $account['email']]
    ]);
}

$conn->close();
respond(['success' => false, 'message' => 'Ação desconhecida. Use register ou login.'], 400);
?>
