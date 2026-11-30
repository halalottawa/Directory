import { getApiUrl } from './platform';

/**
 * Utility to fetch precise user location during registration or profile setup.
 * Uses navigator.geolocation if available, falls back to IP geolocation, and finally "Ottawa, ON".
 */
export async function getPreciseLocation(): Promise<string> {
  // Try navigator geolocation
  if (typeof navigator !== 'undefined' && navigator.geolocation) {
    try {
      const position = await new Promise<GeolocationPosition>((resolve, reject) => {
        navigator.geolocation.getCurrentPosition(resolve, reject, {
          enableHighAccuracy: true,
          timeout: 5000,
          maximumAge: 60000,
        });
      });

      const { latitude, longitude } = position.coords;
      const res = await fetch(
        getApiUrl(`/api/geocode?reverse=true&lat=${latitude}&lon=${longitude}`)
      );
      if (res.ok) {
        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const data = await res.json();
          if (data && data.address) {
            const addr = data.address;
          const city = addr.city || addr.town || addr.village || addr.municipality || addr.city_district || 'Ottawa';
          const stateProv = addr.state || addr.province || 'ON';
          const stateCode = stateProv === 'Ontario' ? 'ON' : stateProv === 'Quebec' ? 'QC' : stateProv;
          
          // Prioritize granular suburban / neighborhood names
          let suburb = addr.suburb || 
                       addr.neighbourhood || 
                       addr.neighbourhood_level3 ||
                       addr.neighbourhood_level2 ||
                       addr.city_district || 
                       addr.quarter || 
                       addr.residential || 
                       addr.village ||
                       '';
          
          if (!suburb && data.display_name) {
            // Highly robust component-based parsing fallback
            const parts = data.display_name.split(',').map((p: string) => p.trim());
            const cityIndex = parts.findIndex((p: string) => {
              const pl = p.toLowerCase();
              return pl === 'ottawa' || pl === 'gatineau' || pl === 'ottawa (city)' || pl === 'city of ottawa';
            });
            if (cityIndex > 0) {
              for (let i = cityIndex - 1; i >= 0; i--) {
                const candidate = parts[i];
                // Exclude street numbers, postal codes, and entries with digits to target the exact suburb name
                if (candidate && 
                    !/^\d+$/.test(candidate) && 
                    !/^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i.test(candidate) &&
                    !/\d/.test(candidate)
                ) {
                  suburb = candidate;
                  break;
                }
              }
            }
          }
          
          if (suburb) {
            return suburb;
          }
          return `${city}, ${stateCode}`;
        }
      }
    }
    } catch (err) {
      console.warn('Browser Geolocation or reverse geocoding failed, trying IP fallback:', err);
    }
  }

  // Fallback 1: IP Geolocation (ipapi.co for fast response)
  try {
    const ipRes = await fetch('https://ipapi.co/json/');
    if (ipRes.ok) {
      const ipData = await ipRes.json();
      if (ipData && ipData.city) {
        const city = ipData.city;
        const region = ipData.region_code || ipData.region || 'ON';
        return `${city}, ${region}`;
      }
    }
  } catch (ipErr) {
    console.warn('IP Geolocation failed:', ipErr);
  }

  // Final fallback
  return 'Ottawa, ON';
}

/**
 * Utility to geocode an address in Ottawa and extract its suburb / neighborhood.
 */
export async function getSuburbFromAddress(address: string): Promise<string> {
  if (!address || address.trim().length === 0) return '';
  try {
    const queryStr = address.toLowerCase().includes('ottawa') ? address : `${address}, Ottawa, ON`;
    const res = await fetch(
      getApiUrl(`/api/geocode?q=${encodeURIComponent(queryStr)}`)
    );
    if (res.ok) {
      const contentType = res.headers.get("content-type") || "";
      if (contentType.includes("application/json")) {
        const data = await res.json();
        if (data && data.length > 0) {
          const item = data[0];
        const addr = item.address;
        if (addr) {
          let suburb = addr.suburb || 
                       addr.neighbourhood || 
                       addr.neighbourhood_level3 ||
                       addr.neighbourhood_level2 ||
                       addr.city_district || 
                       addr.quarter || 
                       addr.residential || 
                       addr.village ||
                       '';
          
          if (!suburb && item.display_name) {
            const parts = item.display_name.split(',').map((p: string) => p.trim());
            const cityIndex = parts.findIndex((p: string) => {
              const pl = p.toLowerCase();
              return pl === 'ottawa' || pl === 'gatineau' || pl === 'ottawa (city)' || pl === 'city of ottawa';
            });
            if (cityIndex > 0) {
              for (let i = cityIndex - 1; i >= 0; i--) {
                const candidate = parts[i];
                if (candidate && 
                    !/^\d+$/.test(candidate) && 
                    !/^[A-Z]\d[A-Z]\s?\d[A-Z]\d$/i.test(candidate) &&
                    !/\d/.test(candidate)
                ) {
                  suburb = candidate;
                  break;
                }
              }
            }
          }
          if (suburb) {
            return suburb;
          }
        }
      }
    }
  }
  } catch (err) {
    console.warn('Geocoding search failed:', err);
  }
  return '';
}

