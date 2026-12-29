# Mobile

Covers React Native with Expo, and native iOS and Android. Nothing here has been run against one of the team's mobile projects yet, so items marked TODO need confirming there.

## Find the commands

The project's `CLAUDE.md` wins. Otherwise use only commands that exist in the project.

| Signal in the project | Stack | Where the commands are |
|---|---|---|
| `app.json` or `app.config.*` with an `expo` dependency | React Native with Expo | The `scripts` block in `package.json`: `test` (usually Jest), `lint`, `typecheck`. Run: the `start`, `ios` or `android` script. |
| `react-native` dependency without `expo` | React Native | The `scripts` block in `package.json`. Native builds are in `ios/` and `android/`. |
| `*.xcodeproj` or `*.xcworkspace` | Native iOS | TODO: confirm the scheme and simulator for `xcodebuild test`. Lint: SwiftLint only if `.swiftlint.yml` exists. |
| `build.gradle` or `build.gradle.kts` with an Android plugin | Native Android | `./gradlew test` for unit tests, `./gradlew lint`. TODO: confirm the module and variant names. |

## Testing

- Unit and component tests run through the tester agent, like any other test.
- The qa agent drives a web browser only. It cannot use a simulator, an emulator or a device. For a change users can see, list the screens and steps under "check by hand" at stage 6 and say plainly that they were not tested.
- An Expo app that also builds for web can be opened by the qa agent in its web build. That checks logic and layout, not native behaviour.
- TODO: if the project has Maestro or Detox tests, add the command here and have the tester extend them.

## Mobile points for the plan and the review

- Both platforms are considered, or the plan says which one is out of scope.
- A change to permissions, deep links, push notifications, in-app purchases or stored credentials is high risk.
- Nothing secret is bundled in the app; anything in the bundle can be read by a user.
- The app handles no network, a slow network and being sent to the background.
- A change to native code or native dependencies needs a new build, and cannot ship as an over-the-air update. Say so at stage 6.
- A change that affects store review, such as permissions, payments or tracking, is called out for the developer.
- The formatter hook does not format Swift or Kotlin. TODO: add SwiftFormat or ktlint once the team confirms which it uses.
