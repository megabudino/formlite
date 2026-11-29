/** Up to two initials for an avatar placeholder: "Ada Lovelace" → "AL". */
export function initials(nameOrEmail: string | null | undefined): string {
	return (nameOrEmail || '?')
		.split(/\s+/)
		.map((part) => part[0])
		.join('')
		.slice(0, 2)
		.toUpperCase();
}
