# Ultron

A static personal AI assistant dashboard prototype inspired by the supplied Luci AI reference: black glass panels, neon red accents, system meters, an animated orbital assistant core, quick actions, and transport controls.

## Run locally

No build step is required. Open `index.html` directly, or serve the folder with:

```bash
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

`standalone.html` is a self-contained build with the current CSS and JavaScript embedded. It is useful for simple static hosting and preview services that cache separate assets.

## Included interactions

- Quick-action toast feedback
- Mute, stop, pause/resume, settings, and theme controls
- Live local time display
- Responsive layout for desktop and mobile screens
- English, Hindi, and Hinglish command modes
- Text commands plus browser voice input and spoken responses when supported
- Persistent local notes and tasks using browser storage
- Calculator, countdown timers, web search, task listing, and note clearing
- 3D card tilt, depth lighting, floating assistant orb, and reduced-motion support
- Optional always-listening wake mode for “Hey Ultron” and “Hey Altron”
- Browser alarms with notifications and spoken alerts
- Current temperature lookup through browser location and Open-Meteo

Try commands such as:

- `add task buy milk`
- `note meeting at 5 PM`
- `calculate 25 * 4`
- `timer 5 minutes`
- `set an alarm for 4 PM`
- `what is the temperature`
- `hey ultron, set a timer for 10 minutes`
- `मदद` or `help`
- `task add karo doodh lana`
- `नोट कल डॉक्टर से बात करनी है`

The app is intentionally client-side so it works from the public preview without API keys. Notes and tasks stay in the browser where the dashboard is opened. Wake mode needs microphone permission and the tab must stay open for browser alarms to fire. Temperature lookup needs location permission and an internet connection. Real assistant actions, authentication, provider APIs, and operating-system controls are not connected yet.
