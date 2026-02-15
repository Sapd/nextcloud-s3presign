<?php

declare(strict_types=1);

namespace OCA\S3Presign\Listener;

use OCA\Files\Event\LoadAdditionalScriptsEvent;
use OCA\S3Presign\AppInfo\Application;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

/** @template-implements IEventListener<LoadAdditionalScriptsEvent> */
class LoadAdditionalScripts implements IEventListener {
	public function handle(Event $event): void {
		if (!($event instanceof LoadAdditionalScriptsEvent)) {
			return;
		}

		Util::addInitScript(Application::APP_ID, 'init');
	}
}
