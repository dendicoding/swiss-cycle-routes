/// <reference types="vite/client" />

interface Window {
	__ENV__?: {
		VITE_ORS_API_KEY?: string;
		VITE_SUPABASE_URL?: string;
		VITE_SUPABASE_ANON_KEY?: string;
	};
}
