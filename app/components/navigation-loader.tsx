import React from "react";
import { useNavigation } from "react-router";

export default function NavigationLoader() {
  const navigation = useNavigation();
  const isVisible = navigation.state === "loading" || navigation.state === "submitting";

  if (!isVisible) return null;

  return (
    <div className="nav-loader-overlay" role="status" aria-live="polite" aria-label="Loading">
      <div className="loader">
        <div className="loader-inner">
          <div className="loader-block" />
          <div className="loader-block" />
          <div className="loader-block" />
          <div className="loader-block" />
          <div className="loader-block" />
          <div className="loader-block" />
          <div className="loader-block" />
          <div className="loader-block" />
        </div>
      </div>
    </div>
  );
}


