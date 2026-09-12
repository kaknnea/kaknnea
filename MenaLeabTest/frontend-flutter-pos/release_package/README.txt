KAKNNEA POS — Windows setup
============================

1. Copy this whole folder anywhere on the computer (Desktop, Documents,
   wherever is convenient).

2. Double-click "Start KAKNNEA POS.bat" to launch the app.
   - A black window will open and stay open — that's the local server
     running. Leave it open while you're using the POS.
   - Your web browser will open automatically to the app.
   - To close the app, just close that black window (or press Ctrl+C
     inside it).

3. If Windows shows a firewall prompt the first time you run it, click
   "Allow access" — this only opens the connection on your own computer
   (127.0.0.1), nothing is exposed to your network or the internet.

Requirements
------------
- Windows 7 or newer (uses PowerShell, which is already built into
  Windows — nothing else needs to be installed).
- An internet connection, since the app talks to the KAKNNEA server at
  https://meanleap.kaknnea.com for all data (sales, inventory, etc.).

Tip: right-click "Start KAKNNEA POS.bat" -> Send to -> Desktop (create
shortcut) to get a normal desktop icon for it.
