# Remember The Milk

Amène vos tâches [Remember The Milk](https://www.rememberthemilk.com) dans Gladys : des compteurs de tâches sur un appareil, des scènes qui réagissent quand une tâche est ajoutée, terminée ou arrive à échéance, des actions de scène qui ajoutent et terminent des tâches, et un widget de tableau de bord. Comme dans l'intégration Home Assistant, une scène peut nommer la tâche qu'elle crée et la terminer plus tard avec le même identifiant.

L'intégration utilise l'API cloud de Remember The Milk (accès Internet nécessaire, fonctionne dans tous les pays). Elle n'est pas soutenue par Remember The Milk.

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis le store des intégrations externes.
2. Cherchez **Remember The Milk** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Demandez une clé d'API gratuite sur la [page API de Remember The Milk](https://www.rememberthemilk.com/services/api/keys.rtm) (usage non commercial). Vous recevez une **clé d'API** et un **secret partagé**.
2. Dans l'onglet **Configuration** de l'intégration, saisissez-les et enregistrez.
3. Cliquez sur **Connecter** sur la ligne **Compte Remember The Milk** : la page d'autorisation de Remember The Milk s'ouvre. Autorisez l'accès (l'intégration demande le droit d'_écriture_ : elle ajoute, renomme et termine des tâches, elle ne supprime jamais rien).
4. Revenez dans Gladys : en quelques secondes le compte est lié et l'état passe à connecté. Au-delà de 10 minutes, cliquez de nouveau sur **Connecter**.
5. **Intervalle de rafraîchissement** : fréquence de lecture des tâches (5 minutes par défaut, 1 minute minimum).

Le bouton **Tester la connexion** relit les tâches tout de suite et affiche le nom du compte et les compteurs.

Pour délier le compte, révoquez l'accès dans les réglages de Remember The Milk (**Applications**) ; pour lier un autre compte, cliquez de nouveau sur **Connecter**.

## Utilisation

Dans l'onglet **Découverte**, ajoutez l'appareil **Remember The Milk (votre nom)**. Il a quatre fonctionnalités (nommées en anglais, renommables) :

- **Incomplete tasks** (à faire), **Tasks due today** (du jour), **Overdue tasks** (en retard) : des compteurs, utilisables dans les conditions de scène ;
- **Next task** : le nom de la prochaine tâche (échéance la plus proche, puis priorité la plus haute).

« Aujourd'hui » est le jour du fuseau horaire réglé dans votre compte Remember The Milk. Une tâche sans heure est à échéance dès le début de son jour et en retard à partir du lendemain.

## Scènes et tableaux de bord

**Déclencheurs** (catégorie Intégrations de l'éditeur de scène), chacun filtrable par compte, liste (nom exact) et priorité :

- **Tâche ajoutée** : une tâche a été ajoutée depuis l'appli, le site, un e-mail… ;
- **Tâche terminée** : une tâche a été terminée hors de Gladys ;
- **Tâche à échéance** : une tâche a atteint sa date ou son heure d'échéance (une fois par échéance ; la reporter la réarme).

Ils exposent à la scène `name`, `list`, `priority` (`high`, `medium`, `low`, `none`), `due` et `task_id`. Les changements faits par Gladys elle-même ne les déclenchent jamais.

**Actions** :

- **Ajouter une tâche** : le nom accepte la syntaxe Smart Add (`Vider le lave-linge today !1 #Maison`). **Identifiant** facultatif : si une tâche créée avec le même identifiant est encore ouverte, elle est renommée à la place. Sorties : `task_id`, `task_name`, `created`.
- **Terminer une tâche** : par identifiant (celui donné à l'ajout, ou une variable `task_id`), ou à défaut par nom. Sorties : `completed` (faux si rien ne correspond), `task_id`, `task_name`.
- **Rafraîchir les tâches** : relit les tâches maintenant. Sorties : `incomplete`, `due_today`, `overdue`, `next_task`.

Exemple (comme dans Home Assistant) : quand le lave-linge s'arrête, ajouter « Vider le lave-linge » avec l'identifiant `lave_linge` ; quand la porte s'ouvre, terminer `lave_linge`.

**Widget** « Remember The Milk » : les trois compteurs, les 8 prochaines tâches (date, liste et priorité), un bouton **Ajouter une tâche** qui ouvre un formulaire (nom et liste) et un bouton **Rafraîchir**. Son réglage **Liste** n'affiche qu'une liste.

## Aide

Une question, un problème ? Posez-la sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/prohand/gladys-remember-the-milk/issues).
