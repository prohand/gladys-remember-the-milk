# Remember The Milk

Bringt Ihre [Remember The Milk](https://www.rememberthemilk.com)-Aufgaben in Gladys: Aufgabenzähler auf einem Gerät, Szenen, die reagieren, wenn eine Aufgabe angelegt, erledigt oder fällig wird, Szenenaktionen zum Anlegen und Erledigen von Aufgaben und ein Dashboard-Widget. Wie bei der Home-Assistant-Integration kann eine Szene der angelegten Aufgabe eine Kennung geben und sie später mit derselben Kennung erledigen.

Die Integration nutzt die Cloud-API von Remember The Milk (Internetzugang nötig, funktioniert in allen Ländern). Sie wird nicht von Remember The Milk unterstützt.

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store der externen Integrationen.
2. Suchen Sie **Remember The Milk** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: Die Integration erscheint in der Liste.

## Konfiguration

1. Beantragen Sie auf der [API-Seite von Remember The Milk](https://www.rememberthemilk.com/services/api/keys.rtm) einen kostenlosen API-Schlüssel (nicht kommerzielle Nutzung). Sie erhalten einen **API-Schlüssel** und ein **Shared Secret**.
2. Tragen Sie beide im Tab **Konfiguration** der Integration ein und speichern Sie.
3. Klicken Sie in der Zeile **Remember The Milk-Konto** auf **Verbinden**: Die Autorisierungsseite von Remember The Milk öffnet sich. Erlauben Sie den Zugriff (die Integration verlangt die Berechtigung _write_: Sie legt Aufgaben an, benennt sie um und erledigt sie, löscht aber nie etwas).
4. Kehren Sie zu Gladys zurück: In wenigen Sekunden ist das Konto verknüpft und der Status wechselt auf verbunden. Nach mehr als 10 Minuten klicken Sie erneut auf **Verbinden**.
5. **Aktualisierungsintervall**: wie oft die Aufgaben gelesen werden (standardmäßig 5 Minuten, mindestens 1 Minute).

Die Schaltfläche **Verbindung testen** liest die Aufgaben sofort und zeigt den Kontonamen und die Zähler an.

Um das Konto zu trennen, widerrufen Sie den Zugriff in den Einstellungen von Remember The Milk (**Apps**); für ein anderes Konto klicken Sie erneut auf **Verbinden**.

## Verwendung

Fügen Sie im Tab **Erkennung** das Gerät **Remember The Milk (Ihr Name)** hinzu. Es hat vier Funktionen (englisch benannt, umbenennbar):

- **Incomplete tasks** (offen), **Tasks due today** (heute fällig), **Overdue tasks** (überfällig): Zähler, nutzbar in Szenenbedingungen;
- **Next task**: der Name der nächsten Aufgabe (frühestes Fälligkeitsdatum, dann höchste Priorität).

„Heute“ ist der Tag in der Zeitzone Ihres Remember The Milk-Kontos. Eine Aufgabe ohne Uhrzeit ist ab Beginn ihres Tages fällig und ab dem nächsten Tag überfällig.

## Szenen und Dashboards

**Auslöser** (Kategorie Integrationen im Szeneneditor), jeweils filterbar nach Konto, Liste (genauer Name) und Priorität:

- **Aufgabe hinzugefügt**: Eine Aufgabe wurde in der App, auf der Website, per E-Mail… angelegt;
- **Aufgabe erledigt**: Eine Aufgabe wurde außerhalb von Gladys erledigt;
- **Aufgabe fällig**: Eine Aufgabe hat ihr Fälligkeitsdatum oder ihre Uhrzeit erreicht (einmal pro Fälligkeit; Verschieben aktiviert sie erneut).

Sie stellen der Szene `name`, `list`, `priority` (`high`, `medium`, `low`, `none`), `due` und `task_id` bereit. Änderungen durch Gladys selbst lösen sie nie aus.

**Aktionen**:

- **Aufgabe hinzufügen**: Der Name versteht die Smart-Add-Syntax (`Waschmaschine leeren today !1 #Haus`). Optionale **Kennung**: Ist eine mit derselben Kennung angelegte Aufgabe noch offen, wird sie stattdessen umbenannt. Ausgaben: `task_id`, `task_name`, `created`.
- **Aufgabe erledigen**: nach Kennung (die beim Anlegen vergebene oder eine `task_id`-Variable), sonst nach Name. Ausgaben: `completed` (falsch, wenn nichts passt), `task_id`, `task_name`.
- **Aufgaben aktualisieren**: liest die Aufgaben sofort. Ausgaben: `incomplete`, `due_today`, `overdue`, `next_task`.

Beispiel (wie bei Home Assistant): Wenn die Waschmaschine fertig ist, „Waschmaschine leeren“ mit der Kennung `waschmaschine` anlegen; wenn die Tür geöffnet wird, `waschmaschine` erledigen.

**Widget** „Remember The Milk“: die drei Zähler, die nächsten 8 Aufgaben (Datum, Liste und Priorität), eine Schaltfläche **Aufgabe hinzufügen**, die ein Formular öffnet (Name und Liste), und eine Schaltfläche **Aktualisieren**. Die Einstellung **Liste** zeigt nur eine Liste an.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/prohand/gladys-remember-the-milk/issues).
