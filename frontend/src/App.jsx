
import { useState, useRef } from "react";
import History from "./components/History";
import { API_URL } from "./config";

import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
} from "react-leaflet";

import "./App.css";

function App() {
  const [location, setLocation] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [isTracking, setIsTracking] = useState(false);

  // Authentication states
  const [token, setToken] = useState("");
  const [password, setPassword] = useState("");
  const [loginError, setLoginError] = useState("");

  // Stores browser tracking ID
  const watchId = useRef(null);

  // Login
  const handleLogin = async (e) => {
    e.preventDefault();
    setLoginError("");

    try {
      const response = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ password }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Login failed.");
      }

      setToken(data.token);
      setPassword("");
      setLoginError("");
      setMessage("Login successful!");
    } catch (err) {
      setLoginError(err.message);
    }
  };

  // Logout
  const handleLogout = () => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }

    setToken("");
    setPassword("");
    setLocation(null);
    setIsTracking(false);
    setError("");
    setMessage("You have logged out.");
  };

  // Save location to backend
  const saveLocation = async (coordinates) => {
    try {
      const response = await fetch(`${API_URL}/location`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(coordinates),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Failed to save location.");
      }

      setMessage("Location saved successfully!");
    } catch (err) {
      setError("Backend error: " + err.message);
    }
  };

  // Get location once
  const getLocation = () => {
    setError("");
    setMessage("");

    if (!navigator.geolocation) {
      setError("Geolocation is not supported.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };

        setLocation(coordinates);
        saveLocation(coordinates);
      },
      (err) => setError(err.message),
      {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0,
      }
    );
  };

  // Start live tracking
  const startTracking = () => {
    setError("");
    setMessage("");

    if (!navigator.geolocation) {
      setError("Geolocation is not supported.");
      return;
    }

    if (watchId.current !== null) {
      return;
    }

    const id = navigator.geolocation.watchPosition(
      (position) => {
        const coordinates = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };

        setLocation(coordinates);
        saveLocation(coordinates);
      },
      (err) => {
        setError("Tracking error: " + err.message);
      },
      {
        enableHighAccuracy: true,
        timeout: 30000,
        maximumAge: 0,
      }
    );

    watchId.current = id;
    setIsTracking(true);
    setMessage("Live tracking started!");
  };

  // Stop live tracking
  const stopTracking = () => {
    if (watchId.current !== null) {
      navigator.geolocation.clearWatch(watchId.current);
      watchId.current = null;
    }

    setIsTracking(false);
    setMessage("Live tracking stopped.");
  };

  // Login screen
  if (!token) {
    return (
      <div className="app">
        <h1>PhoneTrack</h1>
        <p>Personal Phone Location Tracker</p>

        <form onSubmit={handleLogin}>
          <h2>Owner Login</h2>

          <input
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <button type="submit">
            Login
          </button>

          {loginError && (
            <p className="error">{loginError}</p>
          )}
        </form>
      </div>
    );
  }

  // Main tracker
  return (
    <div className="app">
      <h1>PhoneTrack</h1>
      <p>Personal Phone Location Tracker</p>

      <button onClick={handleLogout}>
        Logout
      </button>

      <button onClick={getLocation}>
        Get My Location
      </button>

      <div className="tracking-controls">
        <button
          onClick={startTracking}
          disabled={isTracking}
        >
          Start Tracking
        </button>

        <button
          onClick={stopTracking}
          disabled={!isTracking}
        >
          Stop Tracking
        </button>
      </div>

      <p>
        Tracking status:{" "}
        {isTracking ? "Active" : "Stopped"}
      </p>

      {error && <p className="error">{error}</p>}

      {message && <p className="success">{message}</p>}

      {location && (
        <>
          <div className="location">
            <h2>Your Current Location</h2>

            <p>Latitude: {location.latitude}</p>
            <p>Longitude: {location.longitude}</p>

            <p>
              GPS Accuracy:{" "}
              {Math.round(location.accuracy)} meters
            </p>

            {location.accuracy > 100 && (
              <p style={{ color: "orange" }}>
                Location accuracy is low. Try moving outdoors.
              </p>
            )}
          </div>

          <div className="map">
            <MapContainer
              center={[location.latitude, location.longitude]}
              zoom={16}
              style={{ height: "400px", width: "100%" }}
            >
              <TileLayer
                attribution="&copy; OpenStreetMap"
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <Marker
                position={[
                  location.latitude,
                  location.longitude,
                ]}
              >
                <Popup>Your current location</Popup>
              </Marker>
            </MapContainer>
          </div>
        </>
      )}

      <hr />

      <History token={token} />
    </div>
  );
}

export default App;
