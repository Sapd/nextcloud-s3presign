<?php

declare(strict_types=1);

namespace OCA\S3Presign\Controller;

use OCA\Files_External\Lib\Storage\AmazonS3;
use OCP\AppFramework\Controller;
use OCP\AppFramework\Http\JSONResponse;
use OCP\Files\File;
use OCP\Files\IRootFolder;
use OCP\Files\Mount\IMountManager;
use OCP\Files\Node;
use OCP\IConfig;
use OCP\IGroupManager;
use OCP\IRequest;
use OCP\IUserSession;

class PresignController extends Controller {
	public function __construct(
		string $appName,
		IRequest $request,
		private IRootFolder $rootFolder,
		private IUserSession $userSession,
		private IConfig $config,
		private IGroupManager $groupManager,
		private IMountManager $mountManager,
	) {
		parent::__construct($appName, $request);
	}

	/**
	 * Generate a presigned GET URL for an S3-backed external storage file.
	 *
	 * @NoAdminRequired
	 */
	public function presign(int $fileId, int $expiresSeconds = 900): JSONResponse {
		$user = $this->userSession->getUser();
		if ($user === null) {
			return new JSONResponse(['error' => 'not_authenticated'], 401);
		}

		$uid = $user->getUID();

		// Configurable access control (Admin settings)
		$allowAdmins = $this->config->getAppValue($this->appName, 'allow_admins', 'yes') === 'yes';
		$groupsJson = $this->config->getAppValue($this->appName, 'allowed_groups_json', '["Kreditoren","admin"]');
		$groups = json_decode($groupsJson, true);
		if (!is_array($groups)) {
			$groups = ['Kreditoren', 'admin'];
		}
		$groups = array_values(array_filter(array_map(static fn ($g) => is_string($g) ? trim($g) : '', $groups), static fn ($g) => $g !== ''));

		$allowed = false;
		if ($allowAdmins && $this->groupManager->isAdmin($uid)) {
			$allowed = true;
		} else {
			foreach ($groups as $group) {
				if ($this->groupManager->isInGroup($uid, $group)) {
					$allowed = true;
					break;
				}
			}
		}

		if (!$allowed) {
			return new JSONResponse(['error' => 'forbidden'], 403);
		}

		// Clamp expiry: 60s..7d
		$expiresSeconds = max(60, min($expiresSeconds, 7 * 24 * 3600));

		try {
			$node = $this->rootFolder->getById($fileId)[0] ?? null;
			if (!($node instanceof Node)) {
				return new JSONResponse(['error' => 'not_found'], 404);
			}
			if (!($node instanceof File)) {
				return new JSONResponse(['error' => 'not_a_file'], 400);
			}

			$nodePath = $node->getPath();
			$mount = $this->mountManager->find($nodePath);
			if ($mount === null) {
				return new JSONResponse(['error' => 'no_mount'], 400);
			}

			// Derive the path inside the mount (S3 object key).
			$mountPoint = rtrim($mount->getMountPoint(), '/');
			$internal = ltrim(substr($nodePath, strlen($mountPoint)), '/');
			if ($internal === '') {
				return new JSONResponse(['error' => 'invalid_internal_path'], 400);
			}

			$storage = $this->unwrapStorage($mount->getStorage());
			if (!($storage instanceof AmazonS3)) {
				return new JSONResponse(['error' => 'not_s3_external_storage'], 400);
			}

			$client = $storage->getConnection();
			$cmd = $client->getCommand('GetObject', [
				'Bucket' => $storage->getBucket(),
				'Key' => $internal,
				// Make downloads friendlier when opening the link in a browser.
				'ResponseContentDisposition' => 'attachment; filename="' . addcslashes($node->getName(), '"\\') . '"',
			]);

			$req = $client->createPresignedRequest($cmd, '+' . $expiresSeconds . ' seconds');

			return new JSONResponse([
				'url' => (string)$req->getUri(),
				'expiresSeconds' => $expiresSeconds,
			]);
		} catch (\Throwable $e) {
			return new JSONResponse([
				'error' => 'exception',
				'message' => $e->getMessage(),
			], 500);
		}
	}

	private function unwrapStorage($storage) {
		// Unwrap storage wrappers to reach the underlying backend.
		for ($i = 0; $i < 20; $i++) {
			if (is_object($storage) && method_exists($storage, 'getWrapperStorage')) {
				$next = $storage->getWrapperStorage();
				if ($next === null || $next === $storage) {
					break;
				}
				$storage = $next;
				continue;
			}
			break;
		}
		return $storage;
	}
}
