/**
 * Browser-only loader for the Google Maps JavaScript API.
 *
 * Injects the script once and shares the promise, so the map and every
 * address autocomplete input can wait on the same load regardless of which
 * component mounts first (or re-mounts after client-side navigation).
 */

declare global {
  interface Window {
    google: typeof google;
    __onGoogleMapsLoaded?: () => void;
  }
}

let loadPromise: Promise<typeof google> | null = null;

export function loadGoogleMaps(): Promise<typeof google> {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Google Maps can only be loaded in the browser'));
  }
  if (window.google?.maps?.places) {
    return Promise.resolve(window.google);
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<typeof google>((resolve, reject) => {
    window.__onGoogleMapsLoaded = () => resolve(window.google);

    const params = new URLSearchParams({
      key: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ?? '',
      libraries: 'places',
      loading: 'async',
      callback: '__onGoogleMapsLoaded',
    });
    const script = document.createElement('script');
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.onerror = () => {
      loadPromise = null; // allow a retry on the next mount
      script.remove();
      reject(new Error('Failed to load Google Maps'));
    };
    document.head.appendChild(script);
  });

  return loadPromise;
}
