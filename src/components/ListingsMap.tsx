import React, { useEffect, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
// @ts-ignore
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
// @ts-ignore
import markerIcon from 'leaflet/dist/images/marker-icon.png';
// @ts-ignore
import markerShadow from 'leaflet/dist/images/marker-shadow.png';
import { Listing } from '../types';
import { getListingUrl, formatAddressWithoutProvinceAndPostalCode } from '../utils/url';
import { hasRealCoordinates } from '../utils/distance';

delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({ iconUrl: markerIcon, iconRetinaUrl: markerIcon2x, shadowUrl: markerShadow });

const userIcon = L.divIcon({
  className: '',
  html: '<span style="display:block;width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 2px rgba(37,99,235,.35)"></span>',
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const FitBounds: React.FC<{ points: [number, number][] }> = ({ points }) => {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView(points[0], 14);
      return;
    }
    map.fitBounds(L.latLngBounds(points), { padding: [32, 32], maxZoom: 15 });
  }, [map, points]);
  return null;
};

interface ListingsMapProps {
  listings: Listing[];
  userLocation?: { lat: number; lng: number } | null;
}

const ListingsMap: React.FC<ListingsMapProps> = ({ listings, userLocation }) => {
  const mapped = useMemo(() => listings.filter(hasRealCoordinates), [listings]);
  const points = useMemo<[number, number][]>(() => {
    const p = mapped.map((l) => [Number(l.lat), Number(l.lng)] as [number, number]);
    if (userLocation) p.push([userLocation.lat, userLocation.lng]);
    return p;
  }, [mapped, userLocation]);

  return (
    <div className="space-y-2">
      <div className="h-[60vh] min-h-[360px] w-full rounded-3xl overflow-hidden border border-gray-100 shadow-sm relative z-0">
        <MapContainer center={[45.4215, -75.6972]} zoom={11} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitBounds points={points} />
          {userLocation && <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon} />}
          {mapped.map((l) => (
            <Marker key={l.id} position={[Number(l.lat), Number(l.lng)]}>
              <Popup>
                <a href={getListingUrl(l)} style={{ fontWeight: 700, color: '#111827' }}>{l.name}</a>
                <br />
                <span style={{ fontSize: 12, color: '#4b5563' }}>{formatAddressWithoutProvinceAndPostalCode(l.address)}</span>
              </Popup>
            </Marker>
          ))}
        </MapContainer>
      </div>
      {mapped.length < listings.length && (
        <p className="text-xs text-gray-500">
          {listings.length - mapped.length} of {listings.length} places have no exact map location yet and are only in the list.
        </p>
      )}
    </div>
  );
};

export default ListingsMap;
