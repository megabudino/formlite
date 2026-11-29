import { escapeHtml } from '$lib/email-template';
import type { EmailMessage } from '$lib/email';
import { ROLE_LABELS, type AssignableRole } from '$lib/roles';
import { INVITE_TTL_DAYS } from './members';

export interface InviteEmailInput {
	workspaceName: string;
	inviterName: string;
	role: AssignableRole;
	url: string;
}

export function buildInviteEmail({ workspaceName, inviterName, role, url }: InviteEmailInput): EmailMessage {
	const roleLabel = ROLE_LABELS[role].toLowerCase();
	const subject = `${inviterName} invited you to ${workspaceName} on Formlite`;
	const text = [
		`${inviterName} invited you to join the "${workspaceName}" workspace on Formlite as ${roleLabel === 'admin' ? 'an' : 'a'} ${roleLabel}.`,
		'',
		'Accept the invite:',
		url,
		'',
		`The link works for ${INVITE_TTL_DAYS} days. If you weren't expecting this, you can ignore this email.`
	].join('\n');

	const html = `<!doctype html>
<html><body style="margin:0;padding:24px;background:#f4faf6;font-family:system-ui,-apple-system,'Segoe UI',sans-serif;color:#05241a">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border-radius:14px;padding:32px">
<p style="margin:0 0 16px;font-size:16px;line-height:24px"><strong>${escapeHtml(inviterName)}</strong> invited you to join the <strong>${escapeHtml(workspaceName)}</strong> workspace on Formlite as ${roleLabel === 'admin' ? 'an' : 'a'} ${escapeHtml(roleLabel)}.</p>
<p style="margin:24px 0"><a href="${escapeHtml(url)}" style="display:inline-block;background:#00d68f;color:#04261a;font-weight:600;text-decoration:none;padding:12px 20px;border-radius:10px">Accept the invite</a></p>
<p style="margin:0;font-size:13px;line-height:20px;color:#3f5e51">The link works for ${INVITE_TTL_DAYS} days. If you weren't expecting this, you can ignore this email.</p>
</div>
</body></html>`;

	return { subject, text, html, fromName: 'Formlite' };
}
