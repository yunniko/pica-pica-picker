# D002 · Renamed pixel-color-picker to pica-pica-picker, including tag and CSS prefix

Date: 2026-12-03 · Goal: G-001 M1 · Status: active (superseded by: —)
Context: The maintainer named the open-source project "pica pica picker"; the 0.6.0 zip shipped as `pixel-color-picker`.
Decision: Rename everything users touch: the package, the `<pica-pica-picker>` tag, the `PicaPicaPicker` class and the CSS variables from `--pcp-*` to `--ppp-*`.
Force: requirement — maintainer's instruction on 2026-12-03 to name it pica pica picker.
Rejected: keeping the old tag as an alias (two registrations of one class confuse framework typings and docs; there were no outside users of 0.6.0).
Consequence: Any project that vendored 0.6.0 must change its tag and its CSS variable names when it upgrades.
Evidence: commit ba10385
