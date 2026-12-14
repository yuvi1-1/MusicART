// Base URL of the MusicART backend. Set VITE_API_URL in frontend/.env for
// deployments; defaults to the local Express server.
export const API_BASE_URL: string =
  import.meta.env.VITE_API_URL ?? "http://localhost:5050";
