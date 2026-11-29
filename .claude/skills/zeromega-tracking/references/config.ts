// Template for `src/lib/tracking/config.ts`.
// Google Ads: the conversion ID and the label of each conversion action.
// In Google Ads: Goals → Conversions → open the action → "Tag setup" →
// "Install the tag yourself": `send_to: 'AW-123456789/AbCdEfGh'` is ID/label.
// When migrating from GTM they are the same values the container used.
export const ADS_CONVERSION_ID = 'AW-XXXXXXXXX';

export const ADS_LABELS = {
	/** Booking form sent. */
	booking: 'XXXXXXXXXXXXXXXX',
	/** Contact form sent. */
	contact: 'XXXXXXXXXXXXXXXX'
};
