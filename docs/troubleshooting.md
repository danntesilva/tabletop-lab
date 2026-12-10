# Participants cannot join the exercise

[Español](solucion-de-problemas.md)

**Check the address first.** On the facilitator's computer, open the room and look beside the join code. Compare that address with a `Network:` line printed by `npm start`. Ask a participant to open the network address, including its port, in their browser. On a participant's phone, `localhost` points to the phone. If the server only listens on `127.0.0.1`, restart it using the default `HOST=0.0.0.0`.

**If it works on the facilitator's computer only**, put both devices on the same trusted LAN. On Windows, allow Node.js through Windows Defender Firewall for the private network profile. On macOS, open System Settings → Network → Firewall → Options and allow incoming connections for the Node executable running the exercise. Keep the firewall enabled.

**If devices still cannot reach each other**, guest Wi-Fi and some corporate networks isolate clients even on the same Wi-Fi name. A VPN can also change which address the room displays or which network a participant can reach. Use an approved network that permits device-to-device traffic, or connect both devices to a phone hotspot that allows it.

**For remote participants**, host the app on a small VM behind an HTTPS reverse proxy. Set `ADMIN_KEY` and set `PUBLIC_URL` to the external HTTPS address before starting Node. This changes the advertised address; it does not create a tunnel. Restrict direct access to the backend, have the proxy set the client IP header, and set `TRUST_PROXY=1`. If the room opens but updates arrive in batches, turn off response buffering for the session event stream (`proxy_buffering off` in the matching nginx location).

**If the facilitator's computer sleeps**, participants stop receiving updates and see “Reconnecting…”. Wake the computer, restore the network and leave the participant tab open so it can reconnect. If the address changed, check the room and terminal again and share the new join address and code.
