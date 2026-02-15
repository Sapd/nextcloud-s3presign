<?php

declare(strict_types=1);

namespace OCA\S3Presign\Controller;

use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\RedirectResponse;
use OCP\IConfig;
use OCP\IRequest;
use OCP\IURLGenerator;

class SettingsController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private IConfig $config,
		private IURLGenerator $urlGenerator,
	) {
		parent::__construct($appName, $request);
	}

	/**
	 * @AdminRequired
	 */
	public function save(string $allowedGroups = '', string $allowAdmins = 'no'): RedirectResponse {
		$groups = preg_split('/[\\s,]+/', $allowedGroups, -1, PREG_SPLIT_NO_EMPTY) ?: [];
		$groups = array_values(array_unique(array_filter(array_map(static fn ($g) => trim((string)$g), $groups), static fn ($g) => $g !== '')));

		$this->config->setAppValue($this->appName, 'allow_admins', $allowAdmins === 'yes' ? 'yes' : 'no');
		$this->config->setAppValue($this->appName, 'allowed_groups_json', json_encode($groups, JSON_UNESCAPED_SLASHES));

		return new RedirectResponse($this->urlGenerator->linkToRoute('settings.AdminSettings.index', [
			'section' => 'security',
		]) . '#s3presign');
	}
}
