# Swahili ↔ French Match (balena)

A small multiplayer vocab matching game (React + Socket.IO). Built to run on Raspberry Pi via balena.

## Deploy to balena

1. Create a new app in [balenaCloud](https://dashboard.balena-cloud.com/).
2. Add a device (your Pi), flash the OS image to an SD card, boot the device.
3. On your dev machine:
   ```bash
   balena login
   balena push <yourAppName>
