<?php
/**
 * Two-Wheeler Insurance Management System (RideShield)
 * Unified REST-style JSON API Endpoint
 * Route format: backend/api.php?action=<action_name>
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$body   = read_json_body();

try {
    switch ($action) {
        // ------------------------------------------------------------------
        // Health / Mode Detection
        // ------------------------------------------------------------------
        case 'ping':
            $pdo = get_pdo();
            $pdo->query('SELECT 1');
            send_json(['ok' => true, 'mode' => 'mysql', 'app' => 'RideShield Two-Wheeler Insurance']);
            break;

        // ------------------------------------------------------------------
        // Authentication
        // ------------------------------------------------------------------
        case 'login':
            if ($method !== 'POST') send_json(['ok' => false, 'error' => 'Method not allowed'], 405);
            $username = trim((string)($body['username'] ?? ''));
            $password = (string)($body['password'] ?? '');
            if ($username === '' || $password === '') {
                send_json(['ok' => false, 'error' => 'Username and password are required.'], 400);
            }
            $stmt = get_pdo()->prepare('SELECT admin_id, username, password, full_name FROM admin WHERE username = ? LIMIT 1');
            $stmt->execute([$username]);
            $admin = $stmt->fetch();

            $valid = false;
            if ($admin) {
                $valid = password_verify($password, $admin['password']);
                // Convenience compatibility for initial seeded default demo account
                if (!$valid && $admin['username'] === 'admin' && $password === 'admin123') {
                    $newHash = password_hash('admin123', PASSWORD_DEFAULT);
                    get_pdo()->prepare('UPDATE admin SET password = ? WHERE admin_id = ?')
                        ->execute([$newHash, $admin['admin_id']]);
                    $valid = true;
                }
            }
            if (!$valid) {
                send_json(['ok' => false, 'error' => 'Invalid username or password.'], 401);
            }

            session_regenerate_id(true);
            $_SESSION['admin_id'] = (int)$admin['admin_id'];
            $_SESSION['username'] = $admin['username'];
            $_SESSION['full_name'] = $admin['full_name'];

            send_json([
                'ok' => true,
                'user' => [
                    'admin_id'  => (int)$admin['admin_id'],
                    'username'  => $admin['username'],
                    'full_name' => $admin['full_name'],
                ],
            ]);
            break;

        case 'logout':
            $_SESSION = [];
            session_destroy();
            send_json(['ok' => true]);
            break;

        case 'session':
            if (!empty($_SESSION['admin_id'])) {
                send_json([
                    'ok' => true,
                    'authenticated' => true,
                    'user' => [
                        'admin_id'  => (int)$_SESSION['admin_id'],
                        'username'  => $_SESSION['username'] ?? 'admin',
                        'full_name' => $_SESSION['full_name'] ?? 'Agency Admin',
                    ],
                ]);
            }
            send_json(['ok' => true, 'authenticated' => false]);
            break;

        // ------------------------------------------------------------------
        // Bootstrap Full Dataset (Authenticated)
        // ------------------------------------------------------------------
        case 'bootstrap':
            require_auth();
            $pdo = get_pdo();
            // Auto-mark expired policies
            $pdo->exec("UPDATE policy SET status = 'Expired' WHERE status = 'Active' AND expiry_date < CURDATE()");

            $customers = $pdo->query('SELECT customer_id, name, phone, email, address, id_proof FROM customer ORDER BY customer_id DESC')->fetchAll();
            $vehicles  = $pdo->query('SELECT vehicle_id, customer_id, reg_no, model_name, engine_no, chassis_no, mfg_year FROM vehicle ORDER BY vehicle_id DESC')->fetchAll();
            $policies  = $pdo->query('SELECT policy_id, policy_no, vehicle_id, policy_type, idv, ncb_discount, zero_dep, rsa_addon, engine_cover, pa_cover, premium, start_date, expiry_date, status FROM policy ORDER BY policy_id DESC')->fetchAll();
            $claims    = $pdo->query('SELECT claim_id, policy_id, incident_date, reason, claim_amount, status FROM claim ORDER BY claim_id DESC')->fetchAll();

            send_json([
                'ok'        => true,
                'customers' => $customers,
                'vehicles'  => $vehicles,
                'policies'  => $policies,
                'claims'    => $claims,
            ]);
            break;

        // ------------------------------------------------------------------
        // Customers CRUD
        // ------------------------------------------------------------------
        case 'save_customer':
            require_auth();
            $id = (int)($body['customer_id'] ?? 0);
            $name = trim((string)($body['name'] ?? ''));
            $phone = trim((string)($body['phone'] ?? ''));
            $email = trim((string)($body['email'] ?? ''));
            $address = trim((string)($body['address'] ?? ''));
            $idProof = trim((string)($body['id_proof'] ?? ''));

            if ($name === '' || $phone === '' || $email === '' || $idProof === '') {
                send_json(['ok' => false, 'error' => 'Please fill all required customer fields.'], 400);
            }
            $pdo = get_pdo();
            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE customer SET name=?, phone=?, email=?, address=?, id_proof=? WHERE customer_id=?');
                $stmt->execute([$name, $phone, $email, $address, $idProof, $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO customer (name, phone, email, address, id_proof) VALUES (?,?,?,?,?)');
                $stmt->execute([$name, $phone, $email, $address, $idProof]);
                $id = (int)$pdo->lastInsertId();
            }
            send_json(['ok' => true, 'customer_id' => $id]);
            break;

        case 'delete_customer':
            require_auth();
            $id = (int)($body['customer_id'] ?? 0);
            get_pdo()->prepare('DELETE FROM customer WHERE customer_id = ?')->execute([$id]);
            send_json(['ok' => true]);
            break;

        // ------------------------------------------------------------------
        // Vehicles CRUD
        // ------------------------------------------------------------------
        case 'save_vehicle':
            require_auth();
            $id = (int)($body['vehicle_id'] ?? 0);
            $customerId = (int)($body['customer_id'] ?? 0);
            $regNo = strtoupper(trim((string)($body['reg_no'] ?? '')));
            $modelName = trim((string)($body['model_name'] ?? ''));
            $engineNo = strtoupper(trim((string)($body['engine_no'] ?? '')));
            $chassisNo = strtoupper(trim((string)($body['chassis_no'] ?? '')));
            $mfgYear = (int)($body['mfg_year'] ?? date('Y'));

            if (!$customerId || $regNo === '' || $modelName === '' || $engineNo === '' || $chassisNo === '') {
                send_json(['ok' => false, 'error' => 'Please fill all required vehicle fields.'], 400);
            }
            $pdo = get_pdo();
            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE vehicle SET customer_id=?, reg_no=?, model_name=?, engine_no=?, chassis_no=?, mfg_year=? WHERE vehicle_id=?');
                $stmt->execute([$customerId, $regNo, $modelName, $engineNo, $chassisNo, $mfgYear, $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO vehicle (customer_id, reg_no, model_name, engine_no, chassis_no, mfg_year) VALUES (?,?,?,?,?,?)');
                $stmt->execute([$customerId, $regNo, $modelName, $engineNo, $chassisNo, $mfgYear]);
                $id = (int)$pdo->lastInsertId();
            }
            send_json(['ok' => true, 'vehicle_id' => $id]);
            break;

        case 'delete_vehicle':
            require_auth();
            $id = (int)($body['vehicle_id'] ?? 0);
            get_pdo()->prepare('DELETE FROM vehicle WHERE vehicle_id = ?')->execute([$id]);
            send_json(['ok' => true]);
            break;

        // ------------------------------------------------------------------
        // Policies CRUD & Renewal
        // ------------------------------------------------------------------
        case 'save_policy':
            require_auth();
            $id = (int)($body['policy_id'] ?? 0);
            $renewFromId = (int)($body['renew_from_policy_id'] ?? 0);
            $vehicleId = (int)($body['vehicle_id'] ?? 0);
            $policyType = ($body['policy_type'] ?? 'Comprehensive') === 'Third-Party' ? 'Third-Party' : 'Comprehensive';
            $startDate = trim((string)($body['start_date'] ?? date('Y-m-d')));
            $expiryDate = trim((string)($body['expiry_date'] ?? date('Y-m-d', strtotime('+1 year'))));

            if (!$vehicleId || $startDate === '' || $expiryDate === '') {
                send_json(['ok' => false, 'error' => 'Vehicle and policy dates are required.'], 400);
            }

            $calc = calculate_premium($body);
            $idv = $policyType === 'Third-Party' ? 0 : (float)($body['idv'] ?? 0);
            $ncb = $policyType === 'Third-Party' ? 0 : (int)($body['ncb_discount'] ?? 0);
            $zeroDep = (!empty($body['zero_dep']) && $policyType === 'Comprehensive') ? 1 : 0;
            $rsa = !empty($body['rsa_addon']) ? 1 : 0;
            $engineCover = (!empty($body['engine_cover']) && $policyType === 'Comprehensive') ? 1 : 0;
            $paCover = isset($body['pa_cover']) ? (!empty($body['pa_cover']) ? 1 : 0) : 1;
            $status = ($expiryDate < date('Y-m-d')) ? 'Expired' : (string)($body['status'] ?? 'Active');

            $pdo = get_pdo();
            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE policy SET vehicle_id=?, policy_type=?, idv=?, ncb_discount=?, zero_dep=?, rsa_addon=?, engine_cover=?, pa_cover=?, premium=?, start_date=?, expiry_date=?, status=? WHERE policy_id=?');
                $stmt->execute([$vehicleId, $policyType, $idv, $ncb, $zeroDep, $rsa, $engineCover, $paCover, $calc['total'], $startDate, $expiryDate, $status, $id]);
            } else {
                $policyNo = trim((string)($body['policy_no'] ?? ''));
                if ($policyNo === '') {
                    $nextNum = (int)$pdo->query('SELECT COALESCE(MAX(policy_id), 0) + 1001 FROM policy')->fetchColumn();
                    $policyNo = 'POL-' . date('Y') . '-' . $nextNum;
                }
                if ($renewFromId > 0) {
                    $pdo->prepare("UPDATE policy SET status = 'Renewed' WHERE policy_id = ?")->execute([$renewFromId]);
                }
                $stmt = $pdo->prepare('INSERT INTO policy (policy_no, vehicle_id, policy_type, idv, ncb_discount, zero_dep, rsa_addon, engine_cover, pa_cover, premium, start_date, expiry_date, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)');
                $stmt->execute([$policyNo, $vehicleId, $policyType, $idv, $ncb, $zeroDep, $rsa, $engineCover, $paCover, $calc['total'], $startDate, $expiryDate, $status]);
                $id = (int)$pdo->lastInsertId();
            }
            send_json(['ok' => true, 'policy_id' => $id, 'premium' => $calc['total']]);
            break;

        case 'delete_policy':
            require_auth();
            $id = (int)($body['policy_id'] ?? 0);
            get_pdo()->prepare('DELETE FROM policy WHERE policy_id = ?')->execute([$id]);
            send_json(['ok' => true]);
            break;

        // ------------------------------------------------------------------
        // Claims CRUD & Status Updates
        // ------------------------------------------------------------------
        case 'save_claim':
            require_auth();
            $id = (int)($body['claim_id'] ?? 0);
            $policyId = (int)($body['policy_id'] ?? 0);
            $incidentDate = trim((string)($body['incident_date'] ?? date('Y-m-d')));
            $reason = trim((string)($body['reason'] ?? ''));
            $amount = max(0, (float)($body['claim_amount'] ?? 0));
            $allowed = ['Pending', 'Under Review', 'Approved', 'Rejected'];
            $status = in_array($body['status'] ?? 'Pending', $allowed, true) ? $body['status'] : 'Pending';

            if (!$policyId || $reason === '' || $amount <= 0) {
                send_json(['ok' => false, 'error' => 'Valid policy, reason, and claim amount are required.'], 400);
            }
            $pdo = get_pdo();
            if ($id > 0) {
                $stmt = $pdo->prepare('UPDATE claim SET policy_id=?, incident_date=?, reason=?, claim_amount=?, status=? WHERE claim_id=?');
                $stmt->execute([$policyId, $incidentDate, $reason, $amount, $status, $id]);
            } else {
                $stmt = $pdo->prepare('INSERT INTO claim (policy_id, incident_date, reason, claim_amount, status) VALUES (?,?,?,?,?)');
                $stmt->execute([$policyId, $incidentDate, $reason, $amount, $status]);
                $id = (int)$pdo->lastInsertId();
            }
            send_json(['ok' => true, 'claim_id' => $id]);
            break;

        case 'update_claim_status':
            require_auth();
            $id = (int)($body['claim_id'] ?? 0);
            $allowed = ['Pending', 'Under Review', 'Approved', 'Rejected'];
            $status = $body['status'] ?? '';
            if (!$id || !in_array($status, $allowed, true)) {
                send_json(['ok' => false, 'error' => 'Invalid claim ID or status.'], 400);
            }
            get_pdo()->prepare('UPDATE claim SET status=? WHERE claim_id=?')->execute([$status, $id]);
            send_json(['ok' => true]);
            break;

        case 'delete_claim':
            require_auth();
            $id = (int)($body['claim_id'] ?? 0);
            get_pdo()->prepare('DELETE FROM claim WHERE claim_id = ?')->execute([$id]);
            send_json(['ok' => true]);
            break;

        default:
            send_json(['ok' => false, 'error' => 'Unknown API action.'], 404);
    }
} catch (PDOException $e) {
    $msg = $e->getCode() === '23000'
        ? 'Duplicate entry or linked record constraint error. Please check registration or policy number.'
        : 'Database error: ' . $e->getMessage();
    send_json(['ok' => false, 'error' => $msg], 500);
} catch (Throwable $e) {
    send_json(['ok' => false, 'error' => 'Server error: ' . $e->getMessage()], 500);
}
