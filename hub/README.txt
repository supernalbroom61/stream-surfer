STREAM SURFER HOME HUB (Windows PC)

What it does: your phone opens Stream Surfer from this PC on your home Wi-Fi. Pick "On TV" on the Home screen, tap Play, and the hub tells your Fire TV stick to open the show.

FIRST TIME
1. Unzip this folder anywhere, for example your Desktop.
2. Fire TV: Settings > My Fire TV > Developer options > ADB debugging = ON (already on from Pulse).
   Find its address: Settings > My Fire TV > About > Network. Put it in hub-config.txt after FIRE_TV_IP=
3. Double-click test-tv.bat. If the TV asks "Allow USB debugging?", tick Always allow and press Allow.
   It lists which streaming apps your stick has and tries each one. Your answers save to test-results.txt.

EVERY TIME
1. Double-click StreamSurferHub.bat and leave the black window open.
   If Windows asks, allow it on Private networks.
2. A page with a QR code opens on the PC. Scan it with your iPhone camera.
   First time: in Safari tap Share > Add to Home Screen, then open Stream Surfer from that icon.
3. On Home, tap "On TV", then Play on any show.

IF IT DOESN'T CONNECT
- Phone, PC and Fire TV must be on the same Wi-Fi. Hotel or guest Wi-Fi often blocks this:
  turn on your iPhone hotspot and join the PC and the Fire TV to it, then start the hub again.
- If Windows says "Windows protected your PC", choose More info > Run anyway.
- If the hub says it can't find adb, put its full path after ADB_PATH= in hub-config.txt.
- hub-log.txt shows what the hub tried.

NOTE: your list on the hub address is separate from the list on the GitHub site, because they are different addresses.
Nothing here has been tried on your Fire TV yet.
