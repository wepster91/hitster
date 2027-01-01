# Hitster voor Android

Kleine app die de speelpagina (`/speel`) van de Hitster-server schermvullend toont. Het spel zelf draait op de server.

- Standaardadres: `https://deskequip.nl:3443/speel` (zie `DEFAULT_URL` in `app/build.gradle`).
- Ander adres instellen: houd het app-icoon ingedrukt en kies *Adres wijzigen*, of druk in het spel op terug.
- Kantelen bij *Wie ben ik?* en de microfoon werken alleen via https. Op een thuisadres, zoals `192.168.2.5:3443`, vraagt de app één keer of je het eigen certificaat van de server vertrouwt.
- GitHub bouwt de APK bij elke wijziging in deze map: tabblad *Actions*, *Android-app*, laatste run, *hitster-apk*.
