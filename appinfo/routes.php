<?php

declare(strict_types=1);

return [
	'routes' => [
		[
			'name' => 'presign#presign',
			'url' => '/presign',
			'verb' => 'POST',
		],
		[
			'name' => 'settings#save',
			'url' => '/settings/admin',
			'verb' => 'POST',
		],
	],
];
