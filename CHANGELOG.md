# Changelog

All notable changes to this integration are documented in this file. The format
follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project
uses [semantic versioning](https://semver.org/).

Describe each change under `## [Unreleased]` as you make it. The Release
workflow moves that section under the version it ships, and the section becomes
the notes of the version's GitHub Release.

## [Unreleased]

## [1.1.2] - 2026-12-27

### Fixed

- Memory growth: the date formatters are now reused instead of being created again for every date, which could fill the memory of the container over time.

## [1.1.1] - 2026-12-22

- Maintenance release, no functional change.

## [1.1.0] - 2026-12-02

### Added

- First version of the Remember The Milk integration, created from the Gladys JavaScript template.
- Remember The Milk account link from the Configuration screen: API key, shared secret and a "Connect" button (desktop authorization, write permission only).
- Account device with the incomplete, due today and overdue task counters and the name of the next task, refreshed on a configurable interval.
- Scene triggers "Task added", "Task completed" and "Task due", filterable by account, list and priority.
- Scene actions "Add a task" (Smart Add syntax, optional identifier to rename or complete it later), "Complete a task" and "Refresh the tasks".
- "Remember The Milk" dashboard widget: counters, next tasks, "Add a task" form and "Refresh" button.
- "Test the connection" action, user documentation and manifest texts in English, French, German and Spanish.

### Changed

- `@gladysassistant/integration-sdk` checked at its latest version, 0.16.1 (no update needed).

### Removed

- The template examples: demo devices, Open-Meteo weather station, `identify` action, `motion_detected` trigger, `identify_device` scene action and `demo_status` widget.

[Unreleased]: https://github.com/prohand/gladys-remember-the-milk/compare/v1.1.2...HEAD
[1.1.2]: https://github.com/prohand/gladys-remember-the-milk/compare/v1.1.1...v1.1.2
[1.1.1]: https://github.com/prohand/gladys-remember-the-milk/compare/v1.1.0...v1.1.1
[1.1.0]: https://github.com/prohand/gladys-remember-the-milk/releases/tag/v1.1.0