/** Restaurant area pages (/restaurants/{slug}). */
export const RESTAURANT_AREAS = [
  { slug: 'orleans', label: 'Orleans' },
  { slug: 'kanata', label: 'Kanata' },
  { slug: 'barrhaven', label: 'Barrhaven' },
  { slug: 'downtown', label: 'Downtown' },
  { slug: 'nepean', label: 'Nepean' },
  { slug: 'gloucester', label: 'Gloucester' },
  { slug: 'vanier', label: 'Vanier' },
  { slug: 'alta-vista', label: 'Alta Vista' },
  { slug: 'south-keys', label: 'South Keys' },
] as const;

export type RestaurantAreaSlug = (typeof RESTAURANT_AREAS)[number]['slug'];
export const RESTAURANT_AREA_SLUGS: RestaurantAreaSlug[] = RESTAURANT_AREAS.map((a) => a.slug);

const streetNumber = (addr: string, street: RegExp): number | null => {
  const m = addr.match(new RegExp(`(\\d+)[a-z]?\\s+${street.source}`));
  return m ? parseInt(m[1], 10) : null;
};

/** Areas added after the original four, matched by postal code (FSA) and street. */
function getExtraAreaFromFsa(fsa: string, addr: string): RestaurantAreaSlug | null {
  if (fsa === 'K1L') return 'vanier';
  if (fsa === 'K1K') {
    const montreal = streetNumber(addr, /montr[eé]al\s+r/);
    const stLaurent = streetNumber(addr, /st\.?\s+laurent/);
    if ((montreal !== null && montreal < 700) || (stLaurent !== null && stLaurent < 500) || /mcarthur|beechwood|vanier p|marier/.test(addr)) return 'vanier';
    return null;
  }
  if (fsa === 'K1B' || fsa === 'K1J') return 'gloucester';
  if (fsa === 'K1H') return 'alta-vista';
  if (fsa === 'K1G') {
    const stLaurent = streetNumber(addr, /st\.?\s+laurent/);
    if ((stLaurent !== null && stLaurent >= 2000) || /lorry greenberg|hunt club/.test(addr)) return 'south-keys';
    return 'alta-vista';
  }
  if (fsa === 'K1V' || fsa === 'K1T') return 'south-keys';
  if (fsa === 'K2G') {
    // K2G also covers the north edge of Barrhaven; leave those to the Barrhaven street checks.
    const southBlock = streetNumber(addr, /(greenbank|woodroffe)/);
    if (/strandherd|marketplace ave|berrigan|cresthaven|chapman mills|jockvale/.test(addr) || (southBlock !== null && southBlock >= 2800)) return null;
    return 'nepean';
  }
  if (['K2H', 'K2E', 'K2C', 'K2B'].includes(fsa)) return 'nepean';
  return null;
}

/**
 * Maps a listing's address and suburb to one of the restaurant area pages
 * (see RESTAURANT_AREAS). Returns null if the address is in none of them.
 */
