(function () {
	'use strict';

	var APP_ID = 's3presign';
	var ACTION_ID = 's3presign_copy';
	var VERSION = '0.3.4';
	var MAX_EXPIRES_SECONDS = 7 * 24 * 3600;

	function getFileId(node) {
		if (!node) return null;
		return node.fileid ?? node.fileId ?? node.file_id ?? node.id ?? null;
	}

	function isDirectory(node) {
		if (!node) return false;
		var mt = node.mimetype ?? node.mime ?? '';
		if (mt === 'httpd/unix-directory') return true;
		var type = node.type ?? node.fileType;
		// Nextcloud varies: sometimes 'dir', sometimes numeric enums.
		if (type === 'dir' || type === 'folder') return true;
		if (type === 2) return true;
		return false;
	}

	function enabled(nodes) {
		if (!Array.isArray(nodes) || nodes.length !== 1) return false;
		var node = nodes[0];
		if (isDirectory(node)) return false;
		return !!getFileId(node);
	}

	function notify(msg) {
		try {
			if (globalThis.OC && OC.Notification && typeof OC.Notification.showTemporary === 'function') {
				OC.Notification.showTemporary(msg);
				return;
			}
		} catch (e) {}
		// eslint-disable-next-line no-alert
		alert(msg);
	}

	function ensureStyles() {
		if (document.getElementById('s3presign-style')) return;
		var style = document.createElement('style');
		style.id = 's3presign-style';
		style.textContent =
			'.s3presign-overlay{position:fixed;inset:0;background:rgba(0,0,0,.35);display:flex;align-items:center;justify-content:center;z-index:10000;}' +
			'.s3presign-modal{width:min(720px, calc(100vw - 32px));background:var(--color-main-background);color:var(--color-main-text);border-radius:var(--border-radius-large,12px);box-shadow:0 10px 30px rgba(0,0,0,.35);border:1px solid var(--color-border);}' +
			'.s3presign-head{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 16px;border-bottom:1px solid var(--color-border);}' +
			'.s3presign-title{font-size:15px;font-weight:600;}' +
			'.s3presign-close{appearance:none;border:0;background:transparent;color:inherit;padding:6px 10px;border-radius:8px;cursor:pointer;}' +
			'.s3presign-close:hover{background:var(--color-background-hover);}' +
			'.s3presign-body{padding:16px;display:flex;flex-direction:column;gap:12px;}' +
			'.s3presign-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap;}' +
			'.s3presign-label{font-size:12px;color:var(--color-text-maxcontrast);min-width:64px;}' +
			'.s3presign-url{flex:1 1 420px;min-width:220px;padding:10px 12px;border-radius:10px;border:1px solid var(--color-border);background:var(--color-main-background);color:inherit;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:12px;}' +
			'.s3presign-url:focus{outline:2px solid var(--color-primary-element);outline-offset:1px;}' +
			'.s3presign-select,.s3presign-input{padding:8px 10px;border-radius:10px;border:1px solid var(--color-border);background:var(--color-main-background);color:inherit;}' +
			'.s3presign-btn{appearance:none;border:1px solid var(--color-border-dark);background:var(--color-main-background);color:inherit;padding:9px 12px;border-radius:10px;cursor:pointer;}' +
			'.s3presign-btn:hover{background:var(--color-background-hover);}' +
			'.s3presign-btn.primary{border-color:var(--color-primary-element);background:var(--color-primary-element);color:var(--color-primary-text);}' +
			'.s3presign-btn.primary:hover{filter:brightness(0.97);}' +
			'.s3presign-help{font-size:12px;color:var(--color-text-maxcontrast);}' +
			'.s3presign-error{font-size:12px;color:var(--color-error);}' +
			'.s3presign-spinner{width:14px;height:14px;border-radius:999px;border:2px solid var(--color-border);border-top-color:var(--color-primary-element);animation:s3presign-spin .9s linear infinite;}' +
			'@keyframes s3presign-spin{to{transform:rotate(360deg)}}';
		document.head.appendChild(style);
	}

	function clampExpiresSeconds(v) {
		if (!Number.isFinite(v) || v <= 0) v = 3600;
		if (v < 60) v = 60;
		if (v > MAX_EXPIRES_SECONDS) v = MAX_EXPIRES_SECONDS;
		return v;
	}

	async function presign(fileId, expiresSeconds) {
		if (!globalThis.OC || typeof OC.generateUrl !== 'function') {
			throw new Error('Nextcloud OC API not available');
		}

		var body = new URLSearchParams();
		body.set('fileId', String(fileId));
		body.set('expiresSeconds', String(expiresSeconds));

		var res = await fetch(OC.generateUrl('/apps/' + APP_ID + '/presign'), {
			method: 'POST',
			headers: {
				'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
				requesttoken: OC.requestToken,
				Accept: 'application/json',
			},
			body: body.toString(),
		});

		var json;
		try {
			json = await res.json();
		} catch (e) {
			json = null;
		}

		if (!res.ok || !json || !json.url) {
			var msg = (json && (json.message || json.error)) ? (json.message || json.error) : ('Request failed (' + res.status + ')');
			throw new Error(msg);
		}

		return json;
	}

	function openModal(opts) {
		ensureStyles();

		var overlay = document.createElement('div');
		overlay.className = 's3presign-overlay';
		overlay.tabIndex = -1;

		var modal = document.createElement('div');
		modal.className = 's3presign-modal';

		var head = document.createElement('div');
		head.className = 's3presign-head';

		var title = document.createElement('div');
		title.className = 's3presign-title';
		title.textContent = 'Presigned S3 link';

		var closeBtn = document.createElement('button');
		closeBtn.className = 's3presign-close';
		closeBtn.type = 'button';
		closeBtn.textContent = 'Close';

		head.appendChild(title);
		head.appendChild(closeBtn);

		var body = document.createElement('div');
		body.className = 's3presign-body';

		var urlRow = document.createElement('div');
		urlRow.className = 's3presign-row';
		var urlLabel = document.createElement('div');
		urlLabel.className = 's3presign-label';
		urlLabel.textContent = 'URL';
		var urlInput = document.createElement('input');
		urlInput.className = 's3presign-url';
		urlInput.type = 'text';
		urlInput.readOnly = true;
		urlInput.value = '';
		var copyBtn = document.createElement('button');
		copyBtn.className = 's3presign-btn primary';
		copyBtn.type = 'button';
		copyBtn.textContent = 'Copy';
		urlRow.appendChild(urlLabel);
		urlRow.appendChild(urlInput);
		urlRow.appendChild(copyBtn);

		var expRow = document.createElement('div');
		expRow.className = 's3presign-row';
		var expLabel = document.createElement('div');
		expLabel.className = 's3presign-label';
		expLabel.textContent = 'Expires';

		var select = document.createElement('select');
		select.className = 's3presign-select';
		var presets = [
			{ label: '15 minutes', v: 15 * 60 },
			{ label: '1 hour', v: 60 * 60 },
			{ label: '6 hours', v: 6 * 60 * 60 },
			{ label: '1 day', v: 24 * 60 * 60 },
			{ label: '7 days', v: 7 * 24 * 60 * 60 },
			{ label: 'Custom', v: -1 },
		];
		presets.forEach(function (p) {
			var o = document.createElement('option');
			o.value = String(p.v);
			o.textContent = p.label;
			select.appendChild(o);
		});

		var customInput = document.createElement('input');
		customInput.className = 's3presign-input';
		customInput.type = 'number';
		customInput.min = '60';
		customInput.max = String(MAX_EXPIRES_SECONDS);
		customInput.step = '1';
		customInput.placeholder = 'seconds';
		customInput.style.display = 'none';

		var regenBtn = document.createElement('button');
		regenBtn.className = 's3presign-btn';
		regenBtn.type = 'button';
		regenBtn.textContent = 'Regenerate';

		var spinner = document.createElement('div');
		spinner.className = 's3presign-spinner';
		spinner.style.display = 'none';

		expRow.appendChild(expLabel);
		expRow.appendChild(select);
		expRow.appendChild(customInput);
		expRow.appendChild(regenBtn);
		expRow.appendChild(spinner);

		var help = document.createElement('div');
		help.className = 's3presign-help';
		help.textContent = 'Max expiry is 7 days (S3 SigV4 limitation).';

		var error = document.createElement('div');
		error.className = 's3presign-error';
		error.style.display = 'none';

		body.appendChild(urlRow);
		body.appendChild(expRow);
		body.appendChild(help);
		body.appendChild(error);

		modal.appendChild(head);
		modal.appendChild(body);
		overlay.appendChild(modal);
		document.body.appendChild(overlay);

		function cleanup() {
			document.removeEventListener('keydown', onKeydown, true);
			overlay.remove();
		}

		function onKeydown(e) {
			if (e.key === 'Escape') {
				e.preventDefault();
				cleanup();
			}
		}

		document.addEventListener('keydown', onKeydown, true);

		closeBtn.addEventListener('click', cleanup);
		overlay.addEventListener('click', function (e) {
			if (e.target === overlay) cleanup();
		});

		copyBtn.addEventListener('click', async function () {
			var url = urlInput.value;
			if (!url) return;
			try {
				await navigator.clipboard.writeText(url);
				notify('Presigned URL copied');
			} catch (e) {
				urlInput.focus();
				urlInput.select();
				notify('Select + copy the URL (clipboard access blocked)');
			}
		});

		var state = {
			expiresSeconds: clampExpiresSeconds(opts.expiresSeconds ?? 3600),
			fileId: opts.fileId,
		};

		function setBusy(b) {
			spinner.style.display = b ? '' : 'none';
			regenBtn.disabled = b;
			copyBtn.disabled = b;
			select.disabled = b;
			customInput.disabled = b;
		}

		function setError(msg) {
			error.textContent = msg || '';
			error.style.display = msg ? '' : 'none';
		}

		async function generate() {
			setError('');
			setBusy(true);
			try {
				var json = await presign(state.fileId, state.expiresSeconds);
				urlInput.value = json.url;
				urlInput.focus();
				urlInput.select();
			} catch (e) {
				setError(String(e && e.message ? e.message : e));
			} finally {
				setBusy(false);
			}
		}

		function applyPreset() {
			var v = parseInt(select.value, 10);
			if (v === -1) {
				customInput.style.display = '';
				customInput.value = String(state.expiresSeconds);
				customInput.focus();
				return;
			}
			customInput.style.display = 'none';
			state.expiresSeconds = clampExpiresSeconds(v);
			generate();
		}

		select.addEventListener('change', applyPreset);
		customInput.addEventListener('change', function () {
			state.expiresSeconds = clampExpiresSeconds(parseInt(customInput.value, 10));
			generate();
		});
		regenBtn.addEventListener('click', function () {
			if (customInput.style.display !== 'none') {
				state.expiresSeconds = clampExpiresSeconds(parseInt(customInput.value, 10));
			}
			generate();
		});

		(function initPreset() {
			var best = null;
			presets.forEach(function (p) {
				if (p.v <= 0) return;
				var dist = Math.abs(p.v - state.expiresSeconds);
				if (!best || dist < best.dist) best = { dist: dist, v: p.v };
			});
			if (best) select.value = String(best.v);
		})();

		generate();
	}

	function execOne(node) {
		var fileId = getFileId(node);
		if (!fileId) {
			notify('Could not determine file id');
			return;
		}
		openModal({ fileId: fileId, expiresSeconds: 3600 });
	}

	function linkIcon() {
		return (
			'<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
			'<path d="M10 13a5 5 0 0 0 7.07 0l1.41-1.41a5 5 0 0 0 0-7.07 5 5 0 0 0-7.07 0L10.5 4.5"/>' +
			'<path d="M14 11a5 5 0 0 0-7.07 0L5.52 12.4a5 5 0 0 0 0 7.07 5 5 0 0 0 7.07 0L13.5 19.5"/>' +
			'</svg>'
		);
	}

	function registerInArray(name, action) {
		if (typeof globalThis[name] === 'undefined') globalThis[name] = [];
		var arr = globalThis[name];
		if (!Array.isArray(arr)) return;
		if (arr.find(function (a) { return a && a.id === action.id; })) return;
		arr.push(action);
	}

	function register() {
		globalThis.__s3presign = {
			registered: true,
			version: VERSION,
			registeredAt: new Date().toISOString(),
		};

		var action = {
			id: ACTION_ID,
			order: 50,
			displayName: function () { return 'Copy presigned S3 link'; },
			iconSvgInline: linkIcon,
			enabled: function (nodes) {
				var ok = enabled(nodes);
				try {
					globalThis.__s3presign.lastEnabled = {
						ok: ok,
						nodesLen: Array.isArray(nodes) ? nodes.length : null,
						node0: Array.isArray(nodes) ? nodes[0] : null,
					};
				} catch (e) {}
				return ok;
			},
			exec: function (nodeOrNodes) {
				var node = Array.isArray(nodeOrNodes) ? nodeOrNodes[0] : nodeOrNodes;
				return execOne(node);
			},
		};

		registerInArray('_nc_filelistactions', action);
		registerInArray('_nc_fileactions', action);
	}

	register();
})();
