<?php
/** @var array $_ */
?>

<div class="section" id="s3presign">
	<h2><?php p($l->t('S3 Presigned Links')); ?></h2>

	<p class="settings-hint">
		<?php p($l->t('Control who can generate presigned S3 URLs via the Files action.')); ?>
	</p>

	<form action="<?php p($_['saveUrl']); ?>" method="POST">
		<input type="hidden" name="requesttoken" value="<?php p($_['requesttoken']) ?>">

		<p>
			<label>
				<input type="checkbox" name="allowAdmins" value="yes" <?php if ((bool)$_['allowAdmins']) { p('checked'); } ?>>
				<?php p($l->t('Allow Nextcloud admins')); ?>
			</label>
		</p>

		<p>
			<label for="s3presignAllowedGroups"><?php p($l->t('Allowed groups')); ?></label><br>
			<input id="s3presignAllowedGroups"
				   type="text"
				   name="allowedGroups"
				   style="width: min(900px, 100%);"
				   value="<?php p($_['allowedGroups']); ?>"
				   placeholder="Kreditoren, admin">
			<br>
			<em class="settings-hint"><?php p($l->t('Comma or space separated group IDs.')); ?></em>
		</p>

		<p>
			<input type="submit" class="button" value="<?php p($l->t('Save')); ?>">
		</p>
	</form>
</div>
