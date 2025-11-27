<?php
header('Content-Type: application/json; charset=utf-8');

$input = file_get_contents('php://input');
if (!$input) {
	echo json_encode(['status' => 'error', 'message' => 'No input']);
	exit;
}

$data = json_decode($input, true);
if ($data === null && json_last_error() !== JSON_ERROR_NONE) {
	echo json_encode(['status' => 'error', 'message' => 'Invalid JSON']);
	exit;
}

$slides = [];
if (isset($data['slides']) && is_array($data['slides'])) {
	$slides = $data['slides'];
}

$filename = __DIR__ . '/carousel.json';
$ok = file_put_contents($filename, json_encode(['slides' => $slides], JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE), LOCK_EX);
if ($ok === false) {
	echo json_encode(['status' => 'error', 'message' => 'Failed to write file']);
	exit;
}

echo json_encode(['status' => 'ok', 'saved' => count($slides)]);
exit;
?>