# Remember The Milk

Your [Remember The Milk](https://www.rememberthemilk.com) tasks in Gladys: task counters on a device, scene triggers (task added, completed, due), scene actions (add, rename and complete a task, refresh) and a dashboard widget. A port of the Home Assistant `remember_the_milk` integration.

_Vos tâches Remember The Milk dans Gladys : compteurs, déclencheurs et actions de scène, widget._

An external integration for [Gladys Assistant](https://gladysassistant.com), built with the official SDK [`@gladysassistant/integration-sdk`](https://github.com/GladysAssistant/integration-sdk-js) (`^0.16.1`), from the [official JavaScript template](https://github.com/GladysAssistant/integration-template-js).

> Status: in development. Follow the progress in the [issues](https://github.com/prohand/gladys-remember-the-milk/issues).

## Install

From Gladys: **Integrations** → external integrations store → **Remember The Milk** → **Install**.

User documentation: [English](docs/en.md) · [Français](docs/fr.md) · [Deutsch](docs/de.md) · [Español](docs/es.md).

## Develop

```bash
npm install
npm test
npm run lint
npm run format:check
```

Edit in the browser: https://github.dev/prohand/gladys-remember-the-milk · Open in a codespace: https://codespaces.new/prohand/gladys-remember-the-milk

The Docker image is published by the **Release** workflow as `ghcr.io/prohand/gladys-remember-the-milk:1.0.0`. SDK reference: [SDK README](https://github.com/GladysAssistant/integration-sdk-js#readme). Manifest and release process: [template README](https://github.com/GladysAssistant/integration-template-js#readme).

## License

[Apache-2.0](https://www.apache.org/licenses/LICENSE-2.0)
