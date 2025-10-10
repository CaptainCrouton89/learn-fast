/**
 * Development-only authentication utilities
 * Allows API testing without real authentication in local environment
 */

export const DEV_USER_ID = "6a16bf51-a7d4-4eff-b4a9-04a1cf03e96f";

/**
 * Check if we should bypass auth in development
 */
export function shouldBypassAuth(): boolean {
  return process.env.NODE_ENV === "development" && process.env.NEXT_PUBLIC_DISABLE_AUTH === "true";
}

/**
 * Get mock user for development
 */
export function getDevUser() {
  return {
    id: DEV_USER_ID,
    email: "dev@localhost",
    aud: "authenticated",
    role: "authenticated",
  };
}