export function getNeighborhoodFromAddress(address: string = '', suburb: string = ''): RestaurantAreaSlug | null {
  const normalizedAddr = address.toLowerCase();
  const normalizedSub = suburb.toLowerCase();

  // Combine them for aggregate analysis
  const combined = `${normalizedSub} ${normalizedAddr}`;

  // 1. Direct Postal Code / Forward Sortation Area (FSA) matching - highly reliable in Ottawa
  const fsaMatch = combined.match(/\b([kK][0-2][a-zA-Z])\s?\d/);
  if (fsaMatch) {
    const fsa = fsaMatch[1].toUpperCase();
    if (['K1C', 'K1E', 'K1W', 'K4A'].includes(fsa)) return 'orleans';
    if (['K2K', 'K2L', 'K2M', 'K2T', 'K2S', 'K2V'].includes(fsa)) return 'kanata';
    if (['K2J', 'K2R'].includes(fsa)) return 'barrhaven';
    if (['K1N', 'K1P', 'K1R', 'K1S', 'K1Y', 'K1A', 'K2P', 'K1Z'].includes(fsa)) return 'downtown';
    if (['K2G'].includes(fsa)) {
      // K2G covers both Nepean and Chapman Mills / Barrhaven North
      if (combined.includes('barrhaven') || combined.includes('chapman') || combined.includes('strandherd') || combined.includes('longfields')) {
        return 'barrhaven';
      }
    }
    const extraArea = getExtraAreaFromFsa(fsa, normalizedAddr);
    if (extraArea) return extraArea;
  }

  // 2. Suburb or Neighborhood Name Keyword Matching
  // ORLEANS
  const orleansKeywords = [
    'orleans', 'orléans', 'convent glen', 'chateauneuf', 'queenswood', 'fallingbrook', 
    'chatelaine village', 'cardinal creek', 'avalon', 'notting gate', 'chapel hill',
    'cumberland', 'blackburn hamlet', 'bilberry creek'
  ];
  if (orleansKeywords.some(keyword => combined.includes(keyword))) {
    return 'orleans';
  }

  // KANATA / STITTSVILLE
  const kanataKeywords = [
    'kanata', 'stittsville', 'glen cairn', 'hazeldean', 'beaverbrook', 'katimavik', 
    'morgan\'s grant', 'morgans grant', 'bridlewood', 'emerald meadows', 'carp'
  ];
  if (kanataKeywords.some(keyword => combined.includes(keyword))) {
    return 'kanata';
  }

  // BARRHAVEN
  const barrhavenKeywords = [
    'barrhaven', 'stonebridge', 'half moon bay', 'chapman mills', 'longfields', 
    'davidson heights', 'jockvale', 'cedarhill', 'orchard estates', 'manotick'
  ];
  if (barrhavenKeywords.some(keyword => combined.includes(keyword))) {
    return 'barrhaven';
  }

  // DOWNTOWN / CENTRAL
  const downtownKeywords = [
    'downtown', 'centretown', 'byward market', 'byward', 'lowertown', 'sandy hill', 
    'the glebe', 'glebe', 'golden triangle', 'lebreton flats', 'hintonburg', 
    'chinatown', 'little italy', 'westboro', 'old ottawa south', 'old ottawa east',
    'centretown west', 'wellington west', 'parliament hill'
  ];
  if (downtownKeywords.some(keyword => combined.includes(keyword))) {
    return 'downtown';
  }

  // 3. Street-based checks for borderline cases or unlabelled items
  
  // ORLEANS Streets
  const orleansStreets = [
    'st. joseph blvd', 'st joseph blvd', 'st-joseph', 'tenth line', '10th line', 'trim rd', 'trim road',
    'jeanne d\'arc', 'jeanne darc', 'prestone', 'dufount', 'prestwick', 'charette', 'portobello',
    'watters', 'valin', 'charlemagne', 'belcourt', 'cumberland'
  ];
  if (orleansStreets.some(street => normalizedAddr.includes(street))) {
    return 'orleans';
  }

  // Specific check for Innes Road (Orleans side, east of Blair/Trainyards)
  if (normalizedAddr.includes('innes') && !normalizedAddr.includes('kanata') && !normalizedAddr.includes('barrhaven')) {
    return 'orleans';
  }

  // KANATA Streets
  const kanataStreets = [
    'terry fox', 'earl grey', 'campeau', 'march rd', 'march road', 'hazeldean', 
    'eagleson', 'kanata ave', 'castlefrank', 'katimavik road', 'palladium', 'iber rd'
  ];
  if (kanataStreets.some(street => normalizedAddr.includes(street))) {
    return 'kanata';
  }

  // BARRHAVEN Streets
  const barrhavenStreets = [
    'strandherd', 'marketplace ave', 'berrigan', 'cresthaven', 'chapman mills', 'jockvale'
  ];
  if (barrhavenStreets.some(street => normalizedAddr.includes(street))) {
    return 'barrhaven';
  }
  // Greenbank / Woodroffe in South Ottawa (above 2800 block is Barrhaven)
  const blockCheck = normalizedAddr.match(/(\d+)\s+(greenbank|woodroffe)/);
  if (blockCheck) {
    const num = parseInt(blockCheck[1], 10);
    if (num >= 2800) return 'barrhaven';
  }

  // DOWNTOWN / CENTRAL Streets
  const downtownStreets = [
    'rideau st', 'elgin st', 'laurier ave', 'sparks st', 'dalhousie st', 
    'albert st', 'slater st', 'o\'connor', 'metcalfe', 'kent st', 'lyon st', 
    'gloucester st', 'cooper st', 'lisgar st', 'gladstone', 'somerset st',
    'wellington st', 'preston st', 'clarence st', 'george st', 'york st',
    'queen st', 'bank st'
  ];
  if (downtownStreets.some(street => normalizedAddr.includes(street))) {
    // Bank street check (under 1300 is downtown/glebe, above is Ottawa South/Heron Gate)
    if (normalizedAddr.includes('bank st')) {
      const bankCheck = normalizedAddr.match(/(\d+)\s+bank\s+st/);
      if (bankCheck) {
        const num = parseInt(bankCheck[1], 10);
        if (num < 1300) return 'downtown';
        return null;
      }
    }
    return 'downtown';
  }


  // Newer areas, for listings without a postal code
  if (/\bvanier\b/.test(normalizedSub)) return 'vanier';
  if (/\bnepean\b/.test(normalizedSub)) return 'nepean';
  if (/\bgloucester\b/.test(normalizedSub) && !/southgate/.test(normalizedSub)) return 'gloucester';
  if (/\balta vista\b/.test(normalizedSub)) return 'alta-vista';
  if (/\bsouth keys\b/.test(normalizedSub)) return 'south-keys';
  return null;
}
