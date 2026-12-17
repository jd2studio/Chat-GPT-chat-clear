
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  SlidersHorizontal,
  Shield,
  Database,
  Info,
  Check
} from "lucide-react";

import { getSettings, saveSettings } from "../storage";
import { CleanupSettings } from "../types";

export default function Options() {
  const [settings, setSettings] =
    useState<CleanupSettings | null>(null);

  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    getSettings()
      .then(setSettings)
      .catch(() => setError("Unable to load settings."));
  }, []);

  const update = (patch: Partial<CleanupSettings>) => {
    if (!settings) return;

    setSettings({
      ...settings,
      ...patch
    });

    setSaved(false);
    setError("");
  };

  const handleSave = async () => {
    if (!settings || saving) return;

    setSaving(true);
    setError("");

    try {
      await saveSettings(settings);
      setSaved(true);
    } catch {
      setError("Unable to save settings. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  if (!settings) {
    return (
      <main className="settings-shell">
        <div className="loading-state">
          {error || "Loading settings..."}
        </div>
      </main>
    );
  }

  return (
    <main className="settings-shell">

      {/* Back navigation */}

      <a className="back-link" href="index.html">
        <ArrowLeft size={17} />
        Back to extension
      </a>

      {/* Page heading */}

      <header className="settings-header">
        <div className="settings-heading-icon">
          <SlidersHorizontal size={24} />
        </div>

        <div>
          <h1>Settings</h1>
          <p>
            Choose how ChatGPT Auto Cleanup should work.
          </p>
        </div>
      </header>

      {/* Cleanup policy */}

      <section className="settings-card">

        <div className="settings-card-heading">
          <div className="settings-card-icon">
            <SlidersHorizontal size={21} />
          </div>

          <h2>Cleanup policy</h2>
        </div>

        <div className="settings-form-row">
          <label htmlFor="inactivityDays">
            Inactivity threshold
          </label>

          <select
            id="inactivityDays"
            value={settings.inactivityDays}
            onChange={e =>
              update({
                inactivityDays: Number(e.target.value)
              })
            }
          >
            <option value={30}>30 days</option>
            <option value={60}>60 days</option>
            <option value={90}>90 days</option>
            <option value={180}>180 days</option>
            <option value={365}>365 days</option>
          </select>
        </div>

        <div className="settings-form-row">
          <label htmlFor="cleanupScope">
            What should be reviewed?
          </label>

          <select
            id="cleanupScope"
            value={settings.scope}
            onChange={e =>
              update({
                scope: e.target.value as CleanupSettings["scope"]
              })
            }
          >
            <option value="both">
              Conversations + uploaded files
            </option>

            <option value="chats">
              Conversations only
            </option>

            <option value="files">
              Uploaded files only
            </option>
          </select>
        </div>

        <div className="settings-divider" />

        <div className="settings-switch-row">
          <div>
            <h3>Review before deletion</h3>
            <p>Require confirmation before deleting.</p>
          </div>

          <span className="switch-status" aria-label="Review mode enabled">
            <span />
          </span>
        </div>

      </section>

      {/* Protection */}

      <section className="settings-card">

        <div className="settings-card-heading">
          <div className="settings-card-icon">
            <Shield size={23} />
          </div>

          <h2>Protection</h2>
        </div>

        <label className="protection-row">

          <div>
            <h3>Protect projects</h3>
            <p>
              Exclude project conversations where detectable.
            </p>
          </div>

          <input
            type="checkbox"
            checked={settings.protectProjects}
            onChange={e =>
              update({
                protectProjects: e.target.checked
              })
            }
          />

          <span className="custom-switch" />

        </label>

        <div className="settings-divider" />

        <label className="protection-row">

          <div>
            <h3>Protect pinned conversations</h3>
            <p>
              Exclude pinned chats where detectable.
            </p>
          </div>

          <input
            type="checkbox"
            checked={settings.protectPinned}
            onChange={e =>
              update({
                protectPinned: e.target.checked
              })
            }
          />

          <span className="custom-switch" />

        </label>

      </section>

      {/* Save settings */}

      <div className="settings-save-area">

        <div className="storage-description">
          <Database size={23} />

          <p>
            Settings are stored locally
            <br />
            in this Chrome profile.
          </p>
        </div>

        <button
          className="save-button"
          onClick={handleSave}
          disabled={saving}
        >
          {saved ? (
            <>
              <Check size={18} />
              Settings saved
            </>
          ) : (
            <>
              <Check size={18} />
              {saving ? "Saving..." : "Save settings"}
            </>
          )}
        </button>

      </div>

      {error && (
        <div className="error-panel settings-error">
          <Info size={16} />
          {error}
        </div>
      )}

      {/* Information */}

      <div className="settings-notice">
        <Info size={21} />

        <p>
          Review mode is enabled. No conversations
          or files are deleted.
        </p>
      </div>

      {saved && (
        <p className="saved-message">
          <Check size={14} />
          Your settings have been saved successfully.
        </p>
      )}

    </main>
  );
}
