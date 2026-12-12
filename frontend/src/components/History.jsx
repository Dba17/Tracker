
import { useEffect, useState } from "react";
import { API_URL } from "../config";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
} from "react-leaflet";

function History({ token }) {
  const [locations, setLocations] = useState([]);
  const [date, setDate] = useState(
    new Date().toLocaleDateString("en-CA")
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!token) return;

    const fetchHistory = async () => {
      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `${API_URL}/locations?date=${date}`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message);
        }

        setLocations(data.locations);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, [date, token]);

  // Arrange locations from oldest to newest
  const routeLocations = [...locations].reverse();

  // Convert database records into map coordinates
  const positions = routeLocations.map((item) => [
    Number(item.latitude),
    Number(item.longitude),
  ]);

  // Center map on the first recorded location
  const mapCenter =
    positions.length > 0 ? positions[0] : [9.03, 38.74];

  return (
    <div className="history">
      <h2>Daily Location History</h2>

      <label>Select Date: </label>

      <input
        type="date"
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />

      {loading && <p>Loading history...</p>}

      {error && <p className="error">{error}</p>}

      {!loading && !error && (
        <>
          <h3>
            {locations.length} location records found
          </h3>

          {locations.length === 0 ? (
            <p>No locations recorded on this date.</p>
          ) : (
            <>
              <div className="history-map">
                <MapContainer
                  key={date}
                  center={mapCenter}
                  zoom={15}
                  style={{
                    height: "450px",
                    width: "100%",
                  }}
                >
                  <TileLayer
                    attribution='&copy; OpenStreetMap'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />

                  {routeLocations.map((item, index) => (
                    <Marker
                      key={item.id}
                      position={[
                        Number(item.latitude),
                        Number(item.longitude),
                      ]}
                    >
                      <Popup>
                        <strong>Location #{index + 1}</strong>
                        <br />
                        Time:{" "}
                        {new Date(
                          item.recorded_at
                        ).toLocaleTimeString()}
                        <br />
                        Accuracy: {item.accuracy} meters
                      </Popup>
                    </Marker>
                  ))}

                  {positions.length > 1 && (
                    <Polyline
                      positions={positions}
                      color="blue"
                      weight={4}
                    />
                  )}
                </MapContainer>
              </div>

              <h3>Recorded Locations</h3>

              {routeLocations.map((item, index) => (
                <div className="history-item" key={item.id}>
                  <h4>Location #{index + 1}</h4>

                  <p>Latitude: {item.latitude}</p>

                  <p>Longitude: {item.longitude}</p>

                  <p>Accuracy: {item.accuracy} meters</p>

                  <p>
                    Time:{" "}
                    {new Date(
                      item.recorded_at
                    ).toLocaleString()}
                  </p>
                </div>
              ))}
            </>
          )}
        </>
      )}
    </div>
  );
}

export default History;
