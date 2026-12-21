import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext.tsx';
import { wakeUpBackend } from '../../services/api.ts';

// Office Coordinates from Google Maps (https://maps.app.goo.gl/Kr79KhSYvdmvGCyc6)
const OFFICE_LAT = 23.2338255;
const OFFICE_LNG = 77.4355138;
const OFFICE_RADIUS_METERS = 500; // 500 meters radius

// Helper: Haversine Formula for distance calculation in meters
function getDistanceMeters(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371e3; // Earth radius in meters
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

interface LoginLocationResult {
  isOfficeLocation: boolean;
  latitude?: number;
  longitude?: number;
  locationName?: string;
  source?: 'gps' | 'ip' | 'unknown';
}

function getBrowserPosition(enableHighAccuracy: boolean, timeout: number): Promise<GeolocationPosition> {
  return new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy,
      timeout,
      maximumAge: 0,
    });
  });
}

async function reverseGeocodeEnglish(lat: number, lng: number): Promise<string> {
  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=en`
    );
    const data = await res.json();
    const addr = data?.address;
    if (addr && typeof addr === 'object') {
      const parts = [
        addr.road || addr.amenity || addr.building,
        addr.neighbourhood || addr.suburb || addr.quarter,
        addr.city || addr.town || addr.village || addr.state_district,
        addr.state,
        addr.postcode,
      ].filter(Boolean);
      const uniqueParts = parts.filter((part: string, idx: number) => parts.indexOf(part) === idx);
      if (uniqueParts.length > 0) {
        return uniqueParts.join(', ');
      }
    }
    if (typeof data?.display_name === 'string' && data.display_name.trim()) {
      return data.display_name.split(',').slice(0, 4).map((p: string) => p.trim()).join(', ');
    }
  } catch {
    // Ignore reverse-geocoding errors and fall back to coordinates
  }
  return `Outside Office (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
}

// Acquire accurate fresh location via Browser GPS (high accuracy -> standard),
// falling back to clearly labelled approximate IP lookup only if GPS is unavailable/denied.
async function acquireLocation(): Promise<LoginLocationResult> {
  if (navigator.geolocation) {
    let pos: GeolocationPosition | null = null;
    try {
      pos = await getBrowserPosition(true, 10000);
    } catch {
      try {
        pos = await getBrowserPosition(false, 8000);
      } catch {
        pos = null;
      }
    }

    if (pos) {
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const dist = getDistanceMeters(lat, lng, OFFICE_LAT, OFFICE_LNG);

      if (dist <= OFFICE_RADIUS_METERS) {
        return { isOfficeLocation: true, latitude: lat, longitude: lng, locationName: 'In Office', source: 'gps' };
      }

      const place = await reverseGeocodeEnglish(lat, lng);
      return {
        isOfficeLocation: false,
        latitude: lat,
        longitude: lng,
        locationName: place,
        source: 'gps',
      };
    }
  }

  // Fallback only when browser GPS is denied or unavailable.
  try {
    const res = await fetch('https://ipapi.co/json/');
    const data = await res.json();
    if (data && data.latitude && data.longitude) {
      const lat = Number(data.latitude);
      const lng = Number(data.longitude);
      const dist = getDistanceMeters(lat, lng, OFFICE_LAT, OFFICE_LNG);

      if (dist <= OFFICE_RADIUS_METERS) {
        return { isOfficeLocation: true, latitude: lat, longitude: lng, locationName: 'In Office', source: 'ip' };
      }
      const place = [data.city, data.region, data.country_name].filter(Boolean).join(', ');
      return {
        isOfficeLocation: false,
        latitude: lat,
        longitude: lng,
        locationName: place
          ? `Approximate IP location: ${place}`
          : `Approximate IP location (${lat.toFixed(5)}, ${lng.toFixed(5)})`,
        source: 'ip',
      };
    }
  } catch {
    // Ignore IP lookup failure
  }

  return { isOfficeLocation: false, locationName: 'Location unavailable (enable browser GPS)', source: 'unknown' };
}

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Location data acquired silently in background (does not show on sign-in UI)
  const [locationData, setLocationData] = useState<LoginLocationResult>({
    isOfficeLocation: false,
    locationName: 'Location pending',
    source: 'unknown',
  });

  // Background backend wake-up & Geolocation Detection on mount
  useEffect(() => {
    wakeUpBackend();
    acquireLocation().then(setLocationData);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password.trim()) {
      setError('Please enter your Employee ID/Email and password.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Re-resolve location if we do not yet have a fresh browser GPS fix
      let currentLoc = locationData;
      if (currentLoc.source !== 'gps') {
        currentLoc = await acquireLocation();
        setLocationData(currentLoc);
      }

      const user = await login(identifier.trim(), password, {
        isOfficeLocation: currentLoc.isOfficeLocation,
        latitude: currentLoc.latitude,
        longitude: currentLoc.longitude,
        locationName: currentLoc.locationName,
      });
      if (user.role === 'ADMIN') navigate('/admin/dashboard', { replace: true });
      else if (user.role === 'HR') navigate('/hr/dashboard', { replace: true });
      else navigate('/employee/dashboard', { replace: true });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Login failed. Please check your credentials.';
      setError(msg.includes('401') || msg.includes('Bad credentials')
        ? 'Invalid Employee ID/Email or password.'
        : msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <div className="mb-6">
        <h2 className="text-xl font-bold text-[#1F1410]">Sign in to your account</h2>
        <p className="text-[#78655A] text-sm mt-1">Enter your Employee ID or email address</p>
      </div>

      {error && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700 font-medium">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-semibold text-[#1F1410] mb-1.5">
            Employee ID or Email
          </label>
          <input
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="EMP001 or name@company.com"
            className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FFF4EC] border border-[#FBCBA8] text-[#1F1410] placeholder-[#A8917F] focus:outline-none focus:border-[#EF7D35] focus:ring-4 focus:ring-[#EF7D35]/25 transition"
            autoComplete="username"
            autoFocus
          />
        </div>

        <div>
          <label className="block text-sm font-semibold text-[#1F1410] mb-1.5">
            Password
          </label>
          <div className="relative">
            <input
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#FFF4EC] border border-[#FBCBA8] text-[#1F1410] placeholder-[#A8917F] focus:outline-none focus:border-[#EF7D35] focus:ring-4 focus:ring-[#EF7D35]/25 transition pr-10"
              autoComplete="current-password"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-[#A8917F] hover:text-[#EF7D35] transition"
              aria-label="Toggle password visibility"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-3 px-4 text-white text-base font-bold rounded-xl shadow-[0_4px_14px_rgba(239,125,53,0.4)] transition-all duration-200 active:scale-[0.99] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-2"
          style={{
            background: 'linear-gradient(135deg, #EF7D35 0%, #DC6422 100%)',
          }}
          onMouseEnter={(e) => {
            (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, #DC6422 0%, #B84E1A 100%)';
          }}
          onMouseLeave={(e) => {
            (e.currentTarget as HTMLElement).style.background = 'linear-gradient(135deg, #EF7D35 0%, #DC6422 100%)';
          }}
        >
          {loading ? (
            <><Loader2 size={18} className="animate-spin" /> Signing in...</>
          ) : (
            'Sign In'
          )}
        </button>
      </form>
    </div>
  );
}
