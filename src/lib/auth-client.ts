import { createAuthClient } from 'better-auth/svelte';

// SSO providers from the genericOAuth plugin sign in through the core signIn.social.
export const authClient = createAuthClient();
