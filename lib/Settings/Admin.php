<?php

declare(strict_types=1);

namespace OCA\S3Presign\Settings;

use OCA\S3Presign\AppInfo\Application;
use OCP\AppFramework\Http\TemplateResponse;
use OCP\IConfig;
use OCP\IURLGenerator;
use OCP\Settings\ISettings;

class Admin implements ISettings {
	public function __construct(
		private IConfig $config,
		private IURLGenerator $urlGenerator,
	) {
	}

	public function getForm(): TemplateResponse {
		$allowAdmins = $this->config->getAppValue(Application::APP_ID, 'allow_admins', 'yes') === 'yes';
		$groupsJson = $this->config->getAppValue(Application::APP_ID, 'allowed_groups_json', '[\"Kreditoren\",\"admin\"]');
		$groups = json_decode($groupsJson, true);
		if (!is_array($groups)) {
			$groups = ['Kreditoren', 'admin'];
		}

		return new TemplateResponse(Application::APP_ID, 'admin', [
			'saveUrl' => $this->urlGenerator->linkToRoute('s3presign.settings.save'),
			'allowAdmins' => $allowAdmins,
			'allowedGroups' => implode(', ', array_values(array_filter(array_map(static fn ($g) => is_string($g) ? trim($g) : '', $groups)))),
		]);
	}

	public function getSection(): string {
		return 'security';
	}

	public function getPriority(): int {
		return 60;
	}
}
