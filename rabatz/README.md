# Rabatz in der Rabatte

3D-Artilleriespiel für iPad und Browser, reihum oder in Echtzeit im geteilten Bildschirm für zwei bis vier Spieler. Fünf verfeindete Kleingartenvereine aus Wildschweinen, Dachsen, Waschbären, Igeln und Maulwürfen streiten um die Goldene Gießkanne.

## Spielen

`index.html` über einen Webserver öffnen, zum Beispiel über GitHub Pages. Es gibt nichts zu bauen oder zu installieren.

Auf dem iPad in Safari „Teilen“ und „Zum Home-Bildschirm“ wählen, dann startet das Spiel im Vollbild.

## Handys als Controller

Im Startmenü „Handys verbinden“ öffnen und den QR-Code mit bis zu vier Handys scannen. Es braucht weder App noch Konto. Die Geräte verbinden sich direkt über WebRTC, der öffentliche PeerJS-Dienst hilft nur beim Finden.

## Aufbau

- `js/data.js`: Vereine, Waffen, Karten
- `js/lines.js`: Sprüche und Zwischenszenen
- `js/models.js`, `js/world.js`: 3D-Modelle, Gelände, Kulisse
- `js/game.js`: Zugablauf, Physik, Computergegner, Kamera
- `js/live.js`: Echtzeit-Modus mit geteiltem Bildschirm
- `js/scene.js`, `js/ui.js`, `js/pad.js`: Szenen, Oberfläche, Handy-Controller

## Fremde Bibliotheken

three.js, qrcode-generator und PeerJS, jeweils unter MIT-Lizenz, liegen in `vendor/`.
