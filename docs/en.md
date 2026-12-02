# Remember The Milk

Brings your [Remember The Milk](https://www.rememberthemilk.com) tasks into Gladys: task counters on a device, scenes that react when a task is added, completed or due, scene actions that add and complete tasks, and a dashboard widget. Like the Home Assistant integration, a scene can name the task it creates and complete it later with the same identifier.

The integration talks to the Remember The Milk cloud API (Internet access needed, works in every country). It is not endorsed by Remember The Milk.

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **Remember The Milk** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Request a free API key on the [Remember The Milk API page](https://www.rememberthemilk.com/services/api/keys.rtm) (non-commercial use). You receive an **API key** and a **shared secret**.
2. In the **Configuration** tab of the integration, enter both and save.
3. Click **Connect** on the **Remember The Milk account** line: the Remember The Milk authorization page opens. Allow the access (the integration asks for the _write_ permission: it adds, renames and completes tasks, it never deletes anything).
4. Come back to Gladys: within a few seconds the account is linked and the status turns to connected. If you take more than 10 minutes, click **Connect** again.
5. **Refresh interval**: how often the tasks are read (5 minutes by default, 1 minute minimum).

The **Test the connection** button reads the tasks right away and shows the account name and the counters.

To unlink the account, revoke the access in the Remember The Milk settings (**Apps**); to link another account, click **Connect** again.

## Usage

In the **Discovery** tab, add the **Remember The Milk (your name)** device. It has four features:

- **Incomplete tasks**, **Tasks due today**, **Overdue tasks**: counters, usable in scene conditions;
- **Next task**: the name of the next task (earliest due date, then highest priority).

"Today" is the day of the timezone set in your Remember The Milk account. A task without a time is due from the start of its day and overdue from the next day.

## Scenes and dashboards

**Triggers** (Integrations category of the scene editor), each one filterable by account, list (exact name) and priority:

- **Task added**: a task was added from the app, the website, an email…;
- **Task completed**: a task was completed outside Gladys;
- **Task due**: a task reached its due date or time (once per due date; postponing it re-arms it).

They expose `name`, `list`, `priority` (`high`, `medium`, `low`, `none`), `due` and `task_id` to the scene. The changes made by Gladys itself never fire them.

**Actions**:

- **Add a task**: the name accepts the Smart Add syntax (`Empty the washing machine today !1 #Home`). Optional **identifier**: if a task created with the same identifier is still open, it is renamed instead. Outputs: `task_id`, `task_name`, `created`.
- **Complete a task**: by identifier (the one given when adding, or a `task_id` variable), or else by name. Outputs: `completed` (false when nothing matched), `task_id`, `task_name`.
- **Refresh the tasks**: reads the tasks now. Outputs: `incomplete`, `due_today`, `overdue`, `next_task`.

Example (as in Home Assistant): when the washing machine stops, add "Empty the washing machine" with the identifier `washer`; when the door opens, complete `washer`.

**Widget** "Remember The Milk": the three counters, the next 8 tasks (date, list and priority), an **Add a task** button that opens a form (name and list) and a **Refresh** button. Its **List** setting shows only one list.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/prohand/gladys-remember-the-milk/issues).
