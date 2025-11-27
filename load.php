<?php
header('Content-Type: application/json; charset=utf-8');

$filename = __DIR__ . '/carousel.json';
if (!file_exists($filename)) {
	echo json_encode(['slides' => []]);
	exit;
}

$content = file_get_contents($filename);
if ($content === false) {
	echo json_encode(['slides' => []]);
	exit;
}

$data = json_decode($content, true);
if ($data === null) {
	echo json_encode(['slides' => []]);
	exit;
}

echo json_encode(['slides' => ($data['slides'] ?? [])]);
exit;
?>
