# Pakistan Transit Pulse — R14 Smart Green

Current static website files for the Pakistan Transit Pulse journey planner and interactive map, hosted at `ptp.shehersaaz.com.pk`.

- `index.html`: R14 green mobility landing page
- `map.html`: interactive map and journey planner
- `assets/`: styles, scripts and images
- `*.json`: transit networks and city route data

The 89 existing JSON datasets were byte-identical to the R14 source archive at the time of this sync.
The 13 changed or missing frontend files are downloaded from the live PTP origin and SHA-256 checked against the R14 source archive before any commit.

No deployment to the live Windows IIS site is performed by this repository sync.

